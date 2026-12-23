// Barcode: scan, look up on Open Food Facts. Not found: search appears under
// the scanner, which stays open for another try. No signal: the same code can be
// looked up again without finding the package again.

import { type BarcodeScanningResult, CameraView } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { copy } from '@/copy/en-US.ts';
import { lookupBarcode } from '@/log/api.ts';
import { type ConfirmItem, fromBarcode, fromSearchResult } from '@/log/foods.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { CameraGate } from './CameraGate.tsx';
import { type SearchExtras, SearchPanel } from './SearchPanel.tsx';

type BarcodeState = { kind: 'scanning' } | { kind: 'looking' } | { kind: 'not_found' } | { kind: 'error' };

export const BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e', 'itf14'] as const;

export function BarcodePanel({ onPick, search }: { onPick: (item: ConfirmItem) => void; search: SearchExtras }) {
  const [state, setState] = useState<BarcodeState>({ kind: 'scanning' });
  const lastCode = useRef<string | null>(null);
  const busy = useRef(false);
  // Off to another way of logging: a late answer must not pull them back.
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  async function onScanned(result: BarcodeScanningResult) {
    if (result.data !== lastCode.current) await lookUp(result.data);
  }

  async function lookUp(code: string) {
    if (busy.current) return;
    busy.current = true;
    lastCode.current = code;
    setState({ kind: 'looking' });
    const found = await lookupBarcode(code);
    busy.current = false;
    if (gone.current) return;
    if (found.status === 'found') onPick(fromBarcode(found.food));
    else setState({ kind: found.status });
  }

  return (
    <View style={styles.wrap}>
      <CameraGate>
        <CameraView
          style={styles.scanner}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: [...BARCODE_TYPES] }}
          onBarcodeScanned={(result) => void onScanned(result)}
        />
      </CameraGate>
      <AppText variant="small" tone="secondary" testID="barcode-status">
        {state.kind === 'looking'
          ? copy.log.lookingUp
          : state.kind === 'not_found'
            ? copy.log.barcodeNotFound
            : state.kind === 'error'
              ? copy.log.barcodeError
              : copy.log.scanHint}
      </AppText>
      {state.kind === 'error' ? (
        <TextLink inline testID="barcode-retry" label={copy.common.tryAgain} onPress={() => (lastCode.current ? void lookUp(lastCode.current) : undefined)} />
      ) : null}
      {state.kind === 'not_found' || state.kind === 'error' ? (
        <SearchPanel {...search} onPick={(food) => onPick(fromSearchResult(food))} autoFocus />
      ) : null}
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.md },
  scanner: { height: size.scannerHeight, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.dark },
}));
