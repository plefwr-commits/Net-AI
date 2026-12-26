// The website's home page: what Net AI does, in the app's own look (the blush
// marble, gold and flowers everyone meets first), with real screens and one way
// in. A plain HTML page like the privacy policy: no scripts, no trackers, and
// nothing is asked of any other site. The app itself stays at <base>/.
//
// The check-in people can try is the app's first screen: the same feelings,
// answers and dishes (screens/setup/welcomeFeelings.ts).

import { FACE_EYES, FACE_GRID, FACE_MOUTH } from '../../src/art/faceArt.ts';
import { LEFT_SPRAY, RIGHT_SPRAY, type Spray } from '../../src/art/flowers.ts';
import { FOOD_ART, FOOD_ART_GRID, type FoodArtName, type FoodShape } from '../../src/art/foodArt.ts';
import { foodArtFor } from '../../src/art/foodArtFor.ts';
import { feelGoodCopyEs } from '../../src/copy/es/feelGoodCopy.ts';
import { feelGoodCopy } from '../../src/copy/feelGoodCopy.ts';
import { WELCOME_FEELINGS } from '../../src/screens/setup/welcomeFeelings.ts';
import { lookTokens } from '../../src/theme/tokens.ts';
import { setContentLanguage } from '../../supabase/functions/_shared/core/contentLanguage.ts';
import type { FeelLevel } from '../../supabase/functions/_shared/core/feelGood.ts';
import { RECIPES } from '../../supabase/functions/_shared/core/recipes.ts';
import { escapeHtml as e } from '../legal/pages.ts';

import { SITE_SCREENS, SITE_WORDS, type SiteLanguage, type SiteScreen } from './words.ts';

export interface SiteOptions {
  /** The web link's base path, like /Net-AI. */
  base: string;
  /** Where the site lives, for the picture and address a shared link shows. */
  origin: string;
}

/** Where each language's page is, under the base path. */
export const SITE_PATHS: Record<SiteLanguage, string> = { en: 'about', es: 'about/es' };
/** The pages' own pictures and fonts sit here, next to both. */
const FILES = 'about/files';

/** Everything the pages show: where it is in the project, and its name on the site. */
export const SITE_FILES: readonly { from: string; to: string }[] = [
  ...(['en', 'es'] as const).flatMap((lang) => [
    ...SITE_SCREENS.map((screen) => ({ from: `scripts/site/pictures/${lang}-${screen}.webp`, to: `${FILES}/${lang}-${screen}.webp` })),
    { from: `store/pictures/${lang}/google-play/feature-graphic.jpg`, to: `${FILES}/${lang}-share.jpg` },
  ]),
  ...['blush', 'rose', 'gold'].map((stone) => ({ from: `assets/textures/${stone}.jpg`, to: `${FILES}/${stone}.jpg` })),
  { from: 'assets/icon.png', to: `${FILES}/icon.png` },
  ...['500Medium', '600SemiBold', '800ExtraBold'].map((name) => ({
    from: `node_modules/@expo-google-fonts/plus-jakarta-sans/${name}/PlusJakartaSans_${name}.ttf`,
    to: `${FILES}/${name}.ttf`,
  })),
];

const { palette: p, flower, foodArt, feelFace, radius } = lookTokens('blush');
/** The size of the pictures (pictures.mjs). */
const PICTURE = { width: 804, height: 1748 };

const lines = (text: string) => text.split('/').map(e).join('<br>');

function spray({ leaves, bloom, width, height }: Spray, name: string): string {
  const line = `stroke="${flower.line}" stroke-width="${flower.lineWidth}" stroke-linejoin="round"`;
  return `<svg class="spray ${name}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${leaves
    .map((l) => `<path d="${l.leaf}" fill="${flower.leaf}" ${line}/><path d="${l.veins}" fill="none" stroke="${flower.line}" stroke-width="${flower.veinWidth}" stroke-linecap="round"/>`)
    .join('')}${bloom.map((petal) => `<path d="${petal.d}" fill="${flower[petal.paint]}" ${line}/>`).join('')}</svg>`;
}

