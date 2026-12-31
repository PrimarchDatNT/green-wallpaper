#!/usr/bin/env node
// Draws a mock VS Code window for each theme variant, using the colors from themes/*.json.
// It approximates VS Code's layout and tokenization; it is a preview, not a screenshot.
// usage: node preview.js  -> preview.png
const fs = require('fs');
const path = require('path');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const { SYNTAX } = require('./build-themes.js');

for (const f of ['JetBrainsMono[wght].ttf', 'JetBrainsMono-Italic[wght].ttf']) {
  const p = path.join(process.env.HOME, 'Library/Fonts', f);
  if (fs.existsSync(p)) GlobalFonts.registerFromPath(p, 'JetBrains Mono');
}
const MONO = '"JetBrains Mono", Menlo, monospace', UI = '"Helvetica Neue", Ubuntu, sans-serif';
const rgba = h => { if (h.length === 9) { const a = parseInt(h.slice(7), 16) / 255; return `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a.toFixed(3)})`; } return h; };

const CODE = [
  [['// Frog Green — a tiny pond simulator', 'cmt']],
  [['import', 'kw'], [' { ', 'pun'], ['Pond', 'ty'], [', ', 'pun'], ['type', 'kw'], [' ', 'fg'], ['Frog', 'ty'], [' } ', 'pun'], ['from', 'kw'], [' ', 'fg'], ['"./pond"', 'str'], [';', 'pun']],
  [],
  [['const', 'kw'], [' ', 'fg'], ['MAX_JUMP', 'num'], [' = ', 'pun'], ['42', 'num'], [';', 'pun']],
  [],
  [['@observable', 'dec']],
  [['export', 'kw'], [' ', 'fg'], ['class', 'kw'], [' ', 'fg'], ['TreeFrog', 'ty'], [' ', 'fg'], ['implements', 'kw'], [' ', 'fg'], ['Frog', 'ty'], [' {', 'pun']],
  [['  ', 'fg'], ['constructor', 'kw'], ['(', 'pun'], ['private', 'kw'], [' ', 'fg'], ['name', 'par'], [': ', 'pun'], ['string', 'ty'], [', ', 'pun'], ['public', 'kw'], [' ', 'fg'], ['age', 'par'], [' = ', 'pun'], ['3', 'num'], [') {}', 'pun']],
  [],
  [['  ', 'fg'], ['jump', 'fn'], ['(', 'pun'], ['height', 'par'], [': ', 'pun'], ['number', 'ty'], ['): ', 'pun'], ['boolean', 'ty'], [' {', 'pun']],
  [['    ', 'fg'], ['if', 'kw'], [' (', 'pun'], ['height', 'par'], [' > ', 'pun'], ['MAX_JUMP', 'num'], [') ', 'pun'], ['return', 'kw'], [' ', 'fg'], ['false', 'num'], [';', 'pun']],
  [['    ', 'fg'], ['this', 'self'], ['.', 'pun'], ['log', 'fn'], ['(', 'pun'], ['`', 'str'], ['${', 'pun'], ['this', 'self'], ['.', 'pun'], ['name', 'prop'], ['}', 'pun'], [' jumped ', 'str'], ['${', 'pun'], ['height', 'par'], ['}', 'pun'], ['cm`', 'str'], [');', 'pun']],
  [['    ', 'fg'], ['return', 'kw'], [' ', 'fg'], ['/ribbit/i', 're'], ['.', 'pun'], ['test', 'fn'], ['(', 'pun'], ['this', 'self'], ['.', 'pun'], ['name', 'prop'], [');', 'pun']],
  [['  }', 'pun']],
  [['}', 'pun']],
  [],
  [['const', 'kw'], [' ', 'fg'], ['pond', 'fg'], [' = ', 'pun'], ['new', 'kw'], [' ', 'fg'], ['Pond', 'ty'], ['({ ', 'pun'], ['size', 'prop'], [': ', 'pun'], ['7', 'num'], [', ', 'pun'], ['frogs', 'prop'], [': [', 'pun'], ['new', 'kw'], [' ', 'fg'], ['TreeFrog', 'ty'], ['(', 'pun'], ['"Kero"', 'str'], [')] });', 'pun']],
];
const ITALIC = new Set(['cmt', 'par', 'self']);

