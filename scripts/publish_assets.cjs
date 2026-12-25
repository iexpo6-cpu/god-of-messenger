/**
 * src/asset-cdn.json에 그림 서버(Cloudflare Pages)가 설정돼 있으면, 빌드한 그림을 올리고 배포본(dist)에서 뺀다.
 * 올리기나 확인에 실패하면 dist를 원래대로 돌려놓으므로 게임이 깨지지 않는다. build_and_sync.cjs가 부른다.
 * 처음 한 번은 `npx wrangler login`이 필요하다 (docs/asset-cdn.md).
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const FOLDERS = ['assets/visuals', 'maps'];
const MAX_FILES = 20000; // Cloudflare Pages 무료 요금제의 사이트당 파일 수

module.exports = async function publishAssets(rootDir, distDir) {
  const config = JSON.parse(fs.readFileSync(path.join(rootDir, 'src', 'asset-cdn.json'), 'utf8'));
  if (!config.url || !config.pagesProject) {
    console.log('  그림 서버 설정이 없어 dist에 그림을 그대로 둡니다.');
    return;
  }
  const base = config.url.replace(/\/?$/, '/');
  const stage = path.join(rootDir, 'src', 'node_modules', '.cache', 'pages-assets');
  const moved = [];
  try {
    // 올리는 폴더가 곧 사이트 전체라서, 하나라도 빠지면 서버에서 지워진다
    for (const folder of FOLDERS) {
      if (!fs.existsSync(path.join(distDir, folder))) throw new Error(`dist/${folder}가 없습니다`);
    }
    fs.rmSync(stage, { recursive: true, force: true });
    for (const folder of FOLDERS) {
      const to = path.join(stage, folder);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.renameSync(path.join(distDir, folder), to);
      moved.push(folder);
    }
    const files = listFiles(stage);
    if (files.length + 2 > MAX_FILES) throw new Error(`파일이 ${files.length}개로 Pages 한도(${MAX_FILES})를 넘습니다`);
    fs.writeFileSync(path.join(stage, '_headers'), '/*\n  Access-Control-Allow-Origin: *\n  Cache-Control: public, max-age=86400\n');
    // 404.html이 있어야 없는 파일에 첫 화면(200) 대신 404를 준다
    fs.writeFileSync(path.join(stage, '404.html'), 'not found');

    console.log(`  그림 ${files.length}개를 ${config.pagesProject}에 올립니다 (바뀐 파일만 전송)...`);
    execSync(`npx --yes wrangler@4 pages deploy . --project-name ${config.pagesProject} --branch main --commit-dirty=true --commit-message assets`, { cwd: stage, stdio: 'inherit' });
    await check(base, files.slice(0, 1).concat(files.slice(-1)));

    fs.rmSync(stage, { recursive: true, force: true });
    console.log('  그림을 그림 서버에 올리고 dist에서 뺐습니다.');
  } catch (e) {
    for (const folder of moved) fs.renameSync(path.join(stage, folder), path.join(distDir, folder));
    console.warn(`⚠️ 그림 서버에 올리지 못해 dist에 그림을 그대로 둡니다: ${e.message}`);
  }
};

async function check(base, samples) {
  for (const sample of samples) {
    let last;
    for (let attempt = 0; attempt < 6; attempt++) {
      const res = await fetch(base + sample.split('/').map(encodeURIComponent).join('/'), { method: 'HEAD', headers: { Origin: 'https://example.com' } });
      if (res.ok && res.headers.get('access-control-allow-origin')) { last = null; break; }
      last = `${sample} 확인 실패 (상태 ${res.status})`;
      await new Promise(r => setTimeout(r, 5000));
    }
    if (last) throw new Error(last);
  }
}

function listFiles(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? listFiles(path.join(dir, entry.name), name) : [name];
  });
}
