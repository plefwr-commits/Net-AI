// Better help 4: the same page as a printed sheet. It shares the food report's
// paper (its colors, its band, its margins) with bigger type, since it's read
// across a desk. Everything she typed is escaped.

import { escapeHtml, printCss } from '@/report/reportHtml.ts';
import { color, printLayout as L } from '@/theme/tokens.ts';

import type { PageSection, VisitPage } from './visitPage.ts';

const px = (n: number) => `${n}px`;

const css = () => `
body { font-size: ${px(L.visitText)}; }
h2 { margin-bottom: ${px(L.gapTiny)}; }
.line { color: ${color.printInkSoft}; font-size: ${px(L.text)}; }
.main { font-size: ${px(L.heading)}; font-weight: 700; }
.own { white-space: pre-wrap; overflow-wrap: anywhere; }
ol { margin: 0; padding: 0 0 0 ${px(L.gap + L.gapTiny)}; }
.row { display: flex; justify-content: space-between; gap: ${px(L.gap)}; padding: ${px(L.gapTiny)} 0; border-bottom: ${px(L.hairline)} solid ${color.printLine}; break-inside: avoid; page-break-inside: avoid; }
.row:last-child { border-bottom: 0; }
.row .notes { color: ${color.printInkSoft}; font-size: ${px(L.text)}; }
.row .value { text-align: end; font-weight: 700; }
.foot { font-size: ${px(L.textSmall)}; }
`;

function sectionHtml(s: PageSection): string {
  const line = s.line ? `<p class="line">${escapeHtml(s.line)}</p>` : '';
  const text = s.text ? `<div class="own${s.key === 'main' ? ' main' : ''}">${escapeHtml(s.text)}</div>` : '';
  const list = s.list.length > 0 ? `<ol>${s.list.map((q) => `<li class="own">${escapeHtml(q)}</li>`).join('')}</ol>` : '';
  const rows = s.rows
    .map(
      (r) =>
        `<div class="row"><div><div>${escapeHtml(r.label)}</div>${r.notes.map((n) => `<div class="notes">${escapeHtml(n)}</div>`).join('')}</div>${r.value ? `<div class="value">${escapeHtml(r.value)}</div>` : ''}</div>`,
    )
    .join('');
  return `<section class="flow"><h2>${escapeHtml(s.title)}</h2>${line}${text}${list}${rows}</section>`;
}

export function visitHtml(page: VisitPage, size: { width: number; height: number }): string {
  return `<!DOCTYPE html>
<html lang="${page.language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(page.title)}</title><style>${printCss(size)}${css()}</style></head>
<body>
<div class="band"></div>
<div class="head"><div><h1>${escapeHtml(page.title)}</h1>${page.name ? `<div class="for">${escapeHtml(page.name)}</div>` : ''}</div><div class="meta">${escapeHtml(page.made)}</div></div>
${page.sections.map(sectionHtml).join('\n')}
<div class="foot">${escapeHtml(page.foot)}</div>
</body></html>`;
}