function shape([paint, d]: FoodShape): string {
  const round = 'stroke-linecap="round" stroke-linejoin="round"';
  if (paint === 'rope') {
    return `<path d="${d}" fill="none" stroke="${foodArt.line}" stroke-width="${foodArt.rope}" ${round}/><path d="${d}" fill="none" stroke="${foodArt.bright}" stroke-width="${foodArt.ropeInside}" ${round}/>`;
  }
  if (paint === 'line' || paint === 'lineSoft') {
    return `<path d="${d}" fill="none" stroke="${foodArt.line}" stroke-opacity="${paint === 'line' ? 1 : foodArt.soft}" stroke-width="${foodArt.lineWidth}" ${round}/>`;
  }
  const flat = paint.endsWith('Flat');
  const fill = foodArt[(flat ? paint.slice(0, -'Flat'.length) : paint) as 'marble' | 'cream' | 'bright' | 'amber' | 'dark'];
  return `<path d="${d}" fill="${fill}"${flat ? '' : ` stroke="${foodArt.line}" stroke-width="${foodArt.lineWidth}" ${round}`}/>`;
}
const food = (name: FoodArtName) => `<svg viewBox="0 0 ${FOOD_ART_GRID} ${FOOD_ART_GRID}" aria-hidden="true">${FOOD_ART[name].map(shape).join('')}</svg>`;

function face(level: FeelLevel): string {
  const line = `stroke="${feelFace.line}" stroke-width="${feelFace.lineWidth}" stroke-linecap="round" stroke-linejoin="round"`;
  const cheeks = level >= 4 ? [12.5, 35.5].map((x) => `<circle cx="${x}" cy="28" r="3" fill="${feelFace.cheek}" fill-opacity="${feelFace.cheekSoft}"/>`).join('') : '';
  return `<svg viewBox="0 0 ${FACE_GRID} ${FACE_GRID}" aria-hidden="true"><circle class="skin" cx="24" cy="24" r="21" ${line}/>${cheeks}<path d="${FACE_EYES[level]}" fill="none" ${line}/><path d="${FACE_MOUTH[level]}" fill="${level === 5 ? feelFace.cheek : 'none'}" ${line}/></svg>`;
}
/** The craving's circle is drawn like the faces beside it, with chocolate in it. */
const chocolate = () =>
  `<svg viewBox="0 0 ${FACE_GRID} ${FACE_GRID}" aria-hidden="true"><circle class="skin" cx="24" cy="24" r="21" stroke="${feelFace.line}" stroke-width="${feelFace.lineWidth}"/><g transform="translate(10.5 10.5) scale(.5625)">${FOOD_ART.chocolate.map(shape).join('')}</g></svg>`;

/** The check-in to try. Which feeling is picked is a set of radio buttons, so it works without a script and from a keyboard. */
function attempt(lang: SiteLanguage): string {
  const words = SITE_WORDS[lang];
  const answers = (lang === 'es' ? feelGoodCopyEs : feelGoodCopy).answers;
  // The recipes answer in the language they're set to.
  setContentLanguage(lang);
  const inputs = WELCOME_FEELINGS.map((f, i) => `<input type="radio" name="feeling" id="feel-${f.key}"${i === 0 ? ' checked' : ''}>`).join('');
  const faces = WELCOME_FEELINGS.map((f) => `<label for="feel-${f.key}">${f.face ? face(f.face) : chocolate()}<span>${e(words.feelings[f.key])}</span></label>`).join('');
  const said = WELCOME_FEELINGS.map((f) => {
    const answer = answers[f.need];
    const dishes = f.dishes.map((key) => {
      const dish = RECIPES.find((r) => r.key === key);
      if (!dish) throw new Error(`No dish called ${key}`);
      return `<li><span class="tile">${food(foodArtFor(dish.name))}</span>${e(dish.name)}</li>`;
    });
    return `<div class="answer ${f.key}"><h3>${e(answer.title)}</h3><p>${e(answer.line)}</p><ul>${dishes.join('')}</ul></div>`;
  }).join('\n');
  setContentLanguage('en');
  return `<fieldset class="check-in"><legend>${e(words.attempt.ask)}</legend>${inputs}<div class="faces">${faces}</div><div class="answers">
${said}
</div></fieldset>`;
}

const phone = (options: SiteOptions, lang: SiteLanguage, screen: SiteScreen, first = false) =>
  `<div class="phone"><img src="${options.base}/${FILES}/${lang}-${screen}.webp" width="${PICTURE.width}" height="${PICTURE.height}" alt="${e(SITE_WORDS[lang].pictures[screen])}"${first ? ' fetchpriority="high"' : ' loading="lazy"'}></div>`;

