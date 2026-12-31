#!/usr/bin/env node
// Build the "Papirus Teal Dark" VS Code file icon theme from Papirus SVG sources.
// usage: node build.js <path-to-papirus-icon-theme-repo>
//
// - File icons come from Papirus/32x32/mimetypes (symlinks resolved).
// - Folder icons come from Papirus/32x32/places/folder-teal-*.svg.
//   Papirus ships "-open" artwork for only a few named folders; the others are generated
//   by placing the folder's emblem on the folder-teal-open base (emblem moved down 1 unit,
//   the same shift Papirus uses for its own open variants).
// - File types Papirus has no icon for (TypeScript, Dockerfile, .env, lockfiles, ...) are drawn
//   in the same style: the Papirus page template recoloured, with a Papirus emblem or a
//   short label (Noto Sans Bold glyph outlines) on it.
// Output: icons/*.svg and papirus-teal-dark-icon-theme.json
const fs = require('fs');
const path = require('path');
const opentype = require('opentype.js');
const { loadImage, createCanvas } = require('@napi-rs/canvas');

const REPO = process.argv[2];
if (!REPO || !fs.existsSync(path.join(REPO, 'Papirus/32x32/places/folder-teal.svg'))) {
  console.error('usage: node build.js <papirus-icon-theme repo>'); process.exit(1);
}
const OUT = path.join(__dirname, 'icons');
const MIME = n => path.join(REPO, 'Papirus/32x32/mimetypes', n + '.svg');
const PLACE = n => path.join(REPO, 'Papirus/32x32/places', n + '.svg');
const FONT_CANDIDATES = [
  path.join(process.env.HOME, 'Library/Fonts/NotoSans-Bold.ttf'),
  '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
  '/usr/share/fonts/noto/NotoSans-Bold.ttf',
];
const FONT_COND_CANDIDATES = [
  path.join(process.env.HOME, 'Library/Fonts/NotoSans-CondensedBold.ttf'),
  '/usr/share/fonts/truetype/noto/NotoSans-CondensedBold.ttf',
];
const pickFont = list => { const f = list.find(p => fs.existsSync(p)); if (!f) throw new Error('font not found: ' + list[0]); return opentype.loadSync(f); };
const FONT = pickFont(FONT_CANDIDATES);
const FONT_COND = (() => { try { return pickFont(FONT_COND_CANDIDATES); } catch { return FONT; } })();

// ---------- SVG helpers ----------
const readSvg = file => fs.readFileSync(fs.realpathSync(file), 'utf8');
function topElements(svg) {
  const body = svg.replace(/^[\s\S]*?<svg\b[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const out = []; const re = /<(\/?)([a-zA-Z][\w:-]*)\b[^>]*?(\/?)>/g; let depth = 0, start = -1, m;
  while ((m = re.exec(body))) {
    const [all, close, , self] = m;
    if (close) { if (--depth === 0) out.push(body.slice(start, m.index + all.length)); }
    else if (self) { if (depth === 0) out.push(all); }
    else { if (depth === 0) start = m.index; depth++; }
  }
  return out;
}
const norm = s => s.replace(/\s+/g, ' ').trim();
const svgDoc = els => `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" version="1.1">\n ${els.join('\n ')}\n</svg>\n`;
const recolor = (els, from, to) => els.map(e => e.split(from).join(to));
const group = (els, attrs) => `<g ${attrs}>${els.join('')}</g>`;

// Bounding box of some SVG elements (in 32-unit space), measured by rasterising at 10x.
async function bbox(els) {
  const S = 10, img = await loadImage(Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${32 * S}" height="${32 * S}" viewBox="0 0 32 32"><g style="fill:#000">${recolor(els, /opacity:\s*0?\.\d+;?/g, '').join('')}</g></svg>`));
  const cv = createCanvas(32 * S, 32 * S), ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 8) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { x: x0 / S, y: y0 / S, w: (x1 - x0 + 1) / S, h: (y1 - y0 + 1) / S };
}
async function fit(els, cx, cy, maxW, maxH) {
  const b = await bbox(els); const s = Math.min(maxW / b.w, maxH / b.h);
  const r = v => +v.toFixed(4);
  return group(els, `transform="translate(${r(cx)},${r(cy)}) scale(${r(s)}) translate(${r(-(b.x + b.w / 2))},${r(-(b.y + b.h / 2))})"`);
}
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t).toString(16).padStart(2, '0')).join('');

