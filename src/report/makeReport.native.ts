// Stage 51, phones: print the report's HTML to a PDF (expo-print), give it a
// name people can read ("Net AI report Dec 10.pdf"), then the share sheet. An
// app build without the print module says it needs an update instead of
// crashing.

import { requireOptionalNativeModule } from 'expo';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { printLayout } from '@/theme/tokens.ts';

import type { MakeResult, ReportMaker, ShareOutcome } from './makeTypes.ts';

interface PrintModuleLike {
  printToFileAsync(options: {
    html: string;
    width: number;
    height: number;
    margins?: { top: number; bottom: number; left: number; right: number };
  }): Promise<{ uri: string; numberOfPages: number }>;
  print(options: { uri: string }): Promise<void>;
}

const printer = requireOptionalNativeModule<PrintModuleLike>('ExpoPrint');

/** The PDFs made here, in one place so they can all be deleted. */
const folder = () => new Directory(Paths.cache, 'pages');

/** The PDF under a readable name; the printed file as it is if that fails. */
async function named(uri: string, fileName: string): Promise<string> {
  try {
    folder().create({ intermediates: true, idempotent: true });
    const target = new File(folder(), `${fileName}.pdf`);
    if (target.exists) target.delete();
    await new File(uri).move(target);
    return target.uri;
  } catch {
    return uri;
  }
}

export const reportMaker: ReportMaker = {
  kind: 'file',
  async make(html, page, fileName): Promise<MakeResult> {
    if (!printer) return { ok: false, reason: 'update' };
    try {
      const m = printLayout.margin;
      // iOS takes the margins here; Android reads them from the page's @page rule.
      const result = await printer.printToFileAsync({
        html,
        width: page.width,
        height: page.height,
        ...(Platform.OS === 'ios' ? { margins: { top: m, bottom: m, left: m, right: m } } : {}),
      });
      return { ok: true, uri: await named(result.uri, fileName), pages: result.numberOfPages };
    } catch {
      return { ok: false, reason: 'error' };
    }
  },
  async share(uri, dialogTitle): Promise<ShareOutcome> {
    try {
      if (!(await Sharing.isAvailableAsync())) return 'unavailable';
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle });
      return 'shared';
    } catch {
      return 'failed';
    }
  },
  async print(uri) {
    if (!printer) return false;
    try {
      await printer.print({ uri });
      return true;
    } catch {
      return false;
    }
  },
  forget() {
    try {
      const pages = folder();
      if (pages.exists) pages.delete();
    } catch {
      // The phone empties its cache by itself.
    }
  },
};