function styles(files: string): string {
  const font = (weight: number, name: string) => `@font-face { font-family: Jakarta; font-weight: ${weight}; font-display: swap; src: url(${files}/${name}.ttf); }`;
  const picked = WELCOME_FEELINGS.map((f) => `#feel-${f.key}:checked ~ .answers .${f.key}`).join(', ');
  const pickedFace = (part: string) => WELCOME_FEELINGS.map((f) => `#feel-${f.key}:checked ~ .faces [for=feel-${f.key}]${part}`).join(', ');
  const focused = WELCOME_FEELINGS.map((f) => `#feel-${f.key}:focus-visible ~ .faces [for=feel-${f.key}]`).join(', ');
  return `
${font(500, '500Medium')}
${font(600, '600SemiBold')}
${font(800, '800ExtraBold')}
:root { color-scheme: light; --side: clamp(20px, 5vw, 64px); --gap: clamp(72px, 10vw, 128px); }
* { box-sizing: border-box; margin: 0; }
html { -webkit-text-size-adjust: 100%; }
body { background: ${p.marble}; color: ${p.ink}; font: 500 17px/1.55 Jakarta, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; -webkit-font-smoothing: antialiased; }
a { color: ${p.goldDeep}; font-weight: 600; text-underline-offset: 3px; }
:focus-visible { outline: 3px solid ${p.goldDeep}; outline-offset: 3px; }
h1, h2 { font-weight: 800; letter-spacing: -.035em; line-height: 1.04; text-wrap: balance; }
h1 { font-size: clamp(40px, 5.4vw, 72px); }
h2 { font-size: clamp(32px, 4.2vw, 54px); }
h3 { font-size: 18px; font-weight: 600; letter-spacing: -.01em; line-height: 1.3; }
.wide { max-width: 1200px; margin: 0 auto; padding: 0 var(--side); }
.lead { font-size: clamp(18px, 1.6vw, 21px); line-height: 1.5; text-wrap: pretty; }

.top { position: relative; overflow: hidden; background: ${p.pageTop} url(${files}/rose.jpg) center / cover; }
.bar { display: flex; align-items: center; justify-content: space-between; padding-top: 20px; padding-bottom: 20px; }
.name { display: flex; align-items: center; gap: 12px; font-size: 20px; font-weight: 600; letter-spacing: -.02em; }
.name img { width: 40px; height: 40px; border-radius: 10px; }
.bar a, .end a { color: ${p.ink}; display: inline-flex; align-items: center; min-height: 44px; }
.hero { position: relative; display: grid; grid-template-columns: 1.25fr 1fr; gap: clamp(32px, 5vw, 80px); align-items: center; }
.hero .say { padding: 32px 0 72px; display: grid; gap: 24px; justify-items: start; }
.hero .lead { max-width: 30em; }
.note { font-size: 15px; max-width: 26em; }
.open { display: inline-flex; align-items: center; justify-content: center; min-height: 60px; padding: 0 40px; border-radius: ${radius.pill}px; border: 1px solid ${p.goldPressed}; background: ${p.goldBright} url(${files}/gold.jpg) center / cover; color: ${p.ink}; font-size: 19px; font-weight: 600; text-decoration: none; transition: filter .15s; }
.open:hover { filter: brightness(1.06); }
.open:active { filter: brightness(.94); }

.phone { width: 100%; max-width: 330px; margin: 0 auto; padding: 8px; border-radius: 50px; background: ${p.ink}; box-shadow: 0 0 0 1px ${p.goldDeep}, 0 0 0 3px ${p.gold}, 0 0 0 4px ${p.goldDeep}, 0 30px 50px -12px ${p.umber}66; }
.phone img { display: block; width: 100%; height: auto; border-radius: 42px; background: ${p.marble}; }
/* A phone that runs off the bottom of its panel. */
.peek { overflow: hidden; padding: 4px 24px 0; }
.peek .phone { margin-bottom: -46%; }
.hero .peek { position: relative; height: clamp(520px, 52vw, 640px); padding-top: 12px; }
.spray { position: absolute; overflow: visible; }
.bloom { right: calc(var(--side) - 24px); top: 64px; width: 210px; }

.try { display: grid; grid-template-columns: 1fr 1.15fr; gap: clamp(32px, 6vw, 96px); align-items: center; padding-top: var(--gap); }
.words { display: grid; gap: 16px; }
.words .lead { max-width: 26em; }
.check-in { min-width: 0; border: 1px solid ${p.edge}33; border-radius: ${radius.xl}px; background: ${p.white}; padding: 0 clamp(16px, 3vw, 36px) clamp(24px, 3vw, 36px); position: relative; }
.check-in legend { float: left; width: 100%; padding: 28px 0 20px; text-align: center; font-size: 20px; font-weight: 600; letter-spacing: -.01em; }
.check-in input { position: absolute; opacity: 0; pointer-events: none; }
.faces { clear: both; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); padding-bottom: 24px; border-bottom: 1px solid ${p.edge}33; }
.faces label { display: grid; justify-items: center; gap: 8px; padding: 6px 0; border-radius: ${radius.md}px; font-size: 15px; font-weight: 600; color: ${p.ink}b8; cursor: pointer; }
.faces svg { width: 56px; height: 56px; transition: transform .2s; }
.faces .skin { fill: ${feelFace.fill}; transition: fill .2s; }
.faces label:hover svg { transform: translateY(-2px); }
${pickedFace('')} { color: ${p.ink}; }
${pickedFace(' .skin')} { fill: ${feelFace.picked}; }
${focused} { outline: 3px solid ${p.goldDeep}; }
/* Every answer keeps its room, so the card holds still from one tap to the next. */
.answers { display: grid; grid-template-columns: minmax(0, 1fr); padding-top: 24px; }
.answer { grid-area: 1 / 1; visibility: hidden; text-align: center; }
${picked} { visibility: visible; }
.answer h3 { font-size: 20px; }
.answer p { max-width: 30em; margin: 4px auto 0; color: ${p.ink}b8; font-size: 16px; text-wrap: balance; }
.answer ul { list-style: none; padding: 24px 0 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.answer li { font-size: 15px; font-weight: 600; line-height: 1.35; text-wrap: balance; }
.tile { display: grid; place-items: center; width: 88px; height: 88px; margin: 0 auto 12px; border-radius: ${radius.lg}px; background: ${p.tile}; border: 1px solid ${p.edge}33; }
.answer li:nth-child(2) .tile { background: ${p.tileButter}; }
.answer li:nth-child(3) .tile { background: ${p.tileSand}; }
.tile svg { width: 58px; height: 58px; }

.panels { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; padding-top: var(--gap); }
.panel { position: relative; overflow: hidden; border-radius: 40px; background: ${p.ivory} url(${files}/blush.jpg) center / cover; border: 1px solid ${p.edge}33; }
.panel.across { grid-column: 1 / -1; display: grid; grid-template-columns: 1.1fr 1fr; align-items: center; }
.panel.rose { background-image: url(${files}/rose.jpg); }
.panel .words { padding: clamp(28px, 4vw, 56px); }
.panel .peek { height: 540px; }
.panels > :not(.across) { display: flex; flex-direction: column; justify-content: space-between; }
.panel.across .peek { padding-top: 48px; height: 600px; }
.panel.flip .words { order: 2; }

.more { display: grid; grid-template-columns: 1fr 2fr; gap: clamp(32px, 5vw, 80px); padding-top: var(--gap); }
.more ul { list-style: none; padding: 0; display: grid; grid-template-columns: 1fr 1fr; column-gap: 40px; }
.more li { padding: 20px 0; border-top: 1px solid ${p.edge}59; }
.more li p { color: ${p.ink}c2; margin-top: 4px; text-wrap: pretty; }
.private { padding-top: var(--gap); padding-bottom: var(--gap); display: grid; gap: 16px; justify-items: center; text-align: center; }
.private .lead { max-width: 34em; }
.private .lead, .close .lead { text-wrap: balance; }

.close { position: relative; overflow: hidden; background: ${p.pageTop} url(${files}/rose.jpg) center / cover; }
.close .wide { display: grid; gap: 20px; justify-items: center; text-align: center; padding-top: clamp(72px, 9vw, 120px); padding-bottom: clamp(72px, 9vw, 120px); }
.close .open { margin-top: 12px; }
.close .left { left: 0; bottom: -10px; width: clamp(110px, 20vw, 260px); }
.close .right { right: 0; top: -10px; width: clamp(110px, 20vw, 260px); }
.end { padding-top: 32px; padding-bottom: 48px; display: grid; gap: 8px; font-size: 14px; }
.end p { max-width: 60em; color: ${p.ink}c2; }
.end nav { display: flex; flex-wrap: wrap; gap: 0 28px; }

@media (max-width: 860px) {
  .hero, .try, .panels, .panel.across, .more { grid-template-columns: minmax(0, 1fr); }
  .hero { gap: 0; }
  .hero .say { padding: 24px 0 40px; gap: 20px; }
  .open { justify-self: stretch; max-width: 420px; }
  .close .open { justify-self: center; }
  .hero .peek { height: 480px; }
  .bloom { right: 0; top: auto; bottom: 250px; width: 130px; }
  .panels { gap: 16px; }
  .panel { border-radius: 32px; }
  .panel .words { padding: 32px 24px 24px; }
  .panel.flip .words { order: 0; }
  .panel .peek, .panel.across .peek { padding-top: 4px; height: 480px; }
  .try .words { justify-items: center; text-align: center; }
  .try .lead { text-wrap: balance; }
  .more ul { grid-template-columns: 1fr; }
  .close .left, .close .right { width: 96px; }
  .close .wide { padding-top: 150px; padding-bottom: 150px; }
}
@media (max-width: 370px) { .hero .peek, .panel .peek, .panel.across .peek { height: 400px; } .faces label { font-size: 13px; } .tile { width: 72px; height: 72px; } .tile svg { width: 48px; height: 48px; } .faces svg { width: 48px; height: 48px; } }
@media (prefers-reduced-motion: no-preference) {
  ${picked} { animation: rise .35s ease-out; }
  @keyframes rise { from { opacity: 0; transform: translateY(8px); } }
}
@media (prefers-reduced-motion: reduce) { .faces svg, .faces .skin, .open { transition: none; } .faces label:hover svg { transform: none; } }
`;
}

