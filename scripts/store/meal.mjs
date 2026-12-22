// What Sam points the camera at in the first picture. A photo of a real meal
// saved as store/meal.jpg goes in as it is. Without one it's the app's own gold
// drawing of three tacos on a plate: plainly a drawing, never a made-up photo.

import fs from 'node:fs';
import path from 'node:path';

import { FOOD_ART, FOOD_ART_GRID } from '../../src/art/foodArt.ts';
import { foodArt } from '../../src/theme/tokens.ts';

/** Where each taco lies on the plate: left, top and turn. */
const TACOS = [[60, 345, -9], [600, 345, 9], [330, 372, 0]];

export const CAMERA = { width: 1200, height: 1600 };

export function drawing(name) {
  const line = `stroke="${foodArt.line}" stroke-width="${foodArt.lineWidth}" stroke-linecap="round" stroke-linejoin="round"`;
  const shapes = FOOD_ART[name].map(([paint, d]) => {
    if (paint === 'line' || paint === 'lineSoft') return `<path d="${d}" fill="none" ${line} stroke-opacity="${paint === 'line' ? 1 : foodArt.soft}"/>`;
    const flat = paint.endsWith('Flat');
    return `<path d="${d}" fill="${foodArt[flat ? paint.slice(0, -4) : paint]}" ${flat ? '' : line}/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FOOD_ART_GRID} ${FOOD_ART_GRID}" width="100%" height="100%">${shapes.join('')}</svg>`;
}

/** Writes the camera's picture as the one-frame film Chromium's pretend camera plays. */
export async function mealFilm(browser, root, out) {
  const film = path.join(out, 'meal.mjpeg');
  const photo = path.join(root, 'store/meal.jpg');
  const texture = (file) => `data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}`;
  const page = await browser.newPage({ viewport: CAMERA });
  await page.setContent(
    fs.existsSync(photo)
      ? `<body style="margin:0"><img src="${texture(photo)}" style="width:100vw;height:100vh;object-fit:cover">`
      : `<body style="margin:0;background:url(${texture(path.join(root, 'assets/textures/stone.jpg'))}) center/cover;display:grid;place-items:center;height:100vh">
         <div style="position:relative;width:1080px;height:1080px;border-radius:50%;background:radial-gradient(circle at 42% 36%,#fff 52%,#efece6 71%);box-shadow:16px 34px 46px rgba(60,40,15,.4)">
         ${TACOS.map(([left, top, turn]) => `<div style="position:absolute;left:${left}px;top:${top}px;width:420px;height:420px;transform:rotate(${turn}deg);filter:drop-shadow(6px 14px 12px rgba(60,40,15,.35))">${drawing('taco')}</div>`).join('')}</div>`,
  );
  await page.waitForTimeout(300);
  await page.screenshot({ path: film, type: 'jpeg', quality: 94 });
  await page.close();
  return film;
}
