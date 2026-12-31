#!/usr/bin/env node
// Render wallpaper PNGs with Skia (@napi-rs/canvas).
// usage: node render.js <concept A-U> <width> <height> <out.png> [seed] [--tone=frog|emerald|lime] [--ui] [--grain=N] [--bright[=0..1]] [--frog] [--frogStyle=round|cute|simple|flat|ghost] [--frogPos=br|bl|tr|tl|center] [--frogOpacity=0..1] [--frogSize=0.09]
const fs = require('fs');
const { createCanvas, Path2D } = require('@napi-rs/canvas');
const renderWallpaper = require('./wallpaper.js');

const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => {
  const [k, v] = a.slice(2).split('='); return [k, v === undefined ? true : v];
}));
const [concept = 'A', w = '2560', h = '1440', out = `wallpaper-${concept}.png`, seed = '7'] = args.filter(a => !a.startsWith('--'));

const t0 = Date.now();
const cv = renderWallpaper({
  concept, w: +w, h: +h, seed: +seed, ui: !!flags.ui,
  grain: flags.grain !== undefined ? +flags.grain : undefined,
  bright: flags.bright !== undefined ? +flags.bright : 0,
  tone: flags.tone,
  frog: !!flags.frog,
  frogStyle: flags.frogStyle,
  frogPos: flags.frogPos,
  frogOpacity: flags.frogOpacity !== undefined ? +flags.frogOpacity : undefined,
  frogSize: flags.frogSize !== undefined ? +flags.frogSize : undefined
}, { createCanvas, Path2D });
fs.writeFileSync(out, cv.encodeSync('png'));
console.log(`${out}  ${w}x${h}  concept=${concept} seed=${seed}${flags.tone ? ' tone=' + flags.tone : ''}${flags.bright ? ' bright' : ''}${flags.frog ? ' frog:' + (flags.frogStyle || 'round') : ''}  ${Date.now() - t0}ms  ${(fs.statSync(out).size / 1e6).toFixed(2)}MB`);
