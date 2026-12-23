// 끼임·막힘 자동 점검 실행기 (ego-browser 용)
//
// 개발 서버(npm run dev, 기본 3010)가 켜져 있어야 한다. 점검 규칙은 src/dev/walkCheck.ts 에 있다.
// 실행:
//   ego-browser nodejs -e "await import('file:///<저장소 경로>/scripts/walkcheck/run.mjs')"
// 결과를 요약해서 출력한다. 브라우저에서 직접 보려면 http://localhost:3010/?tester=walkcheck&illus=on
//
// 환경 변수 WALKCHECK_URL 로 주소를 바꿀 수 있다. WALKCHECK_ERRORS_ONLY=1 이면 오류만 출력한다.
const base = (globalThis.process?.env?.WALKCHECK_URL) || 'http://localhost:3010/?tester=walkcheck&illus=on';
const errorsOnly = globalThis.process?.env?.WALKCHECK_ERRORS_ONLY === '1';

const task = await createTaskSpace('walkcheck');
const page = task.page('p1');
await page.goto(base);

let report = null;
for (let i = 0; i < 120; i++) {
  const r = await page.evaluate(() => (window.__walkcheck && window.__walkcheck.done ? window.__walkcheck : null));
  if (r) {
    if (r.error) {
      console.log('점검 중 오류: ' + r.error);
      await task.finish({ keep: [] });
      throw new Error('walkcheck failed: ' + r.error);
    }
    report = r.report;
    break;
  }
  await page.waitForTimeout(500);
}
if (!report) {
  await task.finish({ keep: [] });
  throw new Error('walkcheck timed out (개발 서버가 켜져 있는지 확인)');
}

console.log(`검사기 자체 시험: ${report.selfTestOk ? '통과' : '실패 (아래 결과를 믿지 말 것)'}`);
for (const line of report.selfTest) console.log('  ' + line);
console.log(`지도 ${report.scenarios}종 · 오류 ${report.errors} · 경고 ${report.warnings}`);
for (const [family, v] of Object.entries(report.byFamily)) {
  console.log(`  ${family}: 지도 ${v.scenarios} · 오류 ${v.errors} · 경고 ${v.warnings}`);
}
for (const i of report.issues) {
  if (errorsOnly && i.severity !== 'error') continue;
  console.log(`[${i.severity === 'error' ? '오류' : '경고'}] ${i.scenario} · ${i.label} — ${i.detail}`);
}
await task.finish({ keep: [] });
