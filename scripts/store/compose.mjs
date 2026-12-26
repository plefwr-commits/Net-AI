// Lays the real screens out as store pictures: the app's own blush marble, gold,
// flowers and type, one gold vein running through all of them so they read as
// one slab, and a plain phone that belongs to no brand. Sizes are in units of a picture 440
// wide, so every store's size comes from the same layout.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { LEFT_SPRAY, RIGHT_SPRAY } from '../../src/art/flowers.ts';
import { lookTokens } from '../../src/theme/tokens.ts';
import { BANNER, PICTURES } from './captions.ts';
import { PHONE } from './phone.mjs';

export const SIZES = {
  // App Store: the large iPhone size, and the medium one it also asks for.
  'iphone-large': { width: 1320, height: 2868 },
  'iphone-medium': { width: 1206, height: 2622 },
  // Google Play: 9:16.
  'google-play': { width: 1080, height: 1920 },
};
export const BANNER_SIZE = { width: 1024, height: 500 };
const UNIT = 440;
// The look everyone meets first.
const { palette, flower } = lookTokens('blush');

/** The time, signal and battery, at the phone's own size. */
export const status = (time) => `
  <div class="status"><b>${time}</b><svg width="67" height="13" viewBox="0 0 67 13" fill="${palette.ink}">
    <rect x="0" y="8" width="3" height="4.5" rx="1"/><rect x="4.7" y="5.7" width="3" height="6.8" rx="1"/><rect x="9.4" y="3.2" width="3" height="9.3" rx="1"/><rect x="14.1" y=".6" width="3" height="11.9" rx="1"/>
    <g fill="none" stroke="${palette.ink}" stroke-width="1.7" stroke-linecap="round"><path d="M23.2 4.6a9.6 9.6 0 0 1 13 0"/><path d="M25.7 7.4a6 6 0 0 1 8 0"/></g><circle cx="29.7" cy="10.7" r="1.6"/>
    <rect x="42.6" y=".9" width="20.8" height="11.2" rx="3.4" fill="none" stroke="${palette.ink}" stroke-opacity=".45"/><rect x="44.3" y="2.6" width="17.4" height="7.8" rx="2"/><path d="M64.8 4.6v3.8c.9-.3 1.4-1 1.4-1.9s-.5-1.6-1.4-1.9z" opacity=".5"/></svg></div>`;

/** The rim of the phone, around its screen. */
const RIM = 9;
const zoomOf = (width) => (width - 2 * RIM) / PHONE.width;

/** The phone, `width` units wide, with its screen's picture and the time on it. */
const phone = (picture, time, width, style = '') => {
  const zoom = zoomOf(width);
  return `<div class="phone" style="width:${width}px;padding:${RIM}px;${style}"><div class="screen" style="border-radius:${46 * zoom + 4}px;height:${PHONE.height * zoom}px">
    <img src="${picture}"><div style="position:absolute;inset:0 auto auto 0;width:${PHONE.width}px;transform:scale(${zoom});transform-origin:0 0">${status(time)}</div></div></div>`;
};
/** A piece of the app on its own, wherever the picture wants it. */
const loose = (picture, width, style) => `<img class="lifted" src="${picture}" style="width:${width}px;${style}">`;
/** A piece of the screen lifted toward you: bigger, and right over where it was. `from` is the side that stays put (0 left, 0.5 middle, 1 right). */
const lifted = (piece, phoneWidth, phoneTop, grow, from = 0.5, style = '') => {
  const zoom = zoomOf(phoneWidth);
  const width = piece.width * zoom;
  const left = (UNIT - phoneWidth) / 2 + RIM + piece.x * zoom - width * (grow - 1) * from;
  return `<img class="lifted" src="${piece.picture}" style="left:${left}px;top:${phoneTop + RIM + piece.y * zoom}px;width:${width * grow}px;transform:translateY(${(-50 * (grow - 1)) / grow}%);${style}">`;
};

