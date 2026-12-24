// Stage 51: how the report becomes a file. Phones print the HTML to a PDF and
// share it; the web opens the browser's print window (Save as PDF lives there).

import { getLocales } from 'expo-localization';

import { printLayout } from '@/theme/tokens.ts';

export type MakeResult = { ok: true; uri: string | null; pages: number } | { ok: false; reason: 'update' | 'error' };
export type ShareOutcome = 'shared' | 'unavailable' | 'failed';

export interface ReportMaker {
  /** 'file': a PDF to share and print; 'print': the browser's print window opened. */
  kind: 'file' | 'print';
  make(html: string, page: PageSize, fileName: string): Promise<MakeResult>;
  share(uri: string, dialogTitle: string): Promise<ShareOutcome>;
  print(uri: string): Promise<boolean>;
  /** Deletes the PDFs made on this phone. */
  forget(): void;
}

export interface PageSize {
  width: number;
  height: number;
}

/** Where Letter paper is the norm; A4 everywhere else. */
const LETTER_REGIONS = new Set(['US', 'CA', 'MX', 'PH', 'CL', 'CO', 'PR']);

export function pageSize(region: string | null = getLocales()[0]?.regionCode ?? null): PageSize {
  return region !== null && LETTER_REGIONS.has(region) ? printLayout.letter : printLayout.a4;
}
