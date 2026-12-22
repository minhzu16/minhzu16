// Draws every card in light and dark, then writes README.md.
import { mkdir, readFile, writeFile, rm, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as icons from 'simple-icons';

const dir = new URL('.', import.meta.url);
const root = new URL('../', dir);
const cfg = JSON.parse(await readFile(new URL('config.json', dir), 'utf8'));
const exists = (u) => access(u).then(() => true, () => false);

/* ---------- data ---------- */
const dataUrl = new URL('data/github.json', dir);
const sample = !(await exists(dataUrl));
const data = sample ? sampleData() : JSON.parse(await readFile(dataUrl, 'utf8'));
function sampleData() {
  const r = rng(7), end = Date.now();
  const days = Array.from({ length: 365 }, (_, i) => [new Date(end - (364 - i) * 864e5).toISOString().slice(0, 10), r() < 0.5 ? 0 : Math.floor(r() * 9)]);
  return { commits: 120, stars: 8, languages: { TypeScript: 60, Java: 40 }, pullRequests: 12, issues: 6, repos: 10, contributions: days.reduce((a, d) => a + d[1], 0), days };
}
const sampleTag = (x, y, t) => (sample ? txt(x, y, 'Sample data', 15, t.ink, 700, 'end') : '');

/* ---------- helpers ---------- */
function rng(seed) {
  let s = seed;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const n = (v) => +v.toFixed(2);
const CW = 0.6; // JetBrains Mono advance, in em
const width = (s, size) => String(s).length * size * CW;
const fit = (s, size, max) => Math.min(size, max / (String(s).length * CW));
const txt = (x, y, s, size, fill, weight = 400, anchor = 'start') =>
  `<text x="${n(x)}" y="${n(y)}" font-size="${n(size)}" fill="${fill}"${weight === 700 ? ' font-weight="700"' : ''}${anchor === 'start' ? '' : ` text-anchor="${anchor}"`}>${esc(s)}</text>`;
const cell = (x, y, s, fill, r = s * 0.2) => `<rect x="${n(x)}" y="${n(y)}" width="${n(s)}" height="${n(s)}" rx="${n(r)}" fill="${fill}"/>`;
const wrap = (s, max) => s.split(' ').reduce((l, w) => { const last = l[l.length - 1]; if ((last + ' ' + w).trim().length <= max) l[l.length - 1] = (last + ' ' + w).trim(); else l.push(w); return l; }, ['']);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (d) => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8)}`;
const num = (v) => Number(v).toLocaleString('en-US');

/* Animation. One 14s loop: build within ~2.5s, hold, clear, rebuild.
   Without animation every element rests in its finished state. */
const LOOP = 14, MAX_DELAY = 2;
const step = (delay, body, kind = 'a') =>
  `<g class="${kind}" style="animation-delay:${n(Math.min(delay, MAX_DELAY) - LOOP)}s">${body}</g>`;
const CSS = `
.a,.d,.g,.o,.w{animation:a ${LOOP}s ease-out infinite both}
.d{animation-name:d}.g{animation-name:g;transform-origin:0 0}.o{animation-name:o}.w{animation-name:w}
@keyframes a{0%{opacity:0}3%,81%{opacity:1}84%,100%{opacity:0}}
@keyframes d{0%{opacity:0;transform:translateY(-70px)}3%,81%{opacity:1;transform:none}84%,100%{opacity:0;transform:none}}
@keyframes g{0%{clip-path:inset(0 0 100% 0)}18%,81%{clip-path:inset(0 0 0 0);opacity:1}84%{opacity:0}100%{clip-path:inset(0 0 100% 0);opacity:0}}
@keyframes o{0%{opacity:1}4%,81%{opacity:0}85%,100%{opacity:1}}
@keyframes w{0%{opacity:0;transform:translateX(0)}1%{opacity:.35}15%{opacity:.35}17%,100%{opacity:0;transform:translateX(var(--w))}}
@media (prefers-reduced-motion:reduce){.a,.d,.g,.o,.w{animation:none}}`;

const fontDir = new URL('node_modules/jetbrains-mono/fonts/webfonts/', root);
const fonts = { 400: await readFile(new URL('JetBrainsMono-Regular.woff2', fontDir)), 700: await readFile(new URL('JetBrainsMono-Bold.woff2', fontDir)) };
async function card(name, w, h, title, draw) {
  for (const mode of ['light', 'dark']) {
    const t = cfg.theme[mode];
    const body = draw(t, mode);
    const chars = { 400: '', 700: '' };
    for (const m of body.matchAll(/<text([^>]*)>([^<]*)<\/text>/g)) chars[m[1].includes('font-weight="700"') ? 700 : 400] += m[2].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
    let face = '';
    for (const k of [400, 700]) if (chars[k]) {
      const b = await subsetFont(fonts[k], [...new Set(chars[k])].sort().join(''), { targetFormat: 'woff2' });
      face += `@font-face{font-family:JBM;font-weight:${k};src:url(data:font/woff2;base64,${b.toString('base64')}) format("woff2")}`;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h + GAP}" viewBox="0 0 ${w} ${h + GAP}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><style>${face}text{font-family:JBM,ui-monospace,Menlo,Consolas,monospace;white-space:pre}${CSS}</style><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${t.bg}" stroke="${t.border}" stroke-width="2"/>${body}</svg>\n`;
    await writeFile(new URL(`cards/${name}-${mode}.svg`, dir), svg);
  }
  cards[name] = title;
}
const GAP = 14; // transparent space under each card
const cards = {};
await rm(new URL('cards/', dir), { recursive: true, force: true });
await mkdir(new URL('cards/', dir), { recursive: true });