/** The app's own flowers, `width` units wide. Put before the phone they stand behind it, after it in front. */
const spray = ({ leaves, bloom, width: w, height }, width, style) => {
  const line = `stroke="${flower.line}" stroke-width="${flower.lineWidth}" stroke-linejoin="round"`;
  return `<svg class="spray" viewBox="0 0 ${w} ${height}" width="${width}" style="${style}">${leaves.map((l) => `<path d="${l.leaf}" fill="${flower.leaf}" ${line}/>`).join('')}${leaves
    .map((l) => `<path d="${l.veins}" fill="none" stroke="${flower.line}" stroke-width="${flower.veinWidth}" stroke-linecap="round"/>`)
    .join('')}${bloom.map((petal) => `<path d="${petal.d}" fill="${flower[petal.paint]}" ${line}/>`).join('')}</svg>`;
};
const onRight = (width, top) => spray(RIGHT_SPRAY, width, `right:0;top:${top}px`);
const onLeft = (width, top) => spray(LEFT_SPRAY, width, `left:0;top:${top}px`);

/** A phone standing up from the bottom edge, with pieces lifted off its screen. */
const standing = (tall) => (tall ? { width: 366, top: 270 } : { width: 304, top: 216 });

/** What stands in each picture; `tall` is an iPhone's shape, otherwise Google Play's. */
const SCENES = {
  feel: {
    stone: 'rose',
    build({ shot, piece, tall }) {
      const { width, top } = standing(tall);
      const grow = 1.12;
      const answer = piece('feel', 'card');
      // The question ends where the answer begins, however many lines its words take.
      const begins = top + RIM + zoomOf(width) * (answer.y - (answer.height * (grow - 1)) / 2);
      return onRight(tall ? 150 : 170, top - 40) + phone(shot('feel'), '1:12', width, `top:${top}px`) + loose(shot('ask-card'), tall ? 372 : 312, `top:${begins + 12}px;transform:translate(-50%,-100%)`) + lifted(answer, width, top, grow);
    },
  },
  scan: {
    stone: 'gold',
    build({ shot, piece, tall }) {
      const { width, top } = standing(tall);
      return phone(shot('scan'), '1:12', width, `top:${top}px`) + lifted(piece('scan', 'confirm-totals'), width, top, 1.2);
    },
  },
  phase: {
    stone: 'blush',
    build({ shot, piece, tall }) {
      const { width, top } = standing(tall);
      const row = tall ? 376 : 316;
      // The two rows begin where the phase's food begins, so no line of it is half covered.
      const begins = top + RIM + zoomOf(width) * piece('cycle', 'food').y - 4;
      return onLeft(tall ? 150 : 170, top - 40) + phone(shot('cycle'), '1:12', width, `top:${top}px`) + loose(shot('topics-baby'), row, `top:${begins}px`) + ['perimenopause', 'energy'].map((topic, i) => loose(shot(`topics-${topic}`), row, `top:${begins + (i + 1) * (tall ? 88 : 76)}px`)).join('');
    },
  },
  coach: {
    stone: 'gold',
    build({ shot, piece, tall }) {
      const { width, top } = standing(tall);
      return phone(shot('coach'), '1:12', width, `top:${top}px`) + lifted(piece('coach', 'asked'), width, top, 1.2, 0.72) + lifted(piece('coach', 'answer'), width, top, 1.24, 0.5);
    },
  },
  nutrients: {
    stone: 'rose',
    build({ shot, piece, tall }) {
      const { width, top } = standing(tall);
      return onLeft(tall ? 150 : 170, top - 40) + phone(shot('nutrients'), '1:12', width, `top:${top}px`) + lifted(piece('nutrients', 'iron'), width, top, 1.08);
    },
  },
  kind: {
    stone: 'blush',
    build({ shot, piece, tall }) {
      const { width, top } = standing(tall);
      return onRight(tall ? 150 : 170, top - 40) + phone(shot('kind'), '1:12', width, `top:${top}px`) + lifted(piece('kind', 'bouquet'), width, top, 1.1) + lifted(piece('kind', 'breathe'), width, top, 1.14);
    },
  },
  shield: { stone: 'gold', low: true, build: ({ shot, tall }) => phone(shot('shield'), '7:41', tall ? 366 : 304, `top:${tall ? -62 : -92}px`) },
  garden: {
    stone: 'rose',
    build({ shot, piece, tall }) {
      const { width, top } = standing(tall);
      // The garden's own card lets the marble through, so it gets a white one to lie on.
      return phone(shot('garden'), '1:12', width, `top:${top}px`) + lifted(piece('garden', 'garden-bed'), width, top, 1.17, 0.5, `background:${palette.white};border-radius:26px`);
    },
  },
};

