// Opens the web build as a phone for the store pictures, answering every request
// itself. Nothing may leave this computer: a build that knows a real server is
// refused, and any request to one is blocked.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

import { MOMENTS, phoneStorage, snapshot, USER_ID, ZONE } from './sam.mjs';

export const FAKE_SERVER = 'https://fake-project.supabase.co';
/** A tall phone, in points, with room for the status bar and the home bar. */
export const PHONE = { width: 402, height: 874, top: 54, bottom: 26, scale: 3 };

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.ttf': 'font/ttf' };

function everyFile(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? everyFile(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

export function refuseRealServers(webDir) {
  const hosts = new Set(everyFile(webDir).filter((f) => /\.(js|html|json)$/.test(f)).flatMap((f) => fs.readFileSync(f, 'utf8').match(/https:\/\/[a-z0-9-]+\.supabase\.co/g) ?? []));
  if (hosts.size !== 1 || !hosts.has(FAKE_SERVER)) throw new Error(`This build talks to ${[...hosts].join(', ') || 'no server at all'}. Build it with npm run store:pictures, which uses a pretend one.`);
}

export async function serve(webDir) {
  refuseRealServers(webDir);
  const server = http.createServer((req, res) => {
    let file = path.join(webDir, decodeURIComponent(req.url.split('?')[0]));
    if (!file.startsWith(webDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(webDir, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

/** A page signed in as Sam. `answers` maps an Edge Function's name to its reply. */
export async function openPhone(browser, origin, { lang, moment = 'lunch', storage = {}, answers = {} }) {
  const context = await browser.newContext({
    viewport: { width: PHONE.width, height: PHONE.height }, deviceScaleFactor: PHONE.scale, isMobile: true, hasTouch: true,
    timezoneId: ZONE, locale: lang === 'es' ? 'es-MX' : 'en-US', permissions: ['camera'],
  });
  await context.addInitScript(([now, entries]) => {
    // The clock starts at the same moment for every picture and then runs on.
    const Real = Date;
    const shift = now - Real.now();
    globalThis.Date = class extends Real {
      constructor(...args) {
        if (args.length === 0) super(Real.now() + shift);
        else super(...args);
      }
      static now() {
        return Real.now() + shift;
      }
    };
    if (localStorage.getItem('store-pictures')) return;
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
    localStorage.setItem('store-pictures', '1');
  }, [MOMENTS[moment], phoneStorage(lang, moment, storage)]);
  await context.route('**/*', (route) => {
    const url = route.request().url();
    const send = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(body) });
    if (url.startsWith(origin) || url.startsWith('blob:') || url.startsWith('data:')) return route.continue();
    if (!url.startsWith(FAKE_SERVER)) return route.abort();
    if (route.request().method() === 'OPTIONS') return send({});
    if (url.includes('/rpc/home_snapshot')) return send(snapshot(lang, moment));
    if (url.includes('/auth/v1/user')) return send({ id: USER_ID });
    const fn = /\/functions\/v1\/([a-z-]+)/.exec(url)?.[1];
    if (fn) return answers[fn] ? send(answers[fn]) : send({ status: 'fallback' });
    if (url.includes('/rest/v1/rpc/')) return send(null);
    return url.includes('/rest/v1/') && route.request().method() === 'GET' ? send([]) : send({}, 201);
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: PHONE.top, topMax: PHONE.top, bottom: PHONE.bottom, bottomMax: PHONE.bottom, left: 0, leftMax: 0, right: 0, rightMax: 0 } });
  page.on('pageerror', (e) => console.error('page error:', String(e).slice(0, 200)));
  return { page, close: () => context.close() };
}

/** Lets fonts, rings and counters settle, and taps away anything celebrating. */
export async function settle(page, ms = 2600) {
  await page.waitForTimeout(ms);
  for (let i = 0; i < 6; i += 1) {
    const moment = await page.$('[data-testid="moment"]');
    if (!moment) break;
    await moment.click().catch(() => {});
    await page.waitForTimeout(700);
  }
}
