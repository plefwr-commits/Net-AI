// Components use tokens only: no raw colors or numeric style values outside
// src/theme/tokens.ts. Runs over every .tsx/.ts file under src/.

import fs from 'node:fs';
import path from 'node:path';

const SRC = path.join(process.cwd(), 'src');
const ALLOWED = new Set([path.join(SRC, 'theme', 'tokens.ts')]);

function files(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return files(full);
    return /\.(tsx?|jsx?)$/.test(entry.name) ? [full] : [];
  });
}

const RAW_COLOR = /(['"`])#[0-9a-fA-F]{3,8}\1|\brgba?\(|\bhsla?\(|(['"`])(white|black|red|gray|grey|purple)\2/;
const STYLE_KEYS =
  'fontSize|lineHeight|letterSpacing|padding\\w*|margin\\w*|gap|rowGap|columnGap|width|height|minWidth|minHeight|maxWidth|maxHeight|borderRadius|border\\w*Width|top|bottom|left|right|opacity|elevation|shadowRadius|shadowOpacity';
const RAW_NUMBER = new RegExp(`\\b(${STYLE_KEYS})\\s*:\\s*-?(?!0\\b)\\d`);

describe('components use only tokens', () => {
  const sources = files(SRC).filter((f) => !ALLOWED.has(f));

  it('scans the app source', () => {
    expect(sources.some((f) => f.endsWith(path.join('copy', 'en-US.ts')))).toBe(true);
  });

  it('has no raw colors outside the tokens file', () => {
    const offenders = sources.filter((f) => RAW_COLOR.test(fs.readFileSync(f, 'utf8')));
    expect(offenders.map((f) => path.relative(process.cwd(), f))).toEqual([]);
  });

  it('has no raw numeric style values outside the tokens file', () => {
    const offenders = sources.flatMap((f) =>
      fs
        .readFileSync(f, 'utf8')
        .split('\n')
        .map((line, i) => ({ line, i }))
        .filter(({ line }) => RAW_NUMBER.test(line))
        .map(({ i }) => `${path.relative(process.cwd(), f)}:${i + 1}`),
    );
    expect(offenders).toEqual([]);
  });
});