/* ---------- header ---------- */
const FONT = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110', C: '01111 10000 10000 10000 10000 10000 01111',
  D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01111 10000 10000 10011 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001', I: '11111 00100 00100 00100 00100 00100 11111',
  J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000', Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 11011 10001', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
};
const mix = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
// Seven shades: the four lit ramp colours with a blend between each pair.
const shades = (t) => [1, 1.5, 2, 2.5, 3, 3.5, 4].map((v) => (v % 1 ? mix(t.ramp[v - 0.5], t.ramp[v + 0.5], 0.5) : t.ramp[v]));

// 40x40 grid of 0 (empty) to 7. Uses profile/portrait.*, or the GitHub identicon shape until there is one.
async function portrait() {
  for (const ext of ['jpg', 'jpeg', 'png', 'webp']) {
    const u = new URL(`portrait.${ext}`, dir);
    if (!(await exists(u))) continue;
    // A transparent background is used as is; a plain one is removed below.
    const img = sharp(await readFile(u)).rotate().resize(40, 40, { fit: 'cover', position: 'attention' });
    if ((await sharp(await readFile(u)).metadata()).hasAlpha) {
      const { data: d, info } = await img.toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      return { photo: true, grid: Array.from({ length: 1600 }, (_, i) => (d[i * info.channels + info.channels - 1] < 128 ? 0 : 1 + Math.min(6, Math.floor((d[i * info.channels] / 256) * 7)))) };
    }
    const px = await img.flatten({ background: '#fff' }).greyscale().normalise().raw().toBuffer();
    const at = (x, y) => px[y * 40 + x];
    const corner = [at(0, 0), at(1, 1), at(39, 0), at(38, 1)].sort((a, b) => a - b)[1];
    // Flood from the edges to drop a plain background.
    const bg = new Set(), q = [];
    for (let i = 0; i < 40; i++) q.push([i, 0], [0, i], [39, i]);
    while (q.length) { const [x, y] = q.pop(); const k = y * 40 + x; if (x < 0 || y < 0 || x > 39 || y > 39 || bg.has(k) || Math.abs(at(x, y) - corner) > 26) continue; bg.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
    return { photo: true, grid: Array.from(px, (v, i) => (bg.has(i) ? 0 : 1 + Math.min(6, Math.floor((v / 256) * 7)))) };
  }
  const shape = ['00100', '10001', '10101', '00100', '01010'], r = rng(16);
  return { photo: false, grid: Array.from({ length: 1600 }, (_, i) => {
    const x = i % 40, y = Math.floor(i / 40);
    const on = x >= 2 && x < 37 && y >= 2 && y < 37 && shape[Math.floor((y - 2) / 7)][Math.floor((x - 2) / 7)] === '1';
    return on ? 4 + Math.floor(((x + y) / 80) * 3 + r() * 1.2) : 0;
  }) };
}
const face = await portrait();
const lines = [cfg.role, [cfg.tagline, cfg.location].filter(Boolean).join('  ·  ')];
await card('header', 1280, 420, `${cfg.displayName}: ${lines.join(', ')}`, (t, mode) => {
  const sh = shades(t), P = 8.5, px = 40, py = 40, groups = {};
  face.grid.forEach((v, i) => {
    const x = i % 40, y = Math.floor(i / 40), k = Math.floor((x + y) / 4);
    // In light mode dark tones are strong colours; in dark mode bright tones are.
    const c = v ? (face.photo && mode === 'light' ? sh[7 - v] : sh[Math.min(6, v - 1)]) : t.ramp[0];
    (groups[k] ||= []).push(cell(px + x * P, py + y * P, 7.2, c, 1.6));
  });
  let out = Object.entries(groups).map(([k, g]) => step(k * 0.07, g.join(''))).join('');

  const name = cfg.displayName.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8);
  const nameCols = name.length * 6 - 1, X0 = 440, W = 800;
  const cols = Math.max(nameCols + 4, 36), pitch = W / cols, rows = Math.max(9, Math.min(13, Math.floor(242 / pitch)));
  const c0 = Math.floor((cols - nameCols) / 2), r0 = Math.floor((rows - 7) / 2), size = pitch * 0.84;
  const y0 = 40 + (242 - rows * pitch) / 2, r = rng(name.length * 31 + 5);
  const lit = (c, w) => { const i = Math.floor((c - c0) / 6), k = (c - c0) % 6; return c >= c0 && i < name.length && k < 5 && w >= r0 && w < r0 + 7 && FONT[name[i]].split(' ')[w - r0][k] === '1'; };
  let base = '', name2 = '', noise = '';
  for (let c = 0; c < cols; c++) {
    let on = '', nz = '';
    for (let w = 0; w < rows; w++) {
      const x = X0 + c * pitch, y = y0 + w * pitch, v = r();
      base += cell(x, y, size, t.ramp[0]);
      if (v > 0.55) nz += cell(x, y, size, t.ramp[v > 0.9 ? 3 : v > 0.75 ? 2 : 1]);
      if (lit(c, w)) on += cell(x, y, size, t.ramp[r() > 0.7 ? 4 : 3]);
    }
    const d = 0.1 + (c / cols) * 1.8;
    noise += `<g opacity="0" class="o" style="animation-delay:${n(d - LOOP)}s">${nz}</g>`;
    if (on) name2 += step(d, on);
  }
  out += base + noise + name2;
  out += `<rect class="w" style="--w:${W - 40}px;animation-delay:-${LOOP}s" opacity="0" x="${X0}" y="${n(y0)}" width="34" height="${n(rows * pitch)}" rx="8" fill="${t.ramp[4]}"/>`;
  out += step(1.2, txt(X0, 336, lines[0], fit(lines[0], 34, W), t.text, 700));
  out += step(1.5, txt(X0, 376, lines[1], fit(lines[1], 22, W), t.sub));
  return out;
});

