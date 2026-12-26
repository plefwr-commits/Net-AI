// Takes the app screens on the website's home page, the same way as the store
// pictures: the real app, as Sam's phone, with a pretend server. Run it after
// `npm run store:pictures`, which leaves the build it opens in .store/web:
//
//   npm run site:pictures

import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { status } from '../store/compose.mjs';
import { PHONE, serve } from '../store/phone.mjs';
import { takeScreen } from '../store/screens.mjs';
import { SITE_LANGUAGES, SITE_SCREENS } from './words.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const WEB = path.join(ROOT, '.store/web');
const RAW = path.join(ROOT, '.store/site');
const OUT = path.join(ROOT, 'scripts/site/pictures');
/** Twice as sharp as the page shows them. */
const SHARP = 2;
/** The minute on the phone, after lunch (sam.mjs). */
const TIME = '1:12';

// Any screen can be made on its own: npm run site:pictures -- dinner
const only = process.argv.slice(2);

const { chromium } = createRequire(import.meta.url)('playwright');
if (!fs.existsSync(WEB)) throw new Error('Run npm run store:pictures first: it builds the app these are taken from.');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const site = await serve(WEB);
try {
  const jobs = SITE_LANGUAGES.flatMap((lang) => SITE_SCREENS.filter((screen) => only.length === 0 || only.includes(screen)).map((screen) => [lang, screen]));
  await Promise.all([0, 1, 2].map(async () => {
    while (jobs.length > 0) {
      const [lang, screen] = jobs.shift();
      await takeScreen(browser, site.origin, RAW, lang, screen);
      const picture = `data:image/png;base64,${fs.readFileSync(path.join(RAW, `${lang}-${screen}.png`)).toString('base64')}`;
      const font = fs.readFileSync(path.join(ROOT, 'node_modules/@expo-google-fonts/plus-jakarta-sans/600SemiBold/PlusJakartaSans_600SemiBold.ttf')).toString('base64');
      // The time and battery go on top, where the phone would draw them.
      const page = await browser.newPage({ viewport: { width: PHONE.width, height: PHONE.height }, deviceScaleFactor: SHARP });
      await page.setContent(`<style>@font-face{font-family:Jakarta;src:url(data:font/ttf;base64,${font})}body{margin:0;font-family:Jakarta}img{display:block;width:100%}
        .status{position:absolute;inset:0 0 auto;box-sizing:border-box;height:${PHONE.top}px;padding:16px 28px 0 38px;display:flex;justify-content:space-between;align-items:center;font-size:17px}</style>
        <img src="${picture}">${status(TIME)}`);
      await page.evaluate(() => Promise.all([document.fonts.ready, document.images[0].decode()]));
      const shot = (await page.screenshot()).toString('base64');
      const webp = await page.evaluate(async (data) => {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        canvas.getContext('2d').drawImage(image, 0, 0);
        return canvas.toDataURL('image/webp', 0.88).split(',')[1];
      }, shot);
      await page.close();
      fs.writeFileSync(path.join(OUT, `${lang}-${screen}.webp`), Buffer.from(webp, 'base64'));
    }
  }));
} finally {
  await browser.close();
  site.close();
}
console.log('Made the pictures in scripts/site/pictures.');
