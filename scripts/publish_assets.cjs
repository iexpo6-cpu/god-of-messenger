/**
 * src/asset-cdn.json에 그림 서버가 설정돼 있으면, 빌드한 그림을 올리고 배포본(dist)에서 뺀다.
 * 올리기나 확인에 실패하면 dist는 그대로 두므로 게임이 깨지지 않는다. build_and_sync.cjs가 부른다.
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const FOLDERS = ['assets/visuals', 'maps'];

module.exports = async function publishAssets(rootDir, distDir) {
  const config = JSON.parse(fs.readFileSync(path.join(rootDir, 'src', 'asset-cdn.json'), 'utf8'));
  if (!config.url || !config.remote) {
    console.log('  그림 서버 설정이 없어 dist에 그림을 그대로 둡니다.');
    return;
  }
  const base = config.url.replace(/\/?$/, '/');
  try {
    let sample = null;
    for (const folder of FOLDERS) {
      const local = path.join(distDir, folder);
      if (!fs.existsSync(local)) continue;
      // copy는 서버의 파일을 지우지 않고, 바뀐 파일만 올린다
      execFileSync('rclone', ['copy', local, `${config.remote}/${folder}`, '--checksum', '--transfers', '16', '--progress'], { stdio: 'inherit' });
      if (!sample) sample = firstFile(local, folder);
    }
    if (!sample) return;
    const res = await fetch(base + encodeURI(sample), { method: 'HEAD', headers: { Origin: 'https://example.com' } });
    if (!res.ok || !res.headers.get('access-control-allow-origin')) {
      throw new Error(`${base + sample} 확인 실패 (상태 ${res.status}, CORS 헤더 ${res.headers.get('access-control-allow-origin') || '없음'})`);
    }
    for (const folder of FOLDERS) fs.rmSync(path.join(distDir, folder), { recursive: true, force: true });
    console.log('  그림을 그림 서버에 올리고 dist에서 뺐습니다.');
  } catch (e) {
    console.warn(`⚠️ 그림 서버에 올리지 못해 dist에 그림을 그대로 둡니다: ${e.message}`);
  }
};

function firstFile(dir, prefix) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile()) return `${prefix}/${entry.name}`;
    const found = firstFile(path.join(dir, entry.name), `${prefix}/${entry.name}`);
    if (found) return found;
  }
  return null;
}