/* ---------- about ---------- */
await card('about', 1280, 116 + cfg.about.length * 54, 'About, as a git log: ' + cfg.about.map((a) => a.message).join('; '), (t) => {
  let out = txt(44, 58, '$ git log --graph', 22, t.sub);
  const y = (i) => 110 + i * 54, last = cfg.about.length - 1;
  out += `<g class="g" style="animation-delay:-${LOOP}s"><rect x="54" y="${y(0)}" width="4" height="${last * 54}" fill="${t.ramp[2]}"/></g>`;
  cfg.about.forEach((a, i) => {
    const hash = createHash('sha1').update(a.date + a.message).digest('hex').slice(0, 7);
    const head = i === 0 ? 'HEAD -> main' : '', hx = 208;
    const mx = head ? hx + width(head, 17) + 42 : hx;
    const max = 1236 - 110 - mx;
    out += step(0.2 + i * 0.3, cell(46, y(i) - 10, 20, t.ramp[i ? 3 : 4], 4) + txt(92, y(i) + 7, hash, 21, t.ink, 700)
      + (head ? `<rect x="${hx}" y="${y(i) - 15}" width="${n(width(head, 17) + 24)}" height="30" rx="6" fill="${t.ramp[1]}"/>` + txt(hx + 12, y(i) + 6, head, 17, t.text, 700) : '')
      + txt(mx, y(i) + 7, a.message, fit(a.message, 21, max), t.text) + txt(1236, y(i) + 7, `${MONTHS[+a.date.slice(5, 7) - 1]} ${a.date.slice(0, 4)}`, 18, t.sub, 400, 'end'));
  });
  return out;
});

