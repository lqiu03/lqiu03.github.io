// Typesets every spine in Chrome, so the site needs no spine fonts: public/spines/<id>.webp as printed,
// and <id>-en.webp with the title and author in English. The publisher stays as printed on both.
// Needs Google Chrome; set CHROME to its path if it isn't in the usual macOS place.
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import { publisher, spines } from './spines.mjs';

const root = new URL('../', import.meta.url).pathname;
const read = p => JSON.parse(readFileSync(root + p, 'utf8'));
const books = read('src/data/books.json'), models = read('src/data/models.json'), douban = read('scripts/douban.json');
const S = 5; // px per mm
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const han = s => /\p{Script=Han}/u.test(s);
const author = s => s.replace(/[[(【][^\])】]*[\])】]\s*(?=\S)/g, '').split('、')[0].replace(/ 著$/, '').replace(/^美国/, '').replace(' - ', '-');

const printed = b => ({ key: b.id, b, title: b.title_zh, by: author(b.author_zh) });
const inEnglish = b => ({ key: `${b.id}-en`, b, title: b.title_en ?? b.title_zh, by: b.author_en.replace(/,.* and others$/, ' et al.') });
const all = [...books.map(printed), ...books.filter(b => b.title_en_status !== 'original').map(inEnglish)];

const html = all.map(({ key, b, title: full, by }) => {
  const [, bg, fg, face, x] = spines[b.id], m = models[b.id], w = m.t * S, h = m.h * S;
  const title = full.split(/\s*[:：]\s*/)[0].replace('’', "'"); // the curly one gets a full-width gap in vertical text
  const small = x.accent ?? fg, onFoot = x.foot ? (parseInt(x.foot.slice(1, 3), 16) > 180 && parseInt(x.foot.slice(3, 5), 16) > 130 ? '#1c1a17' : '#fff') : small;
  return `<div class="s ${face} ${han(title) ? 'zh' : 'en'}" id="s${key}" style="width:${w}px;height:${h}px;background:${bg};color:${fg}">
    ${x.cap ? `<i style="top:0;height:7.5%;background:${x.cap}"></i>` : ''}${x.foot ? `<i style="bottom:0;height:19%;background:${x.foot}"></i>` : ''}
    ${x.label ? `<i style="top:7%;height:42%;left:12%;right:12%;background:${x.label}"></i>` : ''}
    ${x.rule ? [4.5, 5.6, 94.4, 95.5].map(t => `<i style="top:${t}%;height:2.5px;background:${x.rule}"></i>`).join('') : ''}
    <b style="top:${x.cap || x.label ? 11 : 8}%" data-max="${x.label ? 35 : x.foot ? 42 : 47}">${esc(title)}</b>
    <em style="top:${x.label ? 53 : x.foot ? 56 : 61}%;color:${small}" data-max="${x.foot ? 22 : 19}">${esc(by)}</em>
    <u style="bottom:${x.rule ? 7 : 4}%;color:${onFoot}" data-max="13">${esc(publisher(douban[b.id].pub))}</u></div>`;
}).join('\n');
const page = `<!doctype html><meta charset="utf-8">${['noto-serif-sc/600', 'noto-sans-sc/700', 'lxgw-wenkai/400', 'crimson-pro/600', 'barlow-condensed/600'].map(f => `<link rel="stylesheet" href="/${f}.css">`).join('')}
<style>body{margin:0;display:flex;flex-wrap:wrap;align-items:flex-start;width:3600px}.s{position:relative;overflow:hidden;margin:10px}.s>*{position:absolute;font-style:normal;text-decoration:none}
i{left:0;right:0}b,em,u{left:0;right:0;width:fit-content;margin:0 auto;writing-mode:vertical-rl;white-space:nowrap;line-height:1}
.song{font-family:"Crimson Pro","Noto Serif SC"}.hei{font-family:"Barlow Condensed","Noto Sans SC"}.kai{font-family:"LXGW WenKai"}.kai.en{font-family:"Crimson Pro"}.serif{font-family:"Crimson Pro"}.sans{font-family:"Barlow Condensed"}
.song em,.song u,.hei em,.hei u,.kai em,.kai u{font-weight:400}b{font-weight:600}.hei b{font-weight:700}.kai.zh b{font-weight:400}.zh b{letter-spacing:.06em}.sans b{letter-spacing:.02em}</style>${html}`;

const types = { css: 'text/css', woff2: 'font/woff2' };
const server = createServer((q, r) => {
  if (q.url === '/') return r.setHeader('content-type', 'text/html'), r.end(page);
  try { r.setHeader('content-type', types[q.url.split('.').pop()] ?? 'text/plain'); r.end(readFileSync(`${root}node_modules/@fontsource${q.url}`)); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const tab = await browser.newPage();
await tab.setViewport({ width: 3600, height: 1400 });
await tab.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'networkidle0' });
await tab.evaluate(async () => {
  await document.fonts.ready;
  for (const s of document.querySelectorAll('.s')) {
    const W = s.clientWidth, H = s.clientHeight;
    for (const [sel, share, cap] of [['b', s.classList.contains('en') ? 0.66 : 0.58, 88], ['em', 0.34, 38], ['u', 0.27, 28]]) {
      const el = s.querySelector(sel), max = Number(el.dataset.max) / 100 * H;
      let size = Math.min(W * share, cap);
      el.style.fontSize = size + 'px';
      while (el.offsetHeight > max && size > 8) el.style.fontSize = (size *= 0.96) + 'px';
    }
  }
  await document.fonts.ready;
});
rmSync(`${root}public/spines`, { recursive: true, force: true });
mkdirSync(`${root}public/spines`, { recursive: true });
const tall = await tab.evaluate(() => document.documentElement.scrollHeight);
if (tall > 16000) throw new Error(`Page is ${tall}px tall; Chrome can only capture 16384. Widen it.`);
const full = await tab.screenshot({ fullPage: true });
const boxes = await tab.evaluate(() => [...document.querySelectorAll('.s')].map(s => { const r = s.getBoundingClientRect(); return [s.id.slice(1), Math.round(r.left), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)]; }));
await browser.close(); server.close();
await Promise.all(boxes.map(([id, left, top, width, height]) => sharp(full, { limitInputPixels: false }).extract({ left, top, width, height }).webp({ quality: 90 }).toFile(`${root}public/spines/${id}.webp`)));
console.log(`${boxes.length} spines`);
