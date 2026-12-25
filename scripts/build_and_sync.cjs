const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function safeCopyFile(src, dest) {
  try {
    fs.copyFileSync(src, dest);
  } catch {
    try { fs.unlinkSync(dest); } catch {}
    fs.writeFileSync(dest, fs.readFileSync(src));
  }
}

function copyRecursiveSync(src, dest) {
  if (!fs.existsSync(src)) return;
  const stats = fs.statSync(src);
  if (stats.isDirectory()) {
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    fs.readdirSync(src).forEach(childItemName => {
      copyRecursiveSync(path.join(src, childItemName), path.join(dest, childItemName));
    });
  } else {
    safeCopyFile(src, dest);
  }
}

function cleanOldAssetBundles(assetsDir) {
  if (!fs.existsSync(assetsDir)) return;
  fs.readdirSync(assetsDir).forEach(entry => {
    const fullPath = path.join(assetsDir, entry);
    const stat = fs.statSync(fullPath);
    if (stat.isFile() && /\.(js|css|map)$/i.test(entry)) {
      try {
        fs.unlinkSync(fullPath);
      } catch {}
    }
  });
}

console.log('[1/4] Building src with Vite...');
execSync('npm run build', { cwd: path.join(__dirname, '..', 'src'), stdio: 'inherit' });

const srcDist = path.join(__dirname, '..', 'src', 'dist');
const rootDir = path.join(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

console.log('[2/4] Syncing src/dist -> dist...');
cleanOldAssetBundles(path.join(distDir, 'assets'));
copyRecursiveSync(srcDist, distDir);

console.log('[3/4] Syncing src/dist -> project root (all top-level files & folders, including maps/)...');
cleanOldAssetBundles(path.join(rootDir, 'assets'));
copyRecursiveSync(srcDist, rootDir);

const publicAssetsDir = path.join(rootDir, 'public', 'assets');
if (fs.existsSync(publicAssetsDir)) {
  console.log('[3.5/4] Syncing public/assets -> dist/assets and root assets...');
  copyRecursiveSync(publicAssetsDir, path.join(distDir, 'assets'));
  copyRecursiveSync(publicAssetsDir, path.join(rootDir, 'assets'));
}

// GitHub Pages에 올라가는 것은 dist뿐이라 여기만 줄인다. 실패해도 배포는 계속한다.
console.log('[3.8/4] Shrinking dist images (lossless)...');
try {
  execSync(`python "${path.join(__dirname, 'optimize_deploy_images.py')}" "${distDir}" "${path.join(rootDir, 'src', 'node_modules', '.cache', 'deploy-webp')}"`, { stdio: 'inherit' });
} catch {
  console.warn('⚠️ 이미지 압축을 건너뜁니다 (Python과 Pillow가 필요합니다: pip install pillow)');
}

console.log('[3.9/4] Publishing images to the asset server (if configured)...');
require('./publish_assets.cjs')(rootDir, distDir).then(() => {
  console.log('[4/4] Ensuring .nojekyll in root and dist...');
  fs.writeFileSync(path.join(rootDir, '.nojekyll'), '');
  fs.writeFileSync(path.join(distDir, '.nojekyll'), '');

  console.log('✅ Build and sync completed successfully!');
});
