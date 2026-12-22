// The browser's own bits of the web version: the page behind the app, the bar
// around it on a phone, and the ring on the field being typed in. Without this
// they're the browser's plain white and black. Does nothing on a phone app.

import { Platform } from 'react-native';

import { color, size } from './tokens.ts';

const STYLE_ID = 'net-ai-page';

export function paintWebPage(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = [
    `html, body { background-color: ${color.background}; }`,
    `input:focus-visible, textarea:focus-visible { outline: ${size.borderWidth * 2}px solid ${color.accent}; outline-offset: 0; }`,
    `:focus-visible { outline-color: ${color.accent}; }`,
    `::selection { background-color: ${color.chosen}; }`,
  ].join('\n');
  document.head.append(style);
  const bar = document.createElement('meta');
  bar.name = 'theme-color';
  bar.content = color.background;
  document.head.append(bar);
}
