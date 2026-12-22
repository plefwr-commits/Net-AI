// Makes every App Store and Google Play picture from the app as it is now, in
// English and Spanish: `npm run store:pictures`. It builds the web version with
// a pretend server, opens it as Sam's phone, takes the screens, and lays them
// out in store/pictures. Nothing leaves this computer.
//
// Needs Playwright with its Chromium (npx playwright install chromium), which
// isn't one of the app's packages. `--reuse` keeps the last build,
// `--layout` keeps the last screens too (for a change to the captions or the
// layout), and `--only ring,coach` makes just those pictures.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PICTURES } from './captions.ts';
import { composeBanner, composePicture, SIZES } from './compose.mjs';
import { mealFilm } from './meal.mjs';
import { FAKE_SERVER, serve } from './phone.mjs';
import { SCREEN_NAMES, takeScreen } from './screens.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const WORK = path.join(ROOT, '.store');
const WEB = path.join(WORK, 'web');
const RAW = path.join(WORK, 'screens');
const OUT = path.join(ROOT, 'store/pictures');
const LANGUAGES = ['en', 'es'];
/** How many pages are open at once. */
const HANDS = 4;

const flag = (name) => process.argv.includes(name);
const only = flag('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : PICTURES.map((p) => p.key);

function playwright() {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    throw new Error('This needs Playwright: npm install --global playwright, then npx playwright install chromium.');
  }
}

async function each(jobs, work) {
  const waiting = [...jobs];
  await Promise.all(Array.from({ length: HANDS }, async () => {
    while (waiting.length > 0) await work(waiting.shift());
  }));
}

const { chromium } = playwright();
if (!flag('--reuse') && !flag('--layout')) {
  console.log('Building the app with a pretend server...');
  fs.rmSync(WEB, { recursive: true, force: true });
  execFileSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', WEB], {
    cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, EXPO_PUBLIC_SUPABASE_URL: FAKE_SERVER, EXPO_PUBLIC_SUPABASE_ANON_KEY: 'pretend', EXPO_OFFLINE: '1' },
  });
}

const plain = await chromium.launch();
try {
  if (!flag('--layout')) {
    fs.mkdirSync(RAW, { recursive: true });
    const film = await mealFilm(plain, ROOT, RAW);
    const site = await serve(WEB);
    const camera = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${film}`] });
    try {
      await each(LANGUAGES.flatMap((lang) => SCREEN_NAMES.map((name) => [lang, name])), ([lang, name]) => takeScreen(camera, site.origin, RAW, lang, name));
    } finally {
      await camera.close();
      site.close();
    }
    console.log('Took the screens.');
  }
  const jobs = LANGUAGES.flatMap((lang) => Object.keys(SIZES).flatMap((store) => PICTURES.map((picture, index) => ({ lang, store, index, key: picture.key })))).filter((job) => only.includes(job.key));
  await each(jobs, ({ lang, store, index, key }) => composePicture(plain, ROOT, RAW, lang, store, index, path.join(OUT, lang, store, `${index + 1}-${key}.jpg`)));
  for (const lang of LANGUAGES) await composeBanner(plain, ROOT, RAW, lang, path.join(OUT, lang, 'google-play', 'feature-graphic.jpg'));
  console.log(`Made ${jobs.length + LANGUAGES.length} pictures in ${path.relative(ROOT, OUT)}.`);
} finally {
  await plain.close();
}