// ---------- Papirus building blocks ----------
const FOLDER_BASE = topElements(readSvg(PLACE('folder-teal')));          // 6 elements
const FOLDER_OPEN_BASE = topElements(readSvg(PLACE('folder-teal-open')));
const BASE_SET = new Set(FOLDER_BASE.map(norm));
const EMBLEM = '#08382e';
function folderEmblem(name) {
  const els = topElements(readSvg(PLACE('folder-teal-' + name)));
  const em = els.filter(e => !BASE_SET.has(norm(e)));
  if (em.length === els.length) throw new Error('folder-teal-' + name + ' does not use the standard base');
  return em;
}
// Page template (shadow, page, corner shadow, corner, highlight) taken from application-json.
const PAGE_TPL = topElements(readSvg(MIME('application-json'))).slice(0, 5);
function page(color, corner = mix(color, '#ffffff', 0.35)) {
  return recolor(recolor(PAGE_TPL, '#1c59a5', color), '#6295d3', corner);
}
// White glyph with the Papirus 20% drop shadow (1 unit down).
const withShadow = (glyph, color = '#ffffff') => [
  `<g style="opacity:0.2" transform="translate(0,1)"><g style="fill:#000000">${glyph.replace(/(fill|stroke):#[0-9a-fA-F]{6}/g, '$1:#000000')}</g></g>`,
  `<g style="fill:${color}">${glyph}</g>`,
];
function label(text, { cx = 16, cy = 21, cond = text.length > 2, maxW = cond ? 16 : 15, maxH = cond ? 8.5 : 10 } = {}) {
  const f = cond ? FONT_COND : FONT;
  const p0 = f.getPath(text, 0, 0, 10), b = p0.getBoundingBox();
  const s = Math.min(maxW / (b.x2 - b.x1), maxH / (b.y2 - b.y1)), size = 10 * s;
  const p = f.getPath(text, cx - (b.x1 + (b.x2 - b.x1) / 2) * s, cy - (b.y1 + (b.y2 - b.y1) / 2) * s, size);
  return `<path d="${p.toPathData(2)}"/>`;
}
const pageLabel = (color, text, opts = {}) => [...page(color), ...withShadow(label(text, opts), opts.ink || '#ffffff')];
async function pageEmblem(color, emblemEls, { ink = '#ffffff', shadow = true, w = 13, h = 12 } = {}) {
  const g = await fit(recolor(emblemEls, EMBLEM, ink), 16, 21, w, h);
  return [...page(color, color === '#e4e4e4' ? '#fafafa' : undefined), ...(shadow ? withShadow(g, ink) : [g])];
}
// React atom
const ATOM = [0, 60, 120].map(a => `<ellipse cx="16" cy="21" rx="6.6" ry="2.5" transform="rotate(${a} 16 21)" style="fill:none;stroke:#ffffff;stroke-width:1.15"/>`).join('') +
  '<circle cx="16" cy="21" r="1.35"/>';

