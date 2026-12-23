// The app has two looks, blush and white marble (src/theme/tokens.ts), and can
// change between them while it runs. That only works if nothing holds on to a
// color from when its file loaded: styles go in sheet(), maps and lists of
// colors in colorMap() and perLook(). This reads every file and checks.

import fs from 'node:fs';
import path from 'node:path';

import ts from 'typescript';

import { LOOKS, lookTokens } from '@/theme/tokens.ts';

const SRC = path.join(process.cwd(), 'src');
/** What changes with the look (tokens.ts). Sizes, spacing and fonts don't. */
const CHANGES = new Set(['color', 'gradient', 'palette', 'radius', 'themes', 'celebration', 'feelFace', 'flower', 'foodArt', 'medal', 'tokens', 'readable', 'readableBig', 'tileFor', 'wornLook']);

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return files(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

/** Lines where a token that changes is read as the file loads: outside every function. */
function readAtLoad(file: string, text: string): string[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const names = new Set<string>();
  for (const node of source.statements) {
    if (!ts.isImportDeclaration(node) || !/(^|\/)tokens(\.ts)?$/.test((node.moduleSpecifier as ts.StringLiteral).text)) continue;
    const named = node.importClause?.namedBindings;
    if (named && ts.isNamedImports(named)) for (const e of named.elements) if (CHANGES.has((e.propertyName ?? e.name).text)) names.add(e.name.text);
  }
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isFunctionLike(node) || ts.isTypeNode(node) || ts.isImportDeclaration(node)) return;
    // `color` in `{ color: ... }` is only a style's own name.
    const isName = (ts.isPropertyAssignment(node.parent) || ts.isPropertyAccessExpression(node.parent)) && node.parent.name === node;
    if (ts.isIdentifier(node) && !isName && names.has(node.text)) found.push(`${path.relative(SRC, file)}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}`);
    node.forEachChild(visit);
  };
  source.statements.forEach(visit);
  return found;
}

const THEME = path.join(SRC, 'theme');

describe('the two looks', () => {
  const sources = files(SRC).filter((f) => f !== path.join(THEME, 'tokens.ts'));

  it('catches a color that is read as a file loads', () => {
    const at = path.join(SRC, 'x.tsx');
    const using = (body: string) => readAtLoad(at, `import { color, size } from '@/theme/tokens.ts';\n${body}`);
    expect(using('const TINT = { a: color.accent };')).toEqual(['x.tsx:2']);
    expect(using('const styles = StyleSheet.create({ a: { color: color.text } });')).toEqual(['x.tsx:2']);
    expect(using('const styles = sheet(() => ({ a: { color: color.text } }));')).toEqual([]);
    expect(using('const SIDE = size.icon;')).toEqual([]);
  });

  it('never keeps a color from when a file loaded', () => {
    expect(sources.flatMap((f) => readAtLoad(f, fs.readFileSync(f, 'utf8')))).toEqual([]);
  });

  it('makes every style sheet with sheet(), so it follows the look', () => {
    const own = sources.filter((f) => f !== path.join(THEME, 'sheet.ts') && /StyleSheet\.create\(/.test(fs.readFileSync(f, 'utf8')));
    expect(own.map((f) => path.relative(SRC, f))).toEqual([]);
  });

  it('gives both looks the same parts', () => {
    const parts = (look: (typeof LOOKS)[number]) => Object.entries(lookTokens(look)).map(([name, value]) => [name, Object.keys(value).sort()]);
    expect(parts('blush')).toEqual(parts('marble'));
  });

  it('keeps the same gold in both: the button, the rings and the words', () => {
    const [blush, marble] = [lookTokens('blush').color, lookTokens('marble').color];
    for (const name of ['primary', 'onPrimary', 'accent', 'protein', 'gold', 'text'] as const) expect({ name, value: blush[name] }).toEqual({ name, value: marble[name] });
  });
});