export function renderSite(lang: SiteLanguage, options: SiteOptions): string {
  const words = SITE_WORDS[lang];
  const { base, origin } = options;
  const files = `${base}/${FILES}`;
  const here = (l: SiteLanguage) => `${base}/${SITE_PATHS[l]}/`;
  const otherLang: SiteLanguage = lang === 'en' ? 'es' : 'en';
  const open = `<a class="open" href="${base}/">${e(words.open)}</a>`;
  const panel = (screen: keyof typeof words.parts, kind = '') =>
    `<section class="panel${kind}"><div class="words"><h2>${e(words.parts[screen].title)}</h2><p class="lead">${e(words.parts[screen].line)}</p></div><div class="peek">${phone(options, lang, screen)}</div></section>`;

  return `<!doctype html>
<html lang="${words.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(words.pageTitle)}</title>
<meta name="description" content="${e(words.pageLine)}">
<meta name="theme-color" content="${p.pageTop}">
<link rel="icon" href="${base}/favicon.ico">
<link rel="canonical" href="${origin}${here(lang)}">
<link rel="alternate" hreflang="en" href="${origin}${here('en')}">
<link rel="alternate" hreflang="es" href="${origin}${here('es')}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Net AI">
<meta property="og:title" content="${e(words.pageTitle)}">
<meta property="og:description" content="${e(words.pageLine)}">
<meta property="og:url" content="${origin}${here(lang)}">
<meta property="og:image" content="${origin}${files}/${lang}-share.jpg">
<meta property="og:image:width" content="1024">
<meta property="og:image:height" content="500">
<meta name="twitter:card" content="summary_large_image">
<style>${styles(files)}</style>
</head>
<body>
<header class="top">
<div class="wide bar"><span class="name"><img src="${files}/icon.png" width="40" height="40" alt="">Net AI</span><a href="${here(otherLang)}" lang="${otherLang}" hreflang="${otherLang}">${e(words.other)}</a></div>
<div class="wide hero">
<div class="say"><h1>${lines(words.hero.title)}</h1><p class="lead">${e(words.hero.line)}</p>${open}<p class="note">${e(words.hero.note)}</p></div>
${spray(RIGHT_SPRAY, 'bloom')}<div class="peek">${phone(options, lang, 'today', true)}</div>
</div>
</header>
<main>
<section class="wide try"><div class="words"><h2>${e(words.attempt.title)}</h2><p class="lead">${e(words.attempt.line)}</p></div>
${attempt(lang)}
</section>
<div class="wide panels">
${panel('cycle', ' across rose')}
${panel('coach')}
${panel('kind')}
${panel('dinner', ' across flip rose')}
</div>
<section class="wide more"><h2>${e(words.moreTitle)}</h2><ul>
${words.more.map((m) => `<li><h3>${e(m.title)}</h3><p>${e(m.line)}</p></li>`).join('\n')}
</ul></section>
<section class="wide private"><h2>${e(words.privacy.title)}</h2><p class="lead">${e(words.privacy.line)}</p></section>
<section class="close">${spray(LEFT_SPRAY, 'left')}${spray(RIGHT_SPRAY, 'right')}<div class="wide"><h2>${e(words.close.title)}</h2><p class="lead">${e(words.close.line)}</p>${open}</div></section>
</main>
<footer class="wide end"><nav><a href="${base}/privacy/">${e(words.privacyLink)}</a><a href="${base}/terms/">${e(words.termsLink)}</a></nav><p>${e(words.fine)}</p></footer>
</body>
</html>
`;
}