/** Draws the vein: a crack mended with gold, or with marble where the slab is gold. */
function drawVein({ index, count, unit, width, height, material, words, cross, sway }) {
  const canvas = document.querySelector('canvas');
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext('2d');
  const scale = width / unit;
  const tall = height / scale;
  let seed = 41;
  const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const rough = (a, b, sway, depth) => {
    if (depth === 0) return [a];
    const middle = [(a[0] + b[0]) / 2 + (next() - 0.5) * sway * 0.5, (a[1] + b[1]) / 2 + (next() - 0.5) * sway];
    return [...rough(a, middle, sway * 0.56, depth - 1), ...rough(middle, b, sway * 0.56, depth - 1)];
  };
  // A crack never runs through a caption. Every picture works this out the same way, so the edges still meet.
  const clear = (points) => points.every(([x, y]) => {
    const [from, to] = words[Math.min(count - 1, Math.max(0, Math.floor(x / unit)))];
    return y < from || y > to;
  });
  const vein = (points, thick, fade) => {
    const wide = points.map((_, i) => {
      const along = i / (points.length - 1);
      return thick * (0.55 + 0.45 * Math.sin(i * 0.19 + thick) * Math.sin(i * 0.053 + 1)) * (fade ? (1 - along) ** 0.8 : 1) + 0.35;
    });
    const side = (sign) => points.map(([x, y], i) => {
      const [p, q] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [x - ((q[1] - p[1]) / length) * wide[i] * sign, y + ((q[0] - p[0]) / length) * wide[i] * sign];
    });
    const shape = new Path2D();
    [...side(1), ...side(-1).reverse()].forEach(([x, y], i) => shape[i === 0 ? 'moveTo' : 'lineTo'](x, y));
    shape.closePath();
    pen.save();
    pen.shadowColor = 'rgba(70, 45, 12, .38)';
    pen.shadowBlur = 5 * scale;
    pen.shadowOffsetY = 1.6 * scale;
    pen.fillStyle = pen.createPattern(material, 'repeat');
    pen.fill(shape);
    pen.restore();
    pen.lineWidth = 0.45;
    pen.strokeStyle = 'rgba(255, 246, 220, .55)';
    pen.stroke(shape);
  };
  pen.setTransform(scale, 0, 0, scale, -index * width, 0);
  const all = [];
  for (let i = 0; i < count; i += 1) all.push(...rough([i * unit, cross[i] * tall], [(i + 1) * unit, cross[i + 1] * tall], sway, 7));
  all.push([count * unit, cross[count] * tall]);
  for (let i = 26; i < all.length - 30; i += 38 + Math.floor(next() * 22)) {
    const [x, y] = all[i];
    const turn = (next() > 0.5 ? 1 : -1) * (0.5 + next() * 0.8);
    const reach = 90 + next() * 150;
    const branch = rough([x, y], [x + Math.cos(turn) * reach, y + Math.sin(turn) * reach], 46, 5);
    const thick = 1.5 + next() * 1.1;
    if (clear(branch)) vein(branch, thick, true);
  }
  vein(all, 3.6, false);
}

