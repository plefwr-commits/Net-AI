// How big Home's rings (or orb) are drawn. The one main button sits right under
// them, and it has to be in view when the app opens, so the rings give up some
// room on a short screen (a small phone, or a phone's browser with its bars).

import { size } from '@/theme/tokens.ts';

/** The rings' share of the screen's height, up to their full size. */
const SHARE = 0.35;
const CAMERA_SHARE = 0.5;

/** Every camera window: big enough to frame a plate, with what's under it still in view. */
export function cameraHeight(windowHeight: number): number {
  return Math.round(Math.min(size.cameraHeight, Math.max(size.cameraMin, windowHeight * CAMERA_SHARE)));
}

export function heroDiameter(windowHeight: number): number {
  return Math.round(Math.min(size.rings, Math.max(size.ringsMin, windowHeight * SHARE)));
}