// Custom folder emblems (same style as Papirus: solid #08382e shapes on the folder front)
const CUSTOM_EMBLEMS = {
  test: [`<path style="fill:${EMBLEM};fill-rule:evenodd" d="M 16,13.5 A 5.5,5.5 0 1 0 16,24.5 A 5.5,5.5 0 1 0 16,13.5 Z M 12.9,19.1 14.1,17.9 15.3,19.1 18.7,15.7 19.9,16.9 15.3,21.5 Z"/>`],
  // isometric cube: solid hexagon split into three faces by front-colour lines
  build: [`<path style="fill:${EMBLEM}" d="M 16,13.4 20.85,16.2 V 21.8 L 16,24.6 11.15,21.8 V 16.2 Z"/>`,
    '<path style="fill:none;stroke:#16a085;stroke-width:1" d="M 16,19 11.15,16.2 M 16,19 20.85,16.2 M 16,19 V 24.6"/>'],
  // package box with lid and label slot
  package: [`<path style="fill:${EMBLEM};fill-rule:evenodd" d="M 11.3,14 H 20.7 C 21.1,14 21.4,14.3 21.4,14.7 V 16.8 H 10.6 V 14.7 C 10.6,14.3 10.9,14 11.3,14 Z M 11.4,17.6 H 20.6 V 23.3 C 20.6,23.7 20.3,24 19.9,24 H 12.1 C 11.7,24 11.4,23.7 11.4,23.3 Z M 14.4,18.8 V 20 H 17.6 V 18.8 Z"/>`],
  // database: the stacked-disc glyph from Papirus text-x-sql
  database: topElements(readSvg(MIME('text-x-sql'))).slice(5).map(e => e.replace(/fill:#[0-9a-fA-F]{6}/g, 'fill:' + EMBLEM)),
};

// ---------- FILE ICONS ----------
// id: [source, { ext, names, langs }]   source: 'papirus-mimetype-name' | async () => elements
const F = {
  python: ['text-x-python', { ext: 'py pyi pyw pyx pxd rpy', names: 'requirements.txt requirements-dev.txt pipfile pyproject.toml setup.py manage.py', langs: 'python' }],
  'python-bytecode': ['application-x-python-bytecode', { ext: 'pyc pyo pyd' }],
  go: ['text-x-go', { ext: 'go', names: 'go.mod go.sum go.work', langs: 'go go.mod go.sum go.work' }],
  json: ['application-json', { ext: 'json jsonc json5 jsonl ndjson geojson webmanifest har', langs: 'json jsonc jsonl snippets' }],
  text: ['text-x-generic', { ext: 'txt text', langs: 'plaintext' }],
  javascript: ['text-x-javascript', { ext: 'js mjs cjs es6', langs: 'javascript' }],
  html: ['text-html', { ext: 'html htm xhtml shtml ejs hbs handlebars mustache pug jade njk liquid', langs: 'html handlebars pug jade razor' }],
  css: ['text-css', { ext: 'css pcss postcss less', langs: 'css less postcss' }],
  scss: ['text-x-scss', { ext: 'scss', langs: 'scss' }],
  sass: ['text-x-sass', { ext: 'sass' }],
  stylus: ['text-x-stylus', { ext: 'styl stylus', langs: 'stylus' }],
  markdown: ['text-markdown', { ext: 'md markdown mdx mdown mkd mkdn', langs: 'markdown mdx' }],
  c: ['text-x-csrc', { ext: 'c', langs: 'c' }],
  cpp: ['text-x-c++src', { ext: 'cpp cc cxx c++ cp tcc ipp', langs: 'cpp cuda-cpp' }],
  'c-header': ['text-x-chdr', { ext: 'h' }],
  'cpp-header': ['text-x-c++hdr', { ext: 'hpp hh hxx h++ inl' }],
  java: ['text-x-java', { ext: 'java jav', names: 'pom.xml mvnw', langs: 'java' }],
  'java-class': ['application-x-class-file', { ext: 'class' }],
  'java-archive': ['application-x-java-archive', { ext: 'jar war ear' }],
  rust: ['text-rust', { ext: 'rs', names: 'cargo.toml rust-toolchain rust-toolchain.toml', langs: 'rust' }],
  ruby: ['text-x-ruby', { ext: 'rb erb rake gemspec ru rbs', names: 'gemfile rakefile vagrantfile podfile fastfile brewfile', langs: 'ruby erb' }],
  php: ['application-x-php', { ext: 'php phtml php3 php4 php5 phps', names: 'composer.json', langs: 'php' }],
  csharp: ['text-x-csharp', { ext: 'cs csx', langs: 'csharp' }],
  kotlin: ['text-x-kotlin', { ext: 'kt kts', langs: 'kotlin' }],
  dart: ['text-x-dart', { ext: 'dart', names: 'pubspec.yaml', langs: 'dart' }],
  lua: ['text-x-lua', { ext: 'lua luau rockspec', langs: 'lua' }],
  shell: ['text-x-script', { ext: 'sh bash zsh fish ksh csh tcsh bat cmd command', names: '.bashrc .zshrc .zshenv .zprofile .zlogin .zlogout .bash_profile .bash_logout .bash_aliases .profile .inputrc procfile', langs: 'shellscript bat fish' }],
  makefile: ['text-x-makefile', { ext: 'mk mak make', names: 'makefile gnumakefile', langs: 'makefile' }],
  cmake: ['text-x-cmake', { ext: 'cmake', names: 'cmakelists.txt cmakecache.txt', langs: 'cmake' }],
  yaml: ['application-yaml', { ext: 'yaml yml', langs: 'yaml' }],
  toml: ['application-toml', { ext: 'toml', langs: 'toml' }],
  xml: ['application-xml', { ext: 'xml xsd xsl xslt plist rss atom xaml csproj fsproj vbproj props targets resx wsdl', langs: 'xml xsl' }],
  sql: ['text-x-sql', { ext: 'sql psql mysql pgsql plsql', langs: 'sql' }],
  sqlite: ['application-x-sqlite3', { ext: 'db sqlite sqlite3 db3 s3db sl3 mdb accdb' }],
  image: ['image-x-generic', { ext: 'png jpg jpeg jfif gif webp bmp tif tiff ico icns avif heic heif jxl tga dng cr2 nef pbm pgm ppm pnm' }],
  svg: ['image-svg+xml', { ext: 'svg svgz' }],
  photoshop: ['image-vnd.adobe.photoshop', { ext: 'psd psb' }],
  gimp: ['image-x-xcf', { ext: 'xcf' }],
  krita: ['application-x-krita', { ext: 'kra' }],
  illustrator: ['application-illustrator', { ext: 'ai' }],
  eps: ['image-x-eps', { ext: 'eps' }],
  blender: ['application-x-blender', { ext: 'blend' }],
  model: ['model-stl', { ext: 'stl obj fbx gltf glb 3mf ply dae 3ds' }],
  video: ['video-x-generic', { ext: 'mp4 mkv webm mov avi flv wmv m4v mpg mpeg 3gp ogv m2ts vob' }],
  audio: ['audio-x-generic', { ext: 'mp3 wav ogg oga m4a aac opus wma aiff aif mid midi amr' }],
  flac: ['audio-x-flac', { ext: 'flac' }],
  pdf: ['application-pdf', { ext: 'pdf' }],
  archive: ['application-x-compress', { ext: 'zip tar gz tgz bz2 tbz tbz2 xz txz 7z rar zst tzst lz lz4 lzma z cab gzip' }],
  font: ['application-x-font-ttf', { ext: 'ttf otf woff woff2 eot pfb pfa fnt fon ttc' }],
  'windows-exe': ['application-x-msdos-program', { ext: 'exe msi scr' }],
  executable: ['application-x-executable', { ext: 'bin run appimage elf' }],
  'disk-image': ['application-x-iso', { ext: 'iso img' }],
  dmg: ['application-x-apple-diskimage', { ext: 'dmg' }],
  rpm: ['rpm', { ext: 'rpm' }],
  deb: ['application-x-deb', { ext: 'deb' }],
  apk: ['application-vnd.android.package-archive', { ext: 'apk aab xapk' }],
  'shared-lib': ['application-x-sharedlib', { ext: 'so dylib dll a lib ko' }],
  object: ['application-x-object', { ext: 'o' }],
  vm: ['application-x-qemu-disk', { ext: 'qcow2 qcow vdi vmdk vhd vhdx' }],
  vue: ['text-x-vue', { ext: 'vue', langs: 'vue' }],
  log: ['text-x-log', { ext: 'log', langs: 'log' }],
  diff: ['text-x-patch', { ext: 'patch diff rej', langs: 'diff' }],
  readme: ['text-x-readme', { names: 'readme readme.md readme.txt readme.rst readme.markdown readme.org' }],
  license: ['text-x-copying', { names: 'license license.md license.txt license.rst licence licence.md licence.txt copying copying.md copying.lesser unlicense notice notice.md license-mit' }],
  authors: ['text-x-authors', { names: 'authors authors.md authors.txt contributors contributors.md maintainers maintainers.md codeowners' }],
  changelog: ['text-x-changelog', { names: 'changelog changelog.md changelog.txt changes changes.md history history.md news news.md releases.md' }],
  install: ['text-x-install', { names: 'install install.md install.txt' }],
  csv: ['text-csv', { ext: 'csv tsv psv', langs: 'csv tsv' }],
  spreadsheet: ['x-office-spreadsheet', { ext: 'xls xlsx xlsm ods numbers' }],
  document: ['x-office-document', { ext: 'doc docx odt pages' }],
  presentation: ['x-office-presentation', { ext: 'ppt pptx odp' }],
  rtf: ['application-rtf', { ext: 'rtf' }],
  ebook: ['application-epub+zip', { ext: 'epub mobi azw3' }],
  haskell: ['text-x-haskell', { ext: 'hs lhs cabal', langs: 'haskell' }],
  scala: ['text-x-scala', { ext: 'scala sc sbt', langs: 'scala' }],
  elixir: ['text-x-elixir', { ext: 'ex exs eex heex leex', langs: 'elixir' }],
  erlang: ['text-x-erlang', { ext: 'erl hrl', names: 'rebar.config', langs: 'erlang' }],
  zig: ['text-x-zig', { ext: 'zig zon', langs: 'zig' }],
  nix: ['text-x-nix', { ext: 'nix', langs: 'nix' }],
  ocaml: ['text-x-ocaml', { ext: 'ml mli mll mly', langs: 'ocaml' }],
  crystal: ['text-x-crystal', { ext: 'cr' }],
  julia: ['text-julia', { ext: 'jl', langs: 'julia' }],
  r: ['text-r', { ext: 'r rmd rdata rds', langs: 'r' }],
  perl: ['application-x-perl', { ext: 'pl pm pod psgi', langs: 'perl perl6' }],
  vala: ['text-x-vala', { ext: 'vala vapi' }],
  nim: ['text-x-nim', { ext: 'nim nims nimble' }],
  fortran: ['text-x-fortran', { ext: 'f f77 f90 f95 f03 for ftn' }],
  tex: ['text-x-tex', { ext: 'tex sty cls dtx ltx', langs: 'latex tex' }],
  bibtex: ['text-x-bibtex', { ext: 'bib', langs: 'bibtex' }],
  typst: ['text-x-typst', { ext: 'typ' }],
  'objective-c': ['text-x-objcsrc', { ext: 'm', langs: 'objective-c' }],
  'objective-cpp': ['text-x-objc++src', { ext: 'mm', langs: 'objective-cpp' }],
  asm: ['text-x-asm', { ext: 'asm s nasm' }],
  verilog: ['text-x-vsrc', { ext: 'v sv svh vh', langs: 'verilog systemverilog' }],
  tcl: ['text-x-tcl', { ext: 'tcl tk' }],
  scheme: ['text-x-scheme', { ext: 'scm ss rkt' }],
  lisp: ['text-x-common-lisp', { ext: 'lisp lsp cl clj cljs cljc edn fnl', langs: 'clojure lisp' }],
  elisp: ['text-x-emacs-lisp', { ext: 'el elc', names: '.emacs' }],
  cobol: ['text-x-cobol', { ext: 'cob cbl cpy' }],
  pascal: ['text-x-pascal', { ext: 'pas pp dpr lpr', langs: 'pascal' }],
  ada: ['text-x-adasrc', { ext: 'ada adb ads' }],
  fsharp: ['text-x-fsharp', { ext: 'fs fsi fsx fsscript', langs: 'fsharp' }],
  coffeescript: ['text-x-coffeescript', { ext: 'coffee litcoffee cson', langs: 'coffeescript' }],
  vb: ['text-x-vbscript', { ext: 'vbs vb bas vba', langs: 'vb' }],
  asciidoc: ['text-asciidoc', { ext: 'adoc asciidoc rst', langs: 'asciidoc restructuredtext' }],
  org: ['text-org', { ext: 'org' }],
  subtitle: ['application-x-subrip', { ext: 'srt ass ssa vtt sub sbv' }],
  gradle: ['text-x-gradle', { ext: 'gradle groovy gvy', names: 'build.gradle build.gradle.kts settings.gradle settings.gradle.kts gradlew gradle.properties', langs: 'groovy' }],
  qml: ['text-x-qml', { ext: 'qml qmldir' }],
  meson: ['text-x-meson', { names: 'meson.build meson_options.txt meson.options', langs: 'meson' }],
  justfile: ['text-x-justfile', { ext: 'just', names: 'justfile .justfile' }],
  pkgbuild: ['text-x-pkgbuild', { names: 'pkgbuild .srcinfo' }],
  systemd: ['text-x-systemd-unit', { ext: 'service socket timer mount automount slice' }],
  'pgp-key': ['application-pgp-keys', { ext: 'asc gpg pgp sig pub kbx' }],
  certificate: ['application-x-pem-key', { ext: 'pem key crt cer der p12 pfx csr jks keystore p7b', names: 'id_rsa id_ed25519 id_ecdsa authorized_keys known_hosts' }],
  wasm: ['application-wasm', { ext: 'wasm wat' }],
  jupyter: ['application-x-ipynb+json', { ext: 'ipynb' }],
  po: ['text-x-po', { ext: 'po pot', langs: 'po' }],
  'gettext-mo': ['application-x-gettext-translation', { ext: 'mo' }],
  desktop: ['application-x-desktop', { ext: 'desktop' }],
  arduino: ['text-x-arduino', { ext: 'ino pde' }],
  template: ['text-x-generic-template', { ext: 'tpl tmpl template j2 jinja jinja2' }],
  torrent: ['application-x-bittorrent', { ext: 'torrent' }],
  flatpak: ['application-vnd.flatpak', { ext: 'flatpak flatpakref flatpakrepo' }],
  excalidraw: ['application-vnd.excalidraw+json', { ext: 'excalidraw' }],
  drawio: ['application-vnd.jgraph.mxfile', { ext: 'drawio dio' }],
  email: ['message-rfc822', { ext: 'eml msg mbox' }],

  // ---- drawn in Papirus style (no Papirus icon exists) ----
  typescript: [() => pageLabel('#3178c6', 'TS'), { ext: 'ts mts cts d.ts', langs: 'typescript' }],
  'react-ts': [() => [...page('#3178c6'), ...withShadow(ATOM)], { ext: 'tsx', langs: 'typescriptreact' }],
  react: [() => [...page('#0b9fbf'), ...withShadow(ATOM)], { ext: 'jsx', langs: 'javascriptreact' }],
  svelte: [() => pageLabel('#ff3e00', 'SV'), { ext: 'svelte', langs: 'svelte' }],
  swift: [() => pageLabel('#f05138', 'SW'), { ext: 'swift', langs: 'swift' }],
  graphql: [() => pageLabel('#e10098', 'GQL'), { ext: 'graphql gql graphqls', langs: 'graphql' }],
  terraform: [() => pageLabel('#7b42bc', 'TF'), { ext: 'tf tfvars hcl tfstate', langs: 'terraform hcl' }],
  powershell: [() => pageLabel('#2671be', 'PS'), { ext: 'ps1 psm1 psd1 ps1xml', langs: 'powershell' }],
  protobuf: [() => pageLabel('#5c6bc0', 'PB'), { ext: 'proto', langs: 'proto proto3' }],
  vim: [() => pageLabel('#019733', 'VIM'), { ext: 'vim', names: '.vimrc .gvimrc .ideavimrc vimrc', langs: 'viml' }],
  npm: [() => pageLabel('#cb3837', 'npm'), { names: 'package.json .npmrc .nvmrc .npmignore .yarnrc .yarnrc.yml .node-version' }],
  env: [() => pageLabel('#f2b01e', 'ENV', { ink: '#4a3300' }), { ext: 'env', names: '.env .env.local .env.example .env.sample .env.development .env.production .env.test .env.staging .env.defaults .envrc', langs: 'dotenv' }],
  docker: [() => pageEmblem('#2496ed', folderEmblem('docker'), { w: 14 }), { ext: 'dockerfile', names: 'dockerfile containerfile .dockerignore docker-compose.yml docker-compose.yaml docker-compose.override.yml compose.yml compose.yaml', langs: 'dockerfile dockercompose' }],
  git: [() => pageEmblem('#f05033', folderEmblem('git')), { names: '.gitignore .gitattributes .gitmodules .gitkeep .git-blame-ignore-revs .mailmap .gitconfig', langs: 'git-commit git-rebase ignore' }],
  gitlab: [() => pageEmblem('#fc6d26', folderEmblem('gitlab')), { names: '.gitlab-ci.yml' }],
  lock: [() => pageEmblem('#e4e4e4', folderEmblem('locked'), { ink: '#6b6b6b', shadow: false, w: 9, h: 11 }), { ext: 'lock lockb', names: 'package-lock.json pnpm-lock.yaml yarn.lock bun.lock bun.lockb cargo.lock poetry.lock gemfile.lock composer.lock flake.lock pipfile.lock uv.lock pubspec.lock mix.lock deno.lock' }],
  config: [() => pageEmblem('#607d8b', folderEmblem('development')), {
    ext: 'ini cfg conf config properties prefs',
    names: '.editorconfig .prettierrc .prettierrc.json .prettierrc.js .prettierrc.cjs .prettierrc.yml .prettierrc.yaml .prettierignore prettier.config.js prettier.config.cjs prettier.config.mjs ' +
      '.eslintrc .eslintrc.js .eslintrc.cjs .eslintrc.json .eslintrc.yml .eslintignore eslint.config.js eslint.config.mjs eslint.config.cjs eslint.config.ts ' +
      '.babelrc babel.config.js .browserslistrc .stylelintrc stylelint.config.js .swcrc biome.json ' +
      'tsconfig.json jsconfig.json tsconfig.base.json tsconfig.app.json tsconfig.node.json tsconfig.build.json ' +
      'vite.config.ts vite.config.js vite.config.mjs vitest.config.ts vitest.config.js webpack.config.js rollup.config.js rollup.config.mjs ' +
      'next.config.js next.config.mjs next.config.ts nuxt.config.ts svelte.config.js astro.config.mjs tailwind.config.js tailwind.config.ts ' +
      'postcss.config.js postcss.config.cjs postcss.config.mjs jest.config.js jest.config.ts turbo.json nx.json vercel.json netlify.toml renovate.json ' +
      'setup.cfg tox.ini .flake8 .pylintrc mypy.ini ruff.toml .ruff.toml .pre-commit-config.yaml .clang-format .clang-tidy .travis.yml',
    langs: 'ini properties',
  }],
  test: [() => pageEmblem('#43a047', CUSTOM_EMBLEMS.test, { w: 12, h: 12 }), { ext: 'test.ts test.tsx test.js test.jsx test.mjs test.cjs test.mts spec.ts spec.tsx spec.js spec.jsx spec.mjs spec.mts e2e.ts cy.ts cy.js' }],
};

// ---------- FOLDER ICONS ----------
// emblem source: Papirus folder-teal-<name> | custom emblem key (prefixed '+')
const D = {
  code: 'src source sources app apps utils util helpers helper hooks core code dev .vscode .idea .fleet',
  books: 'lib libs library libraries books book',
  applications: 'components component widgets widget ui modules plugins plugin extensions addons add-ons',
  '+package': 'node_modules vendor vendors packages bower_components .venv venv .pnpm-store third_party third-party thirdparty deps site-packages jspm_packages .yarn pods .bundle',
  tar: 'archive archives',
  '+build': 'dist build out output target release releases obj .next .nuxt .output .svelte-kit artifacts _build .build builds',
  '+test': 'test tests __tests__ spec specs e2e __mocks__ mocks mock fixtures fixture cypress playwright coverage testing .nyc_output __snapshots__ test-results',
  '+database': 'db database databases data migrations migration sql prisma seeds seeders schema schemas models model entities dumps',
  development: 'config configs conf .config settings etc cfg configuration tools tooling .circleci',
  git: '.git .husky .githooks',
  github: '.github github',
  gitlab: '.gitlab gitlab',
  docker: 'docker .docker .devcontainer containers container compose k8s kubernetes helm charts',
  documents: 'docs doc documentation wiki manual manuals guides guide documents document papers reports',
  pictures: 'images image img imgs icons icon pictures picture assets screenshots screenshot media graphics sprites textures wallpapers wallpaper previews preview figures figs art illustrations backgrounds logos logo',
  photo: 'photos photo camera dcim',
  videos: 'videos video movies movie clips recordings films',
  music: 'music audio sounds sound sfx songs podcasts',
  download: 'downloads download',
  public: 'public static www wwwroot htdocs share shared',
  templates: 'templates template layouts layout views view partials pages page _layouts _includes',
  script: 'scripts script bin .bin sh shell cmd tasks cli commands',
  network: 'i18n locales locale lang langs languages translations translation l10n intl network net web http',
  remote: 'api apis server servers backend services service remote endpoints routes router controllers middleware graphql rpc',
  recent: '.cache cache caches tmp temp .tmp .temp logs log history .history .parcel-cache .turbo',
  private: 'private secrets secret .ssh keys certs certificates cert .gnupg credentials .secrets ssl auth',
  locked: 'locked',
  backup: 'backup backups .backup old .old bak',
  notes: 'notes note journal todo todos memo drafts draft',
  obsidian: '.obsidian obsidian vault',
  android: 'android .android',
  apple: 'ios macos osx apple xcode .xcode mac iphone ipad watchos tvos',
  linux: 'linux debian ubuntu arch fedora',
  java: 'java jvm .gradle gradle .mvn maven kotlin',
  games: 'games game gaming levels',
  steam: 'steam',
  mail: 'mail email emails mails mailbox inbox',
  print: 'print prints printing',
  sync: 'sync .sync',
  syncthing: '.stfolder syncthing',
  systemd: 'systemd units',
  arduino: 'arduino firmware embedded hardware',
  snap: 'snap snaps',
  wine: 'wine .wine',
  vbox: 'vm vms virtualbox .vagrant vagrant vbox',
  vmware: 'vmware',
  'image-people': 'avatars avatar people users profiles profile team contacts',
  favorites: 'favorites favourites starred bookmarks',
  important: 'important urgent',
  cd: 'iso isos',
  torrent: 'torrents',
  dropbox: 'dropbox',
  'google-drive': 'google-drive gdrive googledrive',
  onedrive: 'onedrive',
  nextcloud: 'nextcloud',
  owncloud: 'owncloud',
  mega: 'mega',
  kde: 'kde .kde plasma',
  gnome: 'gnome .gnome',
  projects: 'projects project workspace workspaces repos repositories repo sandbox playground experiments labs',
  wifi: 'wifi wireless',
};
// Papirus artwork that already has an open variant (name -> open file)
const OFFICIAL_OPEN = {
  documents: 'folder-teal-documents-open', download: 'folder-teal-download-open', music: 'folder-teal-music-open',
  pictures: 'folder-teal-pictures-open', projects: 'folder-teal-projects-open', remote: 'folder-teal-remote-open',
  templates: 'folder-teal-templates-open', videos: 'folder-teal-videos-open', public: 'folder-teal-publicshare-open',
};
// Folders whose artwork is not a standard folder + emblem (no generated open variant)
const SPECIAL_FOLDERS = {
  home: { closed: 'user-teal-home', open: 'user-teal-home-open', names: 'home' },
  desktop: { closed: 'user-teal-desktop', open: 'user-teal-desktop', names: 'desktop' },
};

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const defs = {}; const theme = {
    iconDefinitions: defs, file: 'file', folder: 'folder', folderExpanded: 'folder-open',
    rootFolder: 'folder-root', rootFolderExpanded: 'folder-root-open',
    folderNames: {}, folderNamesExpanded: {}, fileExtensions: {}, fileNames: {}, languageIds: {},
    hidesExplorerArrows: false,
  };
  const put = (id, svg) => { fs.writeFileSync(path.join(OUT, id + '.svg'), svg); defs[id] = { iconPath: './icons/' + id + '.svg' }; };
  const copy = (id, file) => put(id, readSvg(file));
  const missing = [];
  const words = s => (s || '').split(/\s+/).filter(Boolean);
  const assign = (map, keys, id, kind) => { for (const k of keys) { const key = k.toLowerCase(); if (map[key] && map[key] !== id) console.warn(`! ${kind} "${key}" ${map[key]} -> ${id}`); map[key] = id; } };

  // generic file + folders
  copy('file', MIME('text-x-generic'));
  copy('folder', PLACE('folder-teal')); copy('folder-open', PLACE('folder-teal-open'));
  copy('folder-root', PLACE('folder-teal-projects')); copy('folder-root-open', PLACE('folder-teal-projects-open'));

  for (const [name, [src, map]] of Object.entries(F)) {
    const id = 'file-' + name;
    if (typeof src === 'function') put(id, svgDoc(await src()));
    else { const p = MIME(src); try { fs.realpathSync(p); copy(id, p); } catch { missing.push(src); continue; } }
    assign(theme.fileExtensions, words(map.ext), id, 'ext');
    assign(theme.fileNames, words(map.names), id, 'name');
    assign(theme.languageIds, words(map.langs), id, 'lang');
  }

  for (const [key, names] of Object.entries(D)) {
    const custom = key.startsWith('+'), name = key.replace('+', '');
    const id = 'folder-' + name, idOpen = id + '-open';
    let emblem;
    if (custom) { emblem = CUSTOM_EMBLEMS[name]; put(id, svgDoc([...FOLDER_BASE, ...emblem])); }
    else { copy(id, PLACE('folder-teal-' + name)); emblem = folderEmblem(name); }
    if (OFFICIAL_OPEN[name]) copy(idOpen, PLACE(OFFICIAL_OPEN[name]));
    else put(idOpen, svgDoc([...FOLDER_OPEN_BASE, group(emblem, 'transform="translate(0,1)"')]));
    assign(theme.folderNames, words(names), id, 'folder');
    assign(theme.folderNamesExpanded, words(names), idOpen, 'folderOpen');
  }
  for (const [name, s] of Object.entries(SPECIAL_FOLDERS)) {
    copy('folder-' + name, PLACE(s.closed)); copy('folder-' + name + '-open', PLACE(s.open));
    assign(theme.folderNames, words(s.names), 'folder-' + name, 'folder');
    assign(theme.folderNamesExpanded, words(s.names), 'folder-' + name + '-open', 'folderOpen');
  }

  fs.writeFileSync(path.join(__dirname, 'papirus-teal-dark-icon-theme.json'), JSON.stringify(theme, null, 1) + '\n');
  const n = k => Object.keys(theme[k]).length;
  console.log(`icons: ${Object.keys(defs).length}  extensions: ${n('fileExtensions')}  fileNames: ${n('fileNames')}  languageIds: ${n('languageIds')}  folderNames: ${n('folderNames')}`);
  if (missing.length) console.log('missing Papirus icons (skipped):', missing.join(' '));
})().catch(e => { console.error(e); process.exit(1); });