const styles = (root) => {
  const font = (weight, name) => `@font-face{font-family:Jakarta;font-weight:${weight};src:url(${pathToFileURL(path.join(root, `node_modules/@expo-google-fonts/plus-jakarta-sans/${name}/PlusJakartaSans_${name}.ttf`))})}`;
  return `${font(500, '500Medium')}${font(600, '600SemiBold')}${font(800, '800ExtraBold')}
  *{box-sizing:border-box;margin:0}
  body{position:relative;overflow:hidden;font-family:Jakarta;color:${palette.ink};-webkit-font-smoothing:antialiased}
  .slab,canvas{position:absolute;inset:0;width:100%;height:100%}
  .slab{background-size:cover}
  .words{position:absolute;left:24px;right:24px;text-align:center}
  h1{display:inline-block;white-space:nowrap;font-weight:800;letter-spacing:-.04em;line-height:1.02;text-align:center}
  .words p{font-weight:600;letter-spacing:-.015em;line-height:1.32;text-wrap:balance;margin:0 auto}
  .phone{position:absolute;left:50%;transform:translateX(-50%);border-radius:58px;
    background:${palette.ink};box-shadow:0 0 0 1.2px ${palette.goldDeep},0 0 0 3.4px ${palette.gold},0 0 0 4.2px ${palette.goldDeep},0 3px 8px rgba(60,38,10,.28),0 34px 60px -8px rgba(60,38,10,.46)}
  .screen{position:relative;overflow:hidden;background:${palette.marble}}
  .screen img{display:block;width:100%}
  .spray{position:absolute;overflow:visible;filter:drop-shadow(0 6px 10px rgba(120,70,40,.18))}
  .status{height:${PHONE.top}px;padding:16px 28px 0 38px;display:flex;justify-content:space-between;align-items:center;font-size:17px}
  .status b{font-weight:600;letter-spacing:-.02em}
  .lifted{position:absolute;left:50%;transform:translateX(-50%);filter:drop-shadow(0 2px 3px rgba(60,38,10,.22)) drop-shadow(0 20px 26px rgba(60,38,10,.36))}`;
};

/** Makes the headline as big as its lines allow. */
function fitHeadline({ most, room }) {
  const h1 = document.querySelector('h1');
  h1.style.fontSize = `${most}px`;
  // Measured against a line that is exactly as long as the room, so the page's zoom cancels out.
  const line = document.createElement('div');
  line.style.cssText = `position:absolute;width:${room}px`;
  document.body.append(line);
  const share = h1.getBoundingClientRect().width / line.getBoundingClientRect().width;
  line.remove();
  if (share > 1) h1.style.fontSize = `${most / share}px`;
}

let drawn = 0;
async function draw(browser, root, out, file, size, html, after) {
  const page = await browser.newPage({ viewport: size });
  // Several are drawn at once, so each page has a name of its own.
  drawn += 1;
  const source = path.join(out, `.picture-${drawn}.html`);
  fs.writeFileSync(source, `<!doctype html><meta charset="utf-8"><style>html{zoom:${size.width / (size.unit ?? UNIT)}}${styles(root)}</style>${html}`);
  await page.goto(pathToFileURL(source).href);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
  await after(page);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // JPEG can't hold transparency, which the App Store refuses.
  await page.screenshot({ path: file, type: 'jpeg', quality: 93 });
  await page.close();
  fs.rmSync(source);
}

const texture = (root, name) => pathToFileURL(path.join(root, `assets/textures/${name}.jpg`)).href;
const headline = (text) => text.split('/').join('<br>');

