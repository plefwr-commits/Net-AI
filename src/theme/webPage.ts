// The browser's own bits of the web version: the page behind the app, the bar
// around it on a phone, and the ring on the field being typed in. Without this
// they're the browser's plain white and black. Does nothing on a phone app.

import { Platform } from 'react-native';

import { color, gradient, size } from './tokens.ts';

const STYLE_ID = 'net-ai-page';

/** Paints it for the look that's worn. Called again when the look changes. */
export function paintWebPage(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  let style = document.getElementById(STYLE_ID);
  if (!style) {
    style = document.createElement('style');
    style.id = STYLE_ID;
    document.head.append(style);
  }
  style.textContent = [
    `html, body { background-color: ${color.background}; }`,
    `input:focus-visible, textarea:focus-visible { outline: ${size.borderWidth}px solid ${color.accent}; outline-offset: 0; }`,
    `:focus-visible { outline-color: ${color.accent}; }`,
    `::selection { background-color: ${color.chosen}; }`,
  ].join('\n');
  let bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!bar) {
    bar = document.createElement('meta');
    bar.name = 'theme-color';
    document.head.append(bar);
  }
  // The top of the page picture, so a phone's browser bar runs into it.
  bar.content = gradient.pageEdge[0];
}
