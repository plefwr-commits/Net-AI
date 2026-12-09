// The public privacy policy and terms (Stage 42): plain HTML pages built from
// the same words as the in-app screens (src/copy/legalCopy.ts) and the same
// colors (src/theme/tokens.ts). They load fast, work without JavaScript and
// answer with a real 200, which is what the App Store and Google Play link to.

import { legalCopy, type LegalDoc } from '../../src/copy/legalCopy.ts';
import { gradient, palette } from '../../src/theme/tokens.ts';

export type LegalKind = 'privacy' | 'terms';

export interface PageOptions {
  /** The web link's base path, like /Net-AI. */
  base: string;
  /** Shown as a mailto link when set. */
  contactEmail?: string;
}

const LOOK: Record<LegalKind, readonly [string, string]> = { privacy: gradient.swap, terms: gradient.protein };
const PROMISE_COLORS: readonly (readonly [string, string])[] = [gradient.energy, gradient.protein, gradient.swap, gradient.moveSurprise];

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function styles(hero: readonly [string, string]): string {
  const p = palette;
  return `
:root { color-scheme: dark; }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: ${p.ink900}; color: ${p.snow}; font: 16px/1.55 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
body::before { content: ''; position: fixed; inset: 0 0 auto; height: 340px; background: radial-gradient(60% 100% at 50% 0%, ${hero[0]}33, transparent); pointer-events: none; }
.bar { position: fixed; top: 0; left: 0; height: 4px; width: 100%; transform-origin: 0 50%; transform: scaleX(0); background: linear-gradient(90deg, ${hero[0]}, ${hero[1]}); z-index: 2; }
@supports (animation-timeline: scroll()) { .bar { animation: read linear both; animation-timeline: scroll(root); } @keyframes read { to { transform: scaleX(1); } } }
main { position: relative; max-width: 680px; margin: 0 auto; padding: 28px 16px 56px; display: grid; gap: 28px; }
.hero { display: flex; gap: 18px; align-items: center; padding: 24px; border-radius: 28px; background: linear-gradient(135deg, ${hero[0]}, ${hero[1]}); color: ${p.ink950}; }
.disc { flex: none; width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; background: ${p.ink950}42; }
.disc svg { width: 30px; height: 30px; color: ${p.ink950}; }
.kicker, .label { margin: 0; font-size: 13px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
h1 { margin: 2px 0; font-size: clamp(26px, 6vw, 34px); line-height: 1.15; font-weight: 800; }
.updated { margin: 0; font-size: 13px; font-weight: 600; }
.intro { margin: 0; font-size: 18px; }
.label { color: ${p.snow}80; margin-bottom: 10px; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
.tile { padding: 16px; border-radius: 20px; background: ${p.ink800}; border: 1px solid ${p.mint}38; }
.tile h3 { margin: 10px 0 4px; font-size: 16px; font-weight: 800; }
.tile p { margin: 0; font-size: 14px; color: ${p.snow}b3; }
.dot { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; color: ${p.ink950}; }
.dot svg { width: 18px; height: 18px; }
details { border-radius: 20px; background: ${p.ink800}; border: 1px solid ${p.mint}38; margin-bottom: 10px; overflow: hidden; }
details[open] { border-color: ${p.mint}; }
summary { list-style: none; cursor: pointer; display: flex; align-items: center; gap: 12px; padding: 16px; min-height: 48px; }
summary::-webkit-details-marker { display: none; }
summary .t { flex: 1; }
summary strong { display: block; font-weight: 800; }
summary small { color: ${p.snow}80; font-weight: 600; font-size: 13px; }
summary .chev { width: 10px; height: 10px; border-right: 2px solid ${p.snow}80; border-bottom: 2px solid ${p.snow}80; transform: rotate(45deg); transition: transform .2s; }
details[open] summary .chev { transform: rotate(225deg); }
@media (prefers-reduced-motion: reduce) { summary .chev { transition: none; } .bar { display: none; } }
ul { margin: 0; padding: 0 16px 16px 40px; display: grid; gap: 8px; font-size: 15px; }
li::marker { color: ${p.mint}; }
.contact { padding: 16px; border-radius: 16px; border: 1px solid ${p.mint}38; font-weight: 600; font-size: 15px; }
a { color: ${p.mint}; font-weight: 700; }
.links { display: flex; flex-wrap: wrap; gap: 8px 24px; }
`;
}

export function renderLegalPage(kind: LegalKind, options: PageOptions): string {
  const doc: LegalDoc = legalCopy[kind];
  const hero = LOOK[kind];
  const other: { href: string; label: string } =
    kind === 'privacy' ? { href: `${options.base}/terms/`, label: legalCopy.seeTerms } : { href: `${options.base}/privacy/`, label: legalCopy.seePrivacy };
  const e = escapeHtml;

  const promises = doc.promises
    .map((promise, i) => {
      const [from, to] = PROMISE_COLORS[i % PROMISE_COLORS.length];
      return `<div class="tile"><div class="dot" style="background:linear-gradient(135deg,${from},${to})">${CHECK}</div><h3>${e(promise.title)}</h3><p>${e(promise.body)}</p></div>`;
    })
    .join('\n');

  const sections = doc.sections
    .map(
      (section) =>
        `<details open id="${section.key}"><summary><span class="t"><strong>${e(section.title)}</strong><small>${e(legalCopy.pointCount(section.points.length))}</small></span><span class="chev" aria-hidden="true"></span></summary><ul>${section.points
          .map((point) => `<li>${e(point)}</li>`)
          .join('')}</ul></details>`,
    )
    .join('\n');

  const contact = options.contactEmail
    ? `<p class="contact">${e(legalCopy.contact(options.contactEmail)).replace(e(options.contactEmail), `<a href="mailto:${e(options.contactEmail)}">${e(options.contactEmail)}</a>`)}</p>`
    : '';

  return `<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Net AI ${e(doc.kicker)}</title>
<meta name="description" content="${e(doc.intro)}">
<meta name="theme-color" content="${palette.ink900}">
<link rel="icon" href="${options.base}/favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>${styles(hero)}</style>
</head>
<body>
<div class="bar" aria-hidden="true"></div>
<main>
<header class="hero">
<div class="disc">${CHECK}</div>
<div><p class="kicker">${e(doc.kicker)}</p><h1>${e(doc.title)}</h1><p class="updated">${e(legalCopy.updated)}</p></div>
</header>
<p class="intro">${e(doc.intro)}</p>
<section><h2 class="label">${e(legalCopy.shortVersion)}</h2><div class="grid">
${promises}
</div></section>
<section><h2 class="label">${e(legalCopy.details)}</h2>
${sections}
</section>
${contact}
<nav class="links"><a href="${other.href}">${e(other.label)}</a><a href="${options.base}/">Open Net AI</a></nav>
</main>
</body>
</html>
`;
}
