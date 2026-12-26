// Checks a GitHub Pages build before it goes live: every file the page asks
// for is there under the repository path, the 404 fallback is in place, the
// privacy and terms pages are there (Stage 42), the home page has its pictures, and the bundle knows which
// Supabase project to call.

import fs from 'node:fs';
import path from 'node:path';

const ASSET = /\s(?:src|href)="([^"]+)"/g;

function jsFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return jsFiles(full);
    return entry.name.endsWith('.js') ? [full] : [];
  });
}

export function checkPagesBuild(dir: string, base: string, supabaseUrl: string): string[] {
  const problems: string[] = [];
  const index = path.join(dir, 'index.html');
  if (!fs.existsSync(index)) return [`${dir} has no index.html`];
  for (const file of ['404.html', '.nojekyll']) {
    if (!fs.existsSync(path.join(dir, file))) problems.push(`${file} is missing, so links into the app would break`);
  }
  for (const page of ['privacy', 'terms']) {
    if (!fs.existsSync(path.join(dir, page, 'index.html'))) problems.push(`${page}/index.html is missing, and the stores link to it`);
  }

  // The website's home page (scripts/site), and every picture and font on it.
  for (const page of ['about', 'about/es']) {
    const file = path.join(dir, page, 'index.html');
    if (!fs.existsSync(file)) {
      problems.push(`${page}/index.html is missing, and people get the link to it`);
      continue;
    }
    const files = new Set([...fs.readFileSync(file, 'utf8').matchAll(/[("](\/[^\s"()]*\.(?:webp|jpg|png|ttf))/g)].map((match) => match[1]));
    for (const url of files) {
      if (!url.startsWith(`${base}/`) || !fs.existsSync(path.join(dir, url.slice(base.length + 1)))) problems.push(`${url} is on ${page} but not in the build`);
    }
  }

  const html = fs.readFileSync(index, 'utf8');
  const assets = [...html.matchAll(ASSET)].map((match) => match[1]).filter((url) => url.startsWith('/'));
  let scripts = 0;
  for (const url of assets) {
    if (!url.startsWith(`${base}/`)) {
      problems.push(`${url} is outside ${base}/, so GitHub Pages would not find it`);
      continue;
    }
    const file = path.join(dir, decodeURIComponent(url.slice(base.length + 1).split(/[?#]/)[0]));
    if (!fs.existsSync(file)) problems.push(`${url} is in index.html but not in the build`);
    if (url.endsWith('.js')) scripts += 1;
  }
  if (scripts === 0) problems.push('index.html loads no scripts');

  const bundles = jsFiles(path.join(dir, '_expo'));
  if (supabaseUrl && !bundles.some((file) => fs.readFileSync(file, 'utf8').includes(supabaseUrl))) {
    problems.push('The bundle does not have the Supabase URL. Set EXPO_PUBLIC_SUPABASE_URL for the build.');
  }
  return problems;
}
