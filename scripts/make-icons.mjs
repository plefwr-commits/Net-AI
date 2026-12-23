// Renders the app icon, the Android layers, the opening screen's picture and the
// web page's icon from assets/source/*.svg: `node scripts/make-icons.mjs`.
// Needs Playwright with its Chromium, like scripts/store/make.mjs.

import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets');

/** `clear` keeps the background see-through. The app icon can't be: the App Store refuses it. */
const ICONS = [
  { from: 'icon', to: 'icon', side: 1024 },
  { from: 'icon', to: 'favicon', side: 48 },
  { from: 'splash-icon', to: 'splash-icon', side: 1024, clear: true },
  { from: 'android-foreground', to: 'android-icon-foreground', side: 1024, clear: true },
  { from: 'android-monochrome', to: 'android-icon-monochrome', side: 1024, clear: true },
];

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
try {
  for (const { from, to, side, clear = false } of ICONS) {
    const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: side / 1024 });
    // Opened as a file of its own, so it can load the textures beside it.
    await page.goto(pathToFileURL(path.join(ASSETS, 'source', `${from}.svg`)).href);
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(ASSETS, `${to}.png`), omitBackground: clear });
    await page.close();
  }
  console.log(`Made ${ICONS.length} icons.`);
} finally {
  await browser.close();
}