/* ---------- icons ---------- */
const FALLBACK = {
  linkedin: '<path d="M3 3h18v18H3zM7.5 10.5V17M7.5 7v.2M11.5 17v-6.500M11.500 13.500c0-4 5-4 5 0V17" fill="none" stroke="currentColor" stroke-width="2"/>',
  _: '<path d="M8 6l-6 6 6 6M16 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2"/>',
};
const icon = (slug, x, y, s, fill) => {
  const hit = icons['si' + slug[0].toUpperCase() + slug.slice(1)];
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s / 24)})" fill="${fill}" color="${fill}">${hit ? `<path d="${hit.path}"/>` : FALLBACK[slug] || FALLBACK._}</g>`;
};

/* ---------- stack ---------- */
const stackRows = Math.ceil(cfg.stack.length / 8);
await card('stack', 1280, 98 + stackRows * 146, 'Stack: ' + cfg.stack.map((s) => s.name).join(', '), (t) =>
  txt(44, 58, 'Stack', 24, t.text, 700) + cfg.stack.map((s, i) => {
    const x = 44 + (i % 8) * 150.3, y = 84 + Math.floor(i / 8) * 146, w = 140;
    return `<rect x="${n(x)}" y="${y}" width="${w}" height="130" rx="12" fill="${t.ramp[0]}"/>`
      + step((i % 8) * 0.14 + Math.floor(i / 8) * 0.35, icon(s.icon, x + w / 2 - 24, y + 24, 48, t.ink) + txt(x + w / 2, y + 106, s.name, fit(s.name, 17, w - 14), t.text, 400, 'middle'));
  }).join(''));

/* ---------- stats + languages ---------- */
const stats = [['Commits', data.commits], ['PRs', data.pullRequests], ['Issues', data.issues], ['Stars', data.stars], ['Repos', data.repos]].filter(([, v]) => v > 0);
await card('stats', 630, 400, 'GitHub stats: ' + stats.map(([k, v]) => `${num(v)} ${k}`).join(', '), (t) => {
  const max = Math.log10(1 + Math.max(...stats.map((s) => s[1]))), slot = 562 / stats.length;
  return txt(34, 54, 'Stats', 24, t.text, 700) + sampleTag(596, 54, t) + stats.map(([k, v], i) => {
    const h = Math.max(1, Math.round((Math.log10(1 + v) / max) * 8)), w = 62, cx = 34 + slot * (i + 0.5);
    let out = '';
    for (let b = 0; b < h; b++) out += step(0.1 + i * 0.12 + b * 0.14, [0, 1].map((c) => cell(cx - w / 2 + c * 32, 312 - b * 27, 30, t.ramp[Math.min(4, 1 + Math.floor((b / 8) * 4))], 5).replace('height="30"', 'height="25"')).join(''), 'd');
    return out + step(0.4 + i * 0.12 + h * 0.14, txt(cx, 312 - (h - 1) * 27 - 14, num(v), 24, t.text, 700, 'middle')) + txt(cx, 368, k, 18, t.sub, 400, 'middle');
  }).join('');
});

const langTotal = Object.values(data.languages).reduce((a, b) => a + b, 0) || 1;
let langs = Object.entries(data.languages).map(([k, v]) => ({ k, p: (v / langTotal) * 100 })).sort((a, b) => b.p - a.p);
if (langs.length > 5) langs = [...langs.slice(0, 4), { k: 'Other', p: langs.slice(4).reduce((a, l) => a + l.p, 0) }];
langs.forEach((l) => { l.c = Math.floor(l.p); });
[...langs].sort((a, b) => (b.p % 1) - (a.p % 1)).slice(0, 100 - langs.reduce((a, l) => a + l.c, 0)).forEach((l) => l.c++);
await card('languages', 630, 400, 'Languages: ' + langs.map((l) => `${l.k} ${l.c}%`).join(', '), (t) => {
  const col = [t.ramp[4], t.ramp[3], t.ramp[2], t.ramp[1], t.sub], seq = langs.flatMap((l, i) => Array(l.c).fill(col[i]));
  let out = txt(34, 54, 'Languages', 24, t.text, 700) + sampleTag(596, 54, t);
  for (let i = 0; i < 100; i += 5) out += step(i * 0.019, seq.slice(i, i + 5).map((c, j) => cell(34 + ((i + j) % 10) * 29, 84 + Math.floor(i / 10) * 29, 25, c, 5)).join(''));
  langs.forEach((l, i) => { const y = 118 + i * 54; out += step(0.3 + i * 0.3, cell(362, y - 15, 18, col[i], 4) + txt(392, y, l.k, 19, t.text) + txt(596, y, `${l.c}%`, 19, t.sub, 700, 'end')); });
  return out;
});

