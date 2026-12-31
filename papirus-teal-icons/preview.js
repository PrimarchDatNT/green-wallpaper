#!/usr/bin/env node
// Preview images (not packaged): preview.png = mock VS Code explorer (Frog Green colours, 2x),
// preview-all.png = every icon in the theme.
const fs = require('fs');
const path = require('path');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const T = require('./papirus-teal-dark-icon-theme.json');
const MONO = path.join(process.env.HOME, 'Library/Fonts/JetBrainsMono[wght].ttf');
if (fs.existsSync(MONO)) GlobalFonts.registerFromPath(MONO, 'PreviewMono');
const FONT = fs.existsSync(MONO) ? 'PreviewMono' : 'monospace';
const img = {}; const icon = async id => img[id] ||= await loadImage(fs.readFileSync(path.join(__dirname, T.iconDefinitions[id].iconPath)));

// VS Code lookup order: fileNames > fileExtensions (longest first) > default
function fileIcon(name) {
  const n = name.toLowerCase(); if (T.fileNames[n]) return T.fileNames[n];
  const parts = n.split('.'); for (let i = 1; i < parts.length; i++) { const e = parts.slice(i).join('.'); if (T.fileExtensions[e]) return T.fileExtensions[e]; }
  return T.file;
}
const folderIcon = (name, open, root) => root ? (open ? T.rootFolderExpanded : T.rootFolder)
  : (open ? T.folderNamesExpanded[name.toLowerCase()] || T.folderExpanded : T.folderNames[name.toLowerCase()] || T.folder);

// tree: [depth, name, type] type: 'R' root open, 'O' folder open, 'C' folder closed, 'F' file
const TREE = `R my-app
1C .github
1C .vscode
1C docs
1C node_modules
1C public
1C scripts
1O src
2O components
3F Button.tsx
3F Header.jsx
3F Card.vue
2C api
2C assets
2C locales
2F index.ts
2F main.py
2F server.go
2F lib.rs
2F styles.css
2F setup.sh
1C tests
1C dist
1F .env
1F .gitignore
1F Dockerfile
1F package.json
1F pnpm-lock.yaml
1F tsconfig.json
1F README.md
1F LICENSE
1F Makefile
1F logo.svg
1F notes.txt`.split('\n').map(l => { const [h, ...r] = l.split(' '); return h === 'R' ? [0, r.join(' '), 'R'] : [+h[0], r.join(' '), h[1]]; });

(async () => {
  // ---- explorer mock (2x) ----
  const S = 2, rowH = 22 * S, W = 300 * S, H = (TREE.length + 1) * rowH + 8 * S;
  const cv = createCanvas(W, H), ctx = cv.getContext('2d');
  ctx.fillStyle = '#252525'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#a8a8a8'; ctx.font = `${11 * S}px ${FONT}`; ctx.fillText('EXPLORER', 20 * S, 15 * S);
  const sel = TREE.findIndex(r => r[1] === 'index.ts');
  for (let i = 0; i < TREE.length; i++) {
    const [d, name, t] = TREE[i], y = rowH * (i + 1) + 4 * S;
    if (i === sel) { ctx.fillStyle = '#1f4a2c'; ctx.fillRect(0, y, W, rowH); ctx.strokeStyle = '#7ed957'; ctx.lineWidth = S; ctx.strokeRect(S / 2, y + S / 2, W - S, rowH - S); }
    const x = 8 * S + d * 12 * S;
    for (let k = 1; k <= d; k++) { ctx.fillStyle = '#3d3d3d'; ctx.fillRect(8 * S + (k - 1) * 12 * S + 7 * S, y, S, rowH); }
    if (t !== 'F') { // twistie
      ctx.strokeStyle = '#a8a8a8'; ctx.lineWidth = 1.2 * S; ctx.beginPath(); const cx = x + 5 * S, cy = y + rowH / 2;
      if (t === 'C') { ctx.moveTo(cx - 2 * S, cy - 4 * S); ctx.lineTo(cx + 2 * S, cy); ctx.lineTo(cx - 2 * S, cy + 4 * S); }
      else { ctx.moveTo(cx - 4 * S, cy - 2 * S); ctx.lineTo(cx, cy + 2 * S); ctx.lineTo(cx + 4 * S, cy - 2 * S); }
      ctx.stroke();
    }
    const id = t === 'F' ? fileIcon(name) : folderIcon(name, t !== 'C', t === 'R');
    ctx.drawImage(await icon(id), x + 14 * S, y + 3 * S, 16 * S, 16 * S);
    ctx.fillStyle = i === sel ? '#ffffff' : '#e8e8e8'; ctx.font = `${t === 'R' ? 'bold ' : ''}${13 * S}px ${FONT}`;
    ctx.fillText(t === 'R' ? name.toUpperCase() : name, x + 36 * S, y + 15.5 * S);
  }
  fs.writeFileSync(path.join(__dirname, 'preview.png'), cv.encodeSync('png'));

  // ---- all icons ----
  const ids = Object.keys(T.iconDefinitions).sort((a, b) => (a.startsWith('folder') ? 0 : 1) - (b.startsWith('folder') ? 0 : 1) || a.localeCompare(b));
  const C = 14, cw = 112, ch = 66, rows = Math.ceil(ids.length / C);
  const g = createCanvas(C * cw + 16, rows * ch + 16), gx = g.getContext('2d');
  gx.fillStyle = '#252525'; gx.fillRect(0, 0, g.width, g.height);
  for (let i = 0; i < ids.length; i++) {
    const x = 8 + (i % C) * cw, y = 8 + Math.floor(i / C) * ch;
    gx.drawImage(await icon(ids[i]), x + (cw - 32) / 2, y + 4, 32, 32);
    gx.fillStyle = '#a8a8a8'; gx.font = `10px ${FONT}`; gx.textAlign = 'center';
    gx.fillText(ids[i].replace(/^(file|folder)-/, '').slice(0, 17), x + cw / 2, y + 52);
  }
  fs.writeFileSync(path.join(__dirname, 'preview-all.png'), g.encodeSync('png'));
  console.log('preview.png', W + 'x' + H, ' preview-all.png', g.width + 'x' + g.height, ids.length, 'icons');
})();
