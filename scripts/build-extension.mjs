import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const outDir = path.join(root, 'dist-extension');
const extDir = path.join(root, 'extension');

console.log('1/3 Compilando TaskForge para extensión de Chrome (Manifest V3)...');
execSync('npx vite build', {
  stdio: 'inherit',
  env: {
    ...process.env,
    VITE_CHROME_EXT: 'true',
  },
});

console.log('2/3 Copiando manifest.json, background.js e íconos PNG...');
fs.copyFileSync(path.join(extDir, 'manifest.json'), path.join(outDir, 'manifest.json'));
fs.copyFileSync(path.join(extDir, 'background.js'), path.join(outDir, 'background.js'));

const iconsSrc = path.join(extDir, 'icons');
const iconsDst = path.join(outDir, 'icons');
fs.mkdirSync(iconsDst, { recursive: true });
for (const file of fs.readdirSync(iconsSrc)) {
  if (file.endsWith('.png')) {
    fs.copyFileSync(path.join(iconsSrc, file), path.join(iconsDst, file));
  }
}

// Remove web-only files that aren't needed inside a Chrome Extension package
for (const webOnly of ['sw.js', '_headers', 'register-sw.js']) {
  const target = path.join(outDir, webOnly);
  if (fs.existsSync(target)) {
    fs.unlinkSync(target);
  }
}

// Remove the register-sw.js tag and web manifest/external font preload issues inside extension HTML
const indexPath = path.join(outDir, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
html = html.replace(/\s*<script src="\.\/register-sw\.js" defer><\/script>/g, '');
html = html.replace(/\s*<script src="\/register-sw\.js" defer><\/script>/g, '');
html = html.replace(/\s*<link rel="manifest" href="\.\/manifest\.json"\s*\/?>/g, '');
html = html.replace(/\s*<link rel="manifest" href="\/manifest\.json"\s*\/?>/g, '');
fs.writeFileSync(indexPath, html, 'utf8');

// Verify required files exist
const required = [
  'manifest.json',
  'background.js',
  'index.html',
  'icons/icon-16.png',
  'icons/icon-48.png',
  'icons/icon-128.png',
];
for (const rel of required) {
  if (!fs.existsSync(path.join(outDir, rel))) {
    throw new Error(`Falta archivo requerido de la extensión: ${rel}`);
  }
}

console.log('3/3 ¡Extensión lista en la carpeta dist-extension/!');
