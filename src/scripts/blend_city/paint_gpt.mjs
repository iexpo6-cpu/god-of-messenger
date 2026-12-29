// ChatGPT 로 도시 그림을 칠한다. 사용: globalThis.PW = { work, max, pause }; await import(이 파일)
// 작업은 <work>/jobs_gpt.json (제미나이 작업자의 jobs.json 과 겹치지 않게 나눈 목록).
const fs = await import("node:fs/promises");
const { work: W, max = 1000, pause = 60 } = globalThis.PW;
const say = async (m) => { const s = new Date().toTimeString().slice(0, 8) + " gpt " + m; console.log(s); await fs.appendFile(`${W}/paint.log`, s + "\n"); };
const exists = (f) => fs.access(f).then(() => true, () => false);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const FIND = `[...document.querySelectorAll("img")].find(i => (i.alt||"").startsWith("생성된 이미지") && i.naturalWidth >= 800 && Math.abs(i.naturalWidth / i.naturalHeight / 1.5 - 1) < 0.08)`;
let task = null, p = null, made = 0, fails = 0, waits = 0;
const open = async () => { if (task) return; task = await createTaskSpace("city paint gpt " + Date.now()); p = task.page("p1"); };
const close = async () => { if (task) await task.finish({ keep: [] }).catch(() => { }); task = null; };
const tries = {}, stop = Date.now() + 11 * 3600e3;
const halted = async () => (await exists(`${W}/STOP`)) || (await exists(`${W}/STOP_GPT`));

while (made < max && Date.now() < stop && !(await halted())) {
    const jobs = JSON.parse(await fs.readFile(`${W}/jobs_gpt.json`, "utf8"));
    let job = null;
    for (const j of jobs) if (!(await exists(j.out)) && (tries[j.id] || 0) < 3) { job = j; break; }
    if (!job) break;
    try {
        await open();
        await p.goto("https://chatgpt.com/"); await sleep(6000);
        const at = await p.evaluate(() => location.href + " " + document.title);
        if (/sorry|captcha|Just a moment|\/auth\//i.test(at)) {
            await say("STOPPED: sign-in or bot check " + at); await fs.writeFile(`${W}/STOP_GPT`, at); await task.handOff().catch(() => { }); task = null; break;
        }
        await p.keyboard.press("Escape"); await sleep(1500);
        await p.click("css:button[aria-label='파일 등 추가']"); await sleep(800);
        const cp = p.waitForFileChooser({ timeout: 10000 }); cp.catch(() => { });
        await p.click("text=사진 및 파일 추가");
        await (await cp).setFiles([job.clay, job.ref]);
        await sleep(9000);
        await p.click("css:#prompt-textarea").catch(async () => { await p.click("css:div[contenteditable='true']"); });
        await p.keyboard.insertText(job.prompt);
        await sleep(800); await p.keyboard.press("Enter");
        await p.waitForFunction(`!!(${FIND})`, undefined, { timeout: 420000 }).catch(() => { });
        await sleep(6000);
        const url = await p.evaluate(`(async () => { const i = ${FIND}; if (!i) return null; try { const b = await (await fetch(i.src, {credentials:"include"})).blob(); return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); } catch (e) { return null; } })()`);
        if (url) {
            await fs.writeFile(job.out, Buffer.from(url.split(",")[1], "base64")); await say("OK " + job.id); made++; fails = 0;
        } else {
            fails++; tries[job.id] = (tries[job.id] || 0) + 1;
            const why = String(await p.evaluate(() => document.body.innerText.slice(-160))).replace(/\s+/g, " ");
            await say(`no image ${job.id}: ${why}`);
        }
    } catch (e) {
        if (/control|takeOver|hand/i.test(String(e.message))) { await say("STOPPED: user has control"); await fs.writeFile(`${W}/STOP_GPT`, "user control"); task = null; break; }
        if (/task space does not exist/i.test(String(e.message))) { task = null; await say("space gone, reopening"); }
        else { fails++; tries[job.id] = (tries[job.id] || 0) + 1; await say(`error ${job.id}: ${String(e.message).slice(0, 160)}`); }
    }
    // 연속 실패는 한도로 보고 쉰다. 여러 번 쉬어도 안 되면 그만둔다
    if (fails >= 3) {
        if (++waits > 6) break;
        await close(); await say("resting 40min"); await sleep(2400000); fails = 0;
        for (const k of Object.keys(tries)) delete tries[k];
    }
    if (made < max) await sleep(pause * 1000);
}
if (!(await halted())) await close();
await say("END");