/** `cross` is where the vein passes from one picture into the next, as a share of the height; `sway`, how far it wanders between. */
async function vein(page, root, index, stone, size, unit, words, { cross, sway } = { cross: [0.5, 0.42, 0.6, 0.44, 0.62, 0.5, 0.36, 0.34, 0.5], sway: 150 }) {
  await page.evaluate(
    async ([source, options, name]) => {
      const material = new Image();
      material.src = name;
      await material.decode();
      // eslint-disable-next-line no-new-func
      new Function(`return ${source}`)()({ ...options, material });
    },
    [drawVein.toString(), { index, count: PICTURES.length, unit, width: size.width, height: size.height, words, cross, sway }, texture(root, stone === 'gold' ? 'blush' : 'gold')],
  );
}

/** One store picture. `raw` holds the screens from screens.mjs. */
export async function composePicture(browser, root, raw, lang, store, index, file) {
  const { key, [lang]: words } = PICTURES[index];
  const size = SIZES[store];
  const h = (UNIT * size.height) / size.width;
  const tall = h / UNIT > 2;
  const scene = SCENES[key];
  const shot = (name) => pathToFileURL(path.join(raw, `${lang}-${name}.png`)).href;
  const piece = (name, part) => ({ picture: shot(`${name}-${part}`), ...JSON.parse(fs.readFileSync(path.join(raw, `${lang}-${name}.json`), 'utf8'))[part] });
  const place = scene.low ? `bottom:${tall ? 62 : 44}px` : `top:${tall ? 60 : 36}px`;
  const html = `<body style="width:${UNIT}px;height:${h}px">
    <div class="slab" style="background-image:url(${texture(root, scene.stone)});${index % 2 ? 'transform:scaleX(-1)' : ''}"></div><canvas></canvas>
    ${scene.build({ shot, piece, tall })}
    <div class="words" style="${place}"><h1>${headline(words[0])}</h1><p style="font-size:${tall ? 18 : 16}px;margin-top:${tall ? 14 : 10}px;max-width:340px">${words[1]}</p></div>`;
  await draw(browser, root, raw, file, size, html, async (page) => {
    await page.evaluate(fitHeadline, { most: tall ? 60 : 50, room: 388 });
    // Where the words stand in each picture, top to bottom.
    const words = PICTURES.map((p) => (SCENES[p.key].low ? [h - (tall ? 230 : 200), h] : [0, tall ? 256 : 206]));
    await vein(page, root, index, scene.stone, size, UNIT, words);
  });
}

/** Google Play's wide picture: the promise on the left, the app on the right. */
export async function composeBanner(browser, root, raw, lang, file) {
  const shot = (name) => pathToFileURL(path.join(raw, `${lang}-${name}.png`)).href;
  const html = `<body style="width:1024px;height:500px">
    <div class="slab" style="background-image:url(${texture(root, 'rose')})"></div><canvas></canvas>
    ${spray(RIGHT_SPRAY, 230, 'right:0;top:-18px')}${phone(shot('feel'), '1:12', 330, 'left:auto;right:92px;transform:rotate(6deg);top:62px')}
    ${loose(shot('ask-card'), 322, 'left:auto;right:90px;transform:rotate(6deg);bottom:174px')}
    <div class="words" style="left:72px;right:auto;top:0;height:500px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start">
      <div style="display:flex;align-items:center;gap:14px;font-size:27px;font-weight:600;letter-spacing:-.02em;margin-bottom:22px"><img src="${pathToFileURL(path.join(root, 'assets/icon.png')).href}" style="width:58px;border-radius:14px;box-shadow:0 6px 14px rgba(60,38,10,.35)">Net AI</div>
      <h1 style="text-align:left">${headline(BANNER[lang])}</h1></div>`;
  await draw(browser, root, raw, file, { ...BANNER_SIZE, unit: 1024 }, html, async (page) => {
    await page.evaluate(fitHeadline, { most: 92, room: 470 });
    // Low, under the words.
    await vein(page, root, 0, 'rose', BANNER_SIZE, 1024, PICTURES.map(() => [90, 405]), { cross: [0.9, 0.7, ...PICTURES.slice(1).map(() => 0.6)], sway: 70 });
  });
}
