// 사용: globalThis.PW = { work, name, accounts, only, pause, max }; await import(이 파일)  (work: 작업 폴더, 슬래시 경로)
const fs = await import("node:fs/promises");
const { work: W, name, accounts, only, pause = 90, max = 30 } = globalThis.PW;
let made = 0;
const say = async (m) => { const s = new Date().toTimeString().slice(0, 8) + " " + name + " " + m; console.log(s); await fs.appendFile(`${W}/paint.log`, s + "\n"); };
const exists = (f) => fs.access(f).then(() => true, () => false);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let task = null, p = null;
const open = async () => { if (task) return; task = await createTaskSpace("city paint " + name + " " + Date.now()); p = task.page("p1"); };
const close = async () => { if (task) await task.finish({ keep: [] }).catch(() => { }); task = null; };
const rest = {}, tries = {}, stop = Date.now() + 11 * 3600e3;
while (Date.now() < stop && !(await exists(`${W}/STOP`))) {
    const jobs = JSON.parse(await fs.readFile(`${W}/jobs.json`, "utf8"));
    let job = null, pending = 0;
    for (const j of jobs) {
        if (only && !only.includes(j.id)) continue;
        if (await exists(j.out)) continue;
        pending++;
        if ((tries[j.id] || 0) >= 3) continue;
        try { await fs.writeFile(j.out + ".lock", name, { flag: "wx" }); job = j; break; } catch { }
    }
    if (!job) { if (!pending) break; if (jobs.every(j => (tries[j.id] || 0) >= 3)) break; await say("waiting, pending " + pending); await sleep(120000); if (Object.values(tries).some(v => v >= 3)) break; continue; }
    const acct = accounts.find(a => !(rest[a] > Date.now()));
    if (acct === undefined) { await fs.rm(job.out + ".lock", { force: true }); await close(); const wake = Math.min(...accounts.map(a => rest[a])); await say("all accounts resting " + Math.ceil((wake - Date.now()) / 60000) + "min"); await sleep(Math.min(600000, Math.max(30000, wake - Date.now()))); continue; }
    try {
        await open();
        await p.goto(`https://gemini.google.com/u/${acct}/app`);
        const at = await p.evaluate(() => location.href);
        if (/sorry/.test(at)) { await say("STOPPED: bot check on acct " + acct); await fs.writeFile(`${W}/STOP`, "bot check"); await task.handOff().catch(() => { }); break; }
        if (/accounts\.google/.test(at)) { await say("signed out " + acct); rest[acct] = stop; continue; }
        await p.click("css:button[aria-label='업로드 및 도구']");
        const cp = p.waitForFileChooser({ timeout: 10000 }); cp.catch(() => { });
        await p.click("loc=role:menuitem[name*='파일 업로드']");
        await (await cp).setFiles([job.clay, job.ref]);
        await p.waitForFunction(() => document.querySelectorAll('img[src^="blob:"]').length >= 2, undefined, { timeout: 25000 }).catch(() => { });
        await p.click("css:button[aria-label='업로드 및 도구']");
        await p.click("text=이미지 만들기");
        await p.click("loc=role:textbox[name='Gemini 프롬프트 입력']").catch(async () => { await p.click("css:div[contenteditable='true']"); });
        await p.keyboard.insertText(job.prompt);
        await p.evaluate((w) => { window.__want = w; }, job.ratio);
        await p.keyboard.press("Enter");
        await p.waitForFunction(() => [...document.querySelectorAll("model-response img")].some(i => i.naturalWidth >= 800 && Math.abs(i.naturalWidth / i.naturalHeight / window.__want - 1) < 0.08) || /생성할 수 없|한도에 도달|초기화됩니다|재설정되면/.test([...document.querySelectorAll("model-response, snack-bar-container")].map(e => e.innerText).join("\n")), undefined, { timeout: 180000 }).catch(() => { });
        const url = await p.evaluate(() => {
            const i = [...document.querySelectorAll("model-response img")].find(i => i.naturalWidth >= 800 && Math.abs(i.naturalWidth / i.naturalHeight / window.__want - 1) < 0.08);
            if (!i) return null;
            const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight;
            c.getContext("2d").drawImage(i, 0, 0); return c.toDataURL("image/png");
        });
        if (url) { await fs.writeFile(job.out, Buffer.from(url.split(",")[1], "base64")); await say(`OK ${job.id} acct ${acct}`); made++; }
        else {
            const why = String(await p.evaluate(() => ([...document.querySelectorAll("model-response, snack-bar-container")].map(e => e.innerText).join("\n").match(/[^\n]*(한도|초기화|재설정|생성할 수 없)[^\n]*/) || ["?"])[0])).slice(0, 100);
            if (/한도|초기화|재설정/.test(why)) rest[acct] = Date.now() + 45 * 60e3; else { rest[acct] = Date.now() + 4 * 60e3; tries[job.id] = (tries[job.id] || 0) + 1; }
            await say(`no image ${job.id} acct ${acct}: ${why}`);
        }
    } catch (e) {
        if (/control|takeOver|hand/i.test(String(e.message))) { await say("STOPPED: user has control: " + String(e.message).slice(0, 120)); await fs.writeFile(`${W}/STOP`, "user control"); await fs.rm(job.out + ".lock", { force: true }); break; }
        if (/task space does not exist/i.test(String(e.message))) { task = null; await say("space gone, reopening"); }
        else { rest[acct] = Date.now() + 5 * 60e3; tries[job.id] = (tries[job.id] || 0) + 1; await say(`error ${job.id} acct ${acct}: ${String(e.message).slice(0, 160)}`); }
    }
    await fs.rm(job.out + ".lock", { force: true });
    if (made >= max) break;
    await sleep(pause * 1000);
}
if (!(await exists(`${W}/STOP`))) await close();
await say("END");