/* ---------- streak ---------- */
const today = new Date().toISOString().slice(0, 10);
const days = data.days.filter((d) => d[0] <= today);
let best = { len: 0 }, run = 0;
days.forEach((d, i) => { run = d[1] ? run + 1 : 0; if (run && run >= best.len) best = { len: run, from: i - run + 1, to: i }; });
let cur = 0, ci = days.length - 1;
if (days[ci] && !days[ci][1]) ci--; // today may still be empty
while (ci >= 0 && days[ci][1]) { cur++; ci--; }
const active = days.filter((d) => d[1]).length;
const plural = (v) => `${v} day${v === 1 ? '' : 's'}`;
const facts = [[num(data.contributions), 'contributions in the last year'], cur ? [plural(cur), `current streak, since ${day(days[ci + 1][0])}`] : [plural(active), 'with contributions'],
  best.len ? [plural(best.len), `best streak, ${day(days[best.from][0])} to ${day(days[best.to][0])}`] : ['0 days', 'best streak']];
await card('streak', 1280, 290, 'Contributions: ' + facts.map((f) => f.join(' ')).join(', '), (t) => {
  const P = 15.6, X = 44, Y = 108, off = new Date(days[0][0]).getUTCDay();
  const pk = days.map((d) => d[1]).filter(Boolean).sort((a, b) => a - b), q = (p) => pk[Math.floor(pk.length * p)] ?? 1;
  const lvl = (v) => (!v ? 0 : v <= q(0.33) ? 1 : v <= q(0.7) ? 2 : 3);
  let out = txt(44, 58, 'Contributions', 24, t.text, 700) + sampleTag(870, 58, t), weeks = {}, hot = '', lastM = '', lastX = -99;
  days.forEach((d, i) => {
    const w = Math.floor((i + off) / 7), x = X + w * P, y = Y + ((i + off) % 7) * P;
    (weeks[Math.floor(w / 2)] ||= []).push(cell(x, y, 13, t.ramp[lvl(d[1])], 3));
    if (i >= best.from && i <= best.to) hot += step(1.2 + (i - best.from) * Math.min(0.13, 0.8 / best.len), `<rect x="${n(x - 1)}" y="${n(y - 1)}" width="15" height="15" rx="3.500" fill="${t.ramp[4]}" stroke="${t.text}" stroke-width="2"/>`);
    const m = d[0].slice(5, 7);
    if (m !== lastM && +d[0].slice(8) <= 7 && x - lastX > 40 && x < X + 51 * P) { out += txt(x, Y - 12, MONTHS[+m - 1], 14, t.sub); lastX = x; }
    lastM = m;
  });
  out += Object.entries(weeks).map(([k, g]) => step(k * 0.045, g.join(''))).join('') + hot;
  facts.forEach(([a, b], i) => { const y = 78 + i * 74; out += step(0.5 + i * 0.4, txt(920, y, a, 30, t.text, 700) + txt(920, y + 26, b, fit(b, 16.5, 320), t.sub)); });
  return out;
});

