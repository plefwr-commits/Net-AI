import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { checkPagesBuild } from '../../scripts/ship/pages.ts';

const URL = 'https://abcdefghijklmnopqrst.supabase.co';

function build(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-'));
  for (const [name, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), body);
  }
  return dir;
}

const page = '<html><link rel="icon" href="/Net-AI/favicon.ico"/><script src="/Net-AI/_expo/static/js/web/entry-1.js" defer></script></html>';
const good = {
  'index.html': page,
  '404.html': page,
  '.nojekyll': '',
  'favicon.ico': 'x',
  'privacy/index.html': '<html>privacy</html>',
  'terms/index.html': '<html>terms</html>',
  'about/index.html': '<style>a { background: url(/Net-AI/about/files/gold.jpg) }</style><img src="/Net-AI/about/files/en-today.webp">',
  'about/es/index.html': '<html>about</html>',
  'about/files/gold.jpg': 'x',
  'about/files/en-today.webp': 'x',
  '_expo/static/js/web/entry-1.js': `const url = "${URL}";`,
};

describe('Ship: checking the web build', () => {
  it('passes a complete build', () => {
    expect(checkPagesBuild(build(good), '/Net-AI', URL)).toEqual([]);
  });

  it('finds a home page that is missing, or missing a picture', () => {
    const dir = build(good);
    fs.rmSync(path.join(dir, 'about/files/gold.jpg'));
    fs.rmSync(path.join(dir, 'about/es'), { recursive: true });
    expect(checkPagesBuild(dir, '/Net-AI', URL)).toEqual([
      '/Net-AI/about/files/gold.jpg is on about but not in the build',
      'about/es/index.html is missing, and people get the link to it',
    ]);
  });

  it('finds missing files, the wrong base path and a bundle without the server', () => {
    const dir = build({
      ...good,
      'index.html': page.replace('</html>', '<script src="/_expo/static/js/web/other.js"></script></html>'),
      '_expo/static/js/web/entry-1.js': 'const url = "";',
    });
    fs.rmSync(path.join(dir, 'favicon.ico'));
    fs.rmSync(path.join(dir, '404.html'));
    fs.rmSync(path.join(dir, 'terms'), { recursive: true });
    const problems = checkPagesBuild(dir, '/Net-AI', URL);
    expect(problems).toEqual([
      '404.html is missing, so links into the app would break',
      'terms/index.html is missing, and the stores link to it',
      '/Net-AI/favicon.ico is in index.html but not in the build',
      '/_expo/static/js/web/other.js is outside /Net-AI/, so GitHub Pages would not find it',
      'The bundle does not have the Supabase URL. Set EXPO_PUBLIC_SUPABASE_URL for the build.',
    ]);
  });

  it('stops early when there is no page at all', () => {
    expect(checkPagesBuild(build({ 'notes.txt': '' }), '/Net-AI', URL)).toEqual([expect.stringContaining('has no index.html')]);
  });
});
