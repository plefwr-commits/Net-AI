// Barcode: scan, look up on Open Food Facts. Not found: search appears under
// the scanner, which stays open for another try.

import { type BarcodeScanningResult, CameraView } from 'expo-camera';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { copy } from '@/copy/en-US.ts';
import { lookupBarcode } from '@/log/api.ts';
import { type ConfirmItem, fromBarcode, fromSearchResult } from '@/log/foods.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { CameraGate } from './CameraGate.tsx';
import { SearchPanel } from './SearchPanel.tsx';

type BarcodeState = { kind: 'scanning' } | { kind: 'looking' } | { kind: 'not_found' } | { kind: 'error' };

export const BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e', 'itf14'] as const;

export function BarcodePanel({ onPick }: { onPick: (item: ConfirmItem) => void }) {
  const [state, setState] = useState<BarcodeState>({ kind: 'scanning' });
  const lastCode = useRef<string | null>(null);
  const busy = useRef(false);

  async function onScanned(result: BarcodeScanningResult) {
    const code = result.data;
    if (busy.current || code === lastCode.current) return;
    busy.current = true;
    lastCode.current = code;
    setState({ kind: 'looking' });
    const found = await lookupBarcode(code);
    busy.current = false;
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
      {state.kind === 'not_found' || state.kind === 'error' ? (
        <SearchPanel onPick={(food) => onPick(fromSearchResult(food))} autoFocus />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  scanner: { height: size.scannerHeight, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.backgroundDeep },
});
