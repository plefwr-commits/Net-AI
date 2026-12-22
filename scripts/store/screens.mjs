// Takes the real app screens that go into the store pictures, each at the
// moment its caption talks about. Every word and number on them is the app's
// own; only Sam's meals are made up (sam.mjs).

import fs from 'node:fs';
import path from 'node:path';

import { openPhone, settle } from './phone.mjs';

const id = (name) => `[data-testid="${name}"]`;

const TACOS = {
  en: { food_name: 'Chicken tacos', portion: '3 tacos' },
  es: { food_name: 'Tacos de pollo', portion: '3 tacos' },
};
const BUBBLE = ':has(> [data-testid^="coach-msg-"])';
/** What Sam asks the coach. The answers are the app's own. */
const ASKED = { en: ['How am I doing today?', "I'm craving ice cream"], es: ['¿Cómo voy hoy?', 'Se me antoja un helado'] };

/** Moves the page so `target` sits `gap` points under the status bar. */
async function scrollTo(page, target, gap = 18) {
  await page.evaluate(([selector, space]) => {
    const node = document.querySelector(selector);
    let scroller = node?.parentElement;
    while (scroller && !(scroller.scrollHeight > scroller.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement;
    if (scroller) scroller.scrollTop += node.getBoundingClientRect().top - scroller.getBoundingClientRect().top - space;
  }, [id(target), gap]);
  await page.waitForTimeout(700);
}

/** One screen: where to go, what to do there, and any pieces to take on their own. */
const SCREENS = {
  scan: {
    route: '/log',
    answers: (lang) => ({
      'scan-photo': { status: 'ok', confident: true, guesses: [{ ...TACOS[lang], calories: 480, protein_g: 38, fiber_g: 8, plants: ['corn', 'onion', 'cilantro', 'lime'] }] },
    }),
    async act(page) {
      await page.waitForFunction((s) => document.querySelector(s)?.getAttribute('aria-disabled') !== 'true', id('snap'));
      await page.waitForTimeout(900);
      await page.click(id('snap'));
      await page.waitForSelector(id('confirm-meal'), { timeout: 25_000 });
      await settle(page, 1800);
    },
    // The card around the numbers.
    pieces: { 'confirm-totals': [`:has(> ${id('confirm-totals')})`] },
  },
  home: { route: '/home' },
  coach: {
    route: '/coach',
    async act(page, lang) {
      for (const [i, question] of ASKED[lang].entries()) {
        await page.fill(id('coach-input'), question);
        await page.click(id('coach-send'));
        // The question, then its answer, typed out word by word.
        await page.waitForFunction(([bubbles, n]) => document.querySelectorAll(bubbles).length >= n, [BUBBLE, 2 * (i + 1) + 1], { timeout: 15_000 });
        await settle(page, 2600);
      }
      await page.waitForSelector(id('coach-action-flip'), { timeout: 15_000 });
      await settle(page, 1200);
    },
    // The bubbles around the question and the answer: the last two in the chat.
    pieces: { asked: [BUBBLE, -2], answer: [BUBBLE, -1] },
  },
  shield: {
    route: '/glp1',
    moment: 'evening',
    storage: { 'net-ai/glp1/v1': { on: true, form: 'weekly', shotDay: 1, tummy: [], shieldDays: [] } },
    act: (page) => scrollTo(page, 'glp1-today'),
  },
  season: { route: '/season' },
  quests: { route: '/home', act: (page) => scrollTo(page, 'quests'), pieces: { quests: [id('quests')] } },
  progress: { route: '/progress', pieces: { 'progress-streak': [id('progress-streak')] } },
  garden: { route: '/garden', pieces: { 'garden-bed': [id('garden-bed')] } },
};
export const SCREEN_NAMES = Object.keys(SCREENS);

/** Takes one piece of the page alone, with nothing behind it, and says where it was. */
async function takePiece(page, [selector, at = -1], file) {
  const piece = page.locator(selector).nth(at);
  const { x, y, width } = await piece.boundingBox();
  await piece.evaluate((node) => {
    const sheet = document.createElement('style');
    sheet.id = 'piece';
    sheet.textContent = '*{visibility:hidden} html,body,.behind{background:transparent!important} .piece,.piece *{visibility:visible}';
    document.head.append(sheet);
    node.classList.add('piece');
    for (let up = node.parentElement; up; up = up.parentElement) up.classList.add('behind');
  });
  await piece.screenshot({ path: file, omitBackground: true });
  await piece.evaluate((node) => {
    document.getElementById('piece').remove();
    node.classList.remove('piece');
    document.querySelectorAll('.behind').forEach((up) => up.classList.remove('behind'));
  });
  return { x, y, width };
}

/** Saves <out>/<lang>-<screen>.png, and <lang>-<screen>-<piece>.png for each piece. */
export async function takeScreen(browser, origin, out, lang, name) {
  const { route, moment = 'lunch', storage, answers, act, pieces = {} } = SCREENS[name];
  const { page, close } = await openPhone(browser, origin, { lang, moment, storage, answers: answers?.(lang) });
  try {
    await page.goto(origin + route);
    await settle(page, 3200);
    await act?.(page, lang);
    const file = (piece) => path.join(out, `${[lang, name, piece].filter(Boolean).join('-')}.png`);
    fs.mkdirSync(out, { recursive: true });
    await page.screenshot({ path: file() });
    const places = {};
    for (const [piece, selector] of Object.entries(pieces)) places[piece] = await takePiece(page, selector, file(piece));
    fs.writeFileSync(path.join(out, `${lang}-${name}.json`), JSON.stringify(places));
  } catch (error) {
    await page.screenshot({ path: path.join(out, `${lang}-${name}-failed.png`) });
    throw new Error(`The ${name} screen (${lang}) didn't get there: ${error.message.split('\n')[0]}`);
  } finally {
    await close();
  }
}