function drawWindow(themeFile, s, title) {
  const T = JSON.parse(fs.readFileSync(path.join(__dirname, 'themes', themeFile))).colors;
  const c = k => rgba(T[k]);
  const W = 1600, H = 1000, cv = createCanvas(W, H), x = cv.getContext('2d');
  const rect = (X, Y, w, h, col) => { x.fillStyle = col; x.fillRect(X, Y, w, h); };
  const text = (t, X, Y, col, font) => { x.font = font; x.fillStyle = col; x.textBaseline = 'middle'; x.fillText(t, X, Y); return x.measureText(t).width; };
  const titleH = 34, actW = 50, sideW = 250, tabsH = 36, crumbH = 24, panelH = 290, statusH = 24;
  const edX = actW + sideW, edY = titleH + tabsH + crumbH, panelY = H - statusH - panelH;

  // title bar + command center
  rect(0, 0, W, titleH, c('titleBar.activeBackground'));
  x.fillStyle = c('commandCenter.background'); x.strokeStyle = c('commandCenter.border');
  x.beginPath(); x.roundRect(W / 2 - 200, 6, 400, 22, 6); x.fill(); x.stroke();
  text(`frog-project — ${title}`, W / 2 - 80, 17, c('commandCenter.foreground'), `12px ${UI}`);
  rect(0, titleH - 1, W, 1, c('titleBar.border'));

  // activity bar
  rect(0, titleH, actW, H - titleH - statusH, c('activityBar.background'));
  for (let i = 0; i < 5; i++) {
    const y = titleH + 14 + i * 48, active = i === 0;
    x.strokeStyle = active ? c('activityBar.foreground') : c('activityBar.inactiveForeground'); x.lineWidth = 2;
    x.beginPath(); x.roundRect(14, y, 22, 22, 4); x.stroke();
    if (active) rect(0, y - 10, 2, 42, c('activityBar.activeBorder'));
  }
  x.fillStyle = c('activityBarBadge.background'); x.beginPath(); x.arc(36, titleH + 14 + 48 + 20, 7, 0, 7); x.fill();
  text('2', 33, titleH + 14 + 48 + 20, c('activityBarBadge.foreground'), `bold 10px ${UI}`);

  // sidebar
  rect(actW, titleH, sideW, H - titleH - statusH, c('sideBar.background'));
  rect(edX - 1, titleH, 1, H - titleH - statusH, c('sideBar.border'));
  text('EXPLORER', actW + 18, titleH + 20, c('sideBarTitle.foreground'), `11px ${UI}`);
  text('v FROG-PROJECT', actW + 10, titleH + 48, c('sideBarSectionHeader.foreground'), `bold 11px ${UI}`);
  const files = [['v src', 0, 'sideBar.foreground'], ['app.ts', 1, 'list.activeSelectionForeground', null, true],
    ['frog.ts', 1, 'gitDecoration.modifiedResourceForeground', 'M'], ['pond.ts', 1, 'sideBar.foreground'],
    ['utils.ts', 1, 'gitDecoration.untrackedResourceForeground', 'U'], ['old.ts', 1, 'gitDecoration.deletedResourceForeground', 'D'],
    ['> node_modules', 0, 'gitDecoration.ignoredResourceForeground'], ['README.md', 0, 'sideBar.foreground'], ['package.json', 0, 'gitDecoration.modifiedResourceForeground', 'M']];
  files.forEach(([n, ind, col, badge, sel], i) => {
    const y = titleH + 72 + i * 24;
    if (sel) rect(actW, y - 11, sideW - 1, 22, c('list.activeSelectionBackground'));
    if (i === 3) rect(actW, y - 11, sideW - 1, 22, c('list.hoverBackground'));
    text(n, actW + 18 + ind * 16, y, c(col), `13px ${UI}`);
    if (badge) text(badge, edX - 22, y, c(col), `12px ${UI}`);
  });

  // tabs + breadcrumbs
  rect(edX, titleH, W - edX, tabsH, c('editorGroupHeader.tabsBackground'));
  rect(edX, titleH, 130, tabsH, c('tab.activeBackground')); rect(edX, titleH, 130, 2, c('tab.activeBorderTop'));
  text('app.ts', edX + 40, titleH + 18, c('tab.activeForeground'), `13px ${UI}`);
  text('TS', edX + 14, titleH + 18, c('editorBracketHighlight.foreground2'), `bold 10px ${UI}`);
  rect(edX + 130, titleH, 1, tabsH, c('tab.border'));
  text('frog.ts  ●', edX + 160, titleH + 18, c('tab.inactiveForeground'), `13px ${UI}`);
  rect(edX + 260, titleH, 1, tabsH, c('tab.border'));
  rect(edX, titleH + tabsH, W - edX, crumbH, c('editor.background'));
  text('src  ›  app.ts  ›  TreeFrog  ›  jump', edX + 16, titleH + tabsH + 12, c('breadcrumb.foreground'), `12px ${UI}`);

  // editor
  rect(edX, edY, W - edX, panelY - edY, c('editor.background'));
  const lh = 22, gut = 60, cw = (x.font = `14px ${MONO}`, x.measureText('M').width), cursorLine = 11;
  const bracketCols = [c('editorBracketHighlight.foreground1'), c('editorBracketHighlight.foreground2'), c('editorBracketHighlight.foreground3')];
  let depth = 0;
  CODE.forEach((tokens, i) => {
    const y = edY + 8 + i * lh + lh / 2;
    if (i === cursorLine) rect(edX + gut - 6, y - lh / 2, W - edX - gut, lh, c('editor.lineHighlightBackground'));
    const ln = String(i + 1);
    text(ln, edX + 40 - ln.length * 8, y, i === cursorLine ? c('editorLineNumber.activeForeground') : c('editorLineNumber.foreground'), `13px ${MONO}`);
    if (i >= 7 && i <= 13) rect(edX + gut + cw * 2 - 1, y - lh / 2, 1, lh, c(i >= 10 && i <= 12 ? 'editorIndentGuide.activeBackground1' : 'editorIndentGuide.background1'));
    let X = edX + gut;
    for (const [t, cat] of tokens) {
      const font = `${ITALIC.has(cat) ? 'italic ' : ''}14px ${MONO}`;
      if (cat === 'par' && t === 'height') { x.font = font; rect(X, y - lh / 2 + 2, x.measureText(t).width, lh - 4, c('editor.wordHighlightBackground')); }
      if (cat !== 'pun') { X += text(t, X, y, s[cat], font); continue; }
      for (const ch of t) {                         // bracket pair colorization, like VS Code's default
        let col = s.pun;
        if ('([{'.includes(ch)) col = bracketCols[depth++ % 3];
        else if (')]}'.includes(ch)) col = bracketCols[--depth % 3];
        X += text(ch, X, y, col, font);
      }
    }
    if (i === cursorLine) rect(edX + gut + cw * 13, y - lh / 2 + 2, 2, lh - 4, c('editorCursor.foreground'));
  });
  // a selection and a find match, so those colors show up too
  rect(edX + gut + cw * 6, edY + 8 + 3 * lh + 2, cw * 8, lh - 4, c('editor.selectionBackground'));
  // hover widget
  const hx = edX + gut + cw * 22, hy = edY + 8 + 14 * lh - 10;
  x.fillStyle = c('editorHoverWidget.background'); x.strokeStyle = c('editorHoverWidget.border');
  x.beginPath(); x.roundRect(hx, hy, 330, 52, 4); x.fill(); x.stroke();
  let hX = hx + 12;
  for (const [t, cat] of [['(method) ', 'fg'], ['TreeFrog', 'ty'], ['.', 'pun'], ['jump', 'fn'], ['(', 'pun'], ['height', 'par'], [': ', 'pun'], ['number', 'ty'], [')', 'pun']])
    hX += text(t, hX, hy + 17, s[cat], `${ITALIC.has(cat) ? 'italic ' : ''}13px ${MONO}`);
  text('Makes the frog jump. Returns false above MAX_JUMP.', hx + 12, hy + 38, c('editorWidget.foreground'), `12px ${UI}`);
  // scrollbar slider
  rect(W - 14, edY + 10, 10, 120, c('scrollbarSlider.background'));

  // panel + terminal
  rect(edX, panelY, W - edX, panelH, c('panel.background')); rect(edX, panelY, W - edX, 1, c('panel.border'));
  let px = edX + 16;
  for (const [t, a] of [['PROBLEMS', 0], ['OUTPUT', 0], ['DEBUG CONSOLE', 0], ['TERMINAL', 1]]) {
    const w = text(t, px, panelY + 18, a ? c('panelTitle.activeForeground') : c('panelTitle.inactiveForeground'), `11px ${UI}`);
    if (a) rect(px, panelY + 30, w, 1, c('panelTitle.activeBorder'));
    px += w + 26;
  }
  const A = k => c('terminal.ansi' + k), tf = c('terminal.foreground');
  const prompt = cmd => [['datnt1@ubuntu', A('BrightGreen')], [':', tf], ['~/frog-project', A('BrightBlue')], ['$ ', tf], [cmd, tf]];
  const term = [
    prompt('git status -s'),
    [[' M ', A('Red')], ['src/frog.ts', tf]],
    [['A  ', A('Green')], ['src/utils.ts', tf]],
    [['?? ', A('Red')], ['notes.txt', tf]],
    prompt('npm test'),
    [[' ✓ ', A('Green')], ['TreeFrog jumps ', tf], ['(3 ms)', A('BrightBlack')]],
    [[' ✓ ', A('Green')], ['Pond holds 7 frogs ', tf], ['(1 ms)', A('BrightBlack')]],
    [[' ⚠ ', A('Yellow')], ['1 warning: ', A('Yellow')], ['unused import ', tf], ['Frog', A('Cyan')]],
    [['Tests: ', tf], ['2 passed', A('BrightGreen')], [', 2 total', tf]],
    prompt(''),
  ];
  term.forEach((segs, i) => {
    let X = edX + 16; const y = panelY + 52 + i * 21;
    for (const [t, col] of segs) X += text(t, X, y, col, `13px ${MONO}`);
    if (i === term.length - 1) rect(X, y - 9, 8, 18, c('terminalCursor.foreground'));
  });

  // status bar
  const sy = H - statusH;
  rect(0, sy, W, statusH, c('statusBar.background')); rect(0, sy, W, 1, c('statusBar.border'));
  rect(0, sy, 34, statusH, c('statusBarItem.remoteBackground'));
  text('><', 9, sy + 12, c('statusBarItem.remoteForeground'), `bold 12px ${UI}`);
  text('main*    x 0  ! 1', 46, sy + 12, c('statusBar.foreground'), `12px ${UI}`);
  text('Ln 12, Col 18    Spaces: 2    UTF-8    TypeScript', W - 330, sy + 12, c('statusBar.foreground'), `12px ${UI}`);
  return cv;
}

const a = drawWindow('frog-green-color-theme.json', SYNTAX.green, 'Frog Green');
const b = drawWindow('frog-green-terminal-color-theme.json', SYNTAX.terminal, 'Frog Green Terminal');
const out = createCanvas(1600, 2016), o = out.getContext('2d');
o.fillStyle = '#000'; o.fillRect(0, 0, 1600, 2016); o.drawImage(a, 0, 0); o.drawImage(b, 0, 1016);
fs.writeFileSync(path.join(__dirname, 'preview.png'), out.encodeSync('png'));
fs.writeFileSync(path.join(__dirname, 'preview-frog-green.png'), a.encodeSync('png'));
fs.writeFileSync(path.join(__dirname, 'preview-terminal.png'), b.encodeSync('png'));
console.log('preview.png, preview-frog-green.png, preview-terminal.png');