/* ---------- projects ---------- */
await card('projects', 1280, 84, 'Projects', (t) => {
  let out = txt(44, 52, 'Projects', 24, t.text, 700);
  for (let i = 0; i < 44; i++) out += step(i * 0.03, cell(200 + i * 23.6, 33, 18, t.ramp[[0, 1, 2, 1, 3, 0, 2, 4, 1, 0, 3][(i * 7) % 11]], 4));
  return out;
});
const LANG = { Java: '#B07219', TypeScript: '#3178C6', JavaScript: '#F1E05A', Dart: '#00B4AB', Python: '#3572A5', Kotlin: '#A97BFF', HTML: '#E34C26', CSS: '#663399', 'C#': '#178600', Go: '#00ADD8', PHP: '#4F5D95' };
for (const [i, p] of cfg.projects.entries()) await card(`project-${i + 1}`, 630, 250, `${p.name}: ${p.description}`, (t) => {
  let x = 34, out = step(0, cell(34, 34, 12, t.ramp[3], 3) + cell(48, 34, 12, t.ramp[2], 3) + cell(34, 48, 12, t.ramp[1], 3) + cell(48, 48, 12, t.ramp[4], 3)) + step(0.2, txt(76, 57, p.name, fit(p.name, 27, 510), t.text, 700));
  wrap(p.description, 44).slice(0, 3).forEach((l, k) => { out += step(0.5 + k * 0.2, txt(34, 102 + k * 30, l, 20, t.sub)); });
  out += step(1, `<circle cx="42" cy="206" r="8" fill="${LANG[p.language] || t.ramp[3]}"/>` + txt(60, 212, p.language, 18, t.text));
  x = 60 + width(p.language, 18) + 26;
  p.tags.forEach((g, k) => { const w = width(g, 16) + 24; if (x + w > 600) return; out += step(1.2 + k * 0.15, `<rect x="${n(x)}" y="190" width="${n(w)}" height="32" rx="7" fill="${t.ramp[0]}"/>` + txt(x + 12, 211.5, g, 16, t.text)); x += w + 10; });
  return out;
});

/* ---------- links + footer ---------- */
const links = cfg.links.filter((l) => l.url);
for (const [i, l] of links.entries()) await card(`link-${i + 1}`, 300, 84, l.label, (t) => {
  const s = fit(l.label, 22, 200), w = 30 + 14 + width(l.label, s), x = (300 - w) / 2;
  return step(i * 0.2, icon(l.icon, x, 27, 30, t.ink) + txt(x + 44, 50, l.label, s, t.text, 700));
});
await card('footer', 1280, 150, 'git push origin main: everything up-to-date', (t) => {
  let out = txt(44, 50, '$ git push origin main', 21, t.sub);
  for (let i = 0; i < 54; i++) out += cell(44 + i * 22.1, 70, 18, t.ramp[0], 4) + step(i * 0.03, cell(44 + i * 22.1, 70, 18, t.ramp[1 + Math.floor((i / 54) * 4)], 4));
  return out + step(1.9, txt(44, 124, 'Everything up-to-date', 21, t.text, 700));
});

/* ---------- README ---------- */
const pic = (name, w, href) => {
  const img = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" width="${w}" alt="${esc(cards[name])}"></picture>`;
  return href ? `<a href="${esc(href)}">${img}</a>` : img;
};
const projects = cfg.projects.map((p, i) => pic(`project-${i + 1}`, '49%', p.url));
const readme = `<!-- Generated by profile/render.mjs. Edit profile/config.json instead. -->
<div align="center">

${pic('header', '98.5%')}
${pic('about', '98.5%')}
${pic('stack', '98.5%')}
${pic('stats', '49%')} ${pic('languages', '49%')}
${pic('streak', '98.5%')}
${pic('projects', '98.5%')}
${projects.reduce((o, p, i) => o + p + (i % 2 ? '\n' : ' '), '').trim()}
${links.map((l, i) => pic(`link-${i + 1}`, '23%', l.url)).join(' ')}
${pic('footer', '98.5%')}

</div>
`;
await writeFile(new URL('README.md', root), readme);

/* ---------- local preview, both themes ---------- */
const inline = async (mode) => {
  let html = readme.replace(/<source[^>]*>/g, '').replaceAll('-light.svg', `-${mode}.svg`);
  for (const m of new Set(html.match(/profile\/cards\/[\w-]+\.svg/g))) html = html.replaceAll(`"${m}"`, `"data:image/svg+xml;base64,${(await readFile(new URL(m, root))).toString('base64')}"`);
  return `<section class="${mode}"><div class="readme">${html}</div></section>`;
};
await writeFile(new URL('preview.html', dir), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Profile preview</title><style>body{margin:0}section{padding:32px 16px}.light{background:#fff}.dark{background:#0d1117}.readme{max-width:846px;margin:auto;font:16px/1.5 sans-serif}img{max-width:100%;vertical-align:middle}</style>${await inline('light')}${await inline('dark')}`);
console.log(`Rendered ${Object.keys(cards).length} cards x 2 themes${sample ? ' (sample data)' : ''}. Preview: profile/preview.html`);
