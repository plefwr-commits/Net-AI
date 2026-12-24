// Stage 51, web: the browser prints the report from a hidden frame, so the page
// itself stays put. "Save as PDF" is in the print window.

import type { MakeResult, ReportMaker } from './makeTypes.ts';

const FRAME_KEEP_MS = 60_000;

export const reportMaker: ReportMaker = {
  kind: 'print',
  async make(html): Promise<MakeResult> {
    try {
      if (typeof document === 'undefined') return { ok: false, reason: 'error' };
      const frame = document.createElement('iframe');
      frame.setAttribute('aria-hidden', 'true');
      frame.style.position = 'fixed';
      frame.style.border = '0';
      frame.style.width = '0';
      frame.style.height = '0';
      frame.style.opacity = '0';
      const loaded = new Promise<void>((resolve) => {
        frame.onload = () => resolve();
      });
      frame.srcdoc = html;
      document.body.appendChild(frame);
      await loaded;
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
      setTimeout(() => frame.remove(), FRAME_KEEP_MS);
      return { ok: true, uri: null, pages: 0 };
    } catch {
      return { ok: false, reason: 'error' };
    }
  },
  async share() {
    return 'unavailable';
  },
  async print() {
    return false;
  },
  forget() {},
};
