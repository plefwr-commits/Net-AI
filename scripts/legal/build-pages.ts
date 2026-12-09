// Writes the public privacy policy and terms into a web build:
// <dir>/privacy/index.html and <dir>/terms/index.html.
//
//   npx tsx scripts/legal/build-pages.ts dist-pages
//
// Part of `npm run web:pages`. EXPO_PUBLIC_CONTACT_EMAIL adds the contact line.

import fs from 'node:fs';
import path from 'node:path';

import { type LegalKind, renderLegalPage } from './pages.ts';

const dir = process.argv[2] ?? 'dist-pages';
const base = process.env.EXPO_WEB_BASE_URL ?? '/Net-AI';
const contactEmail = process.env.EXPO_PUBLIC_CONTACT_EMAIL ?? '';

for (const kind of ['privacy', 'terms'] as const satisfies readonly LegalKind[]) {
  const out = path.join(dir, kind, 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, renderLegalPage(kind, { base, contactEmail }));
  console.log(`Wrote ${out}`);
}
