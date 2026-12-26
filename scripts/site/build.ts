// Writes the website's home page, in English and Spanish, into a web build with
// its pictures and fonts:
//
//   npx tsx scripts/site/build.ts dist-pages
//
// Part of `npm run web:pages`. The app stays at the base path; the page is at
// <base>/about/ and <base>/about/es/.

import fs from 'node:fs';
import path from 'node:path';

import { renderSite, SITE_FILES, SITE_PATHS } from './page.ts';
import { SITE_LANGUAGES } from './words.ts';

const dir = process.argv[2] ?? 'dist-pages';
const base = process.env.EXPO_WEB_BASE_URL ?? '/Net-AI';
const origin = process.env.SITE_ORIGIN || 'https://plefwr-commits.github.io';

for (const lang of SITE_LANGUAGES) {
  const out = path.join(dir, SITE_PATHS[lang], 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, renderSite(lang, { base, origin }));
  console.log(`Wrote ${out}`);
}
for (const { from, to } of SITE_FILES) {
  const out = path.join(dir, to);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.copyFileSync(from, out);
}
