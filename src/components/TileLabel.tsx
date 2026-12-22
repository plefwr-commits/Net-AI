// The one-word name under a drawing in a small tile. A long word ("Hamburguesas")
// gets a little smaller instead of breaking in half or being cut off. A phone
// does that itself; a browser can't, so there it's worked out from the letters.

import { Platform, useWindowDimensions } from 'react-native';

import { fontSize, size, tileLabel } from '@/theme/tokens.ts';

import { AppText, type TextTone } from './AppText.tsx';

export function TileLabel({ children, tone }: { children: string; tone?: TextTone }) {
  const { width } = useWindowDimensions();
  const fits = (tileLabel.letters * Math.min(width, size.contentMaxWidth)) / tileLabel.onWidth;
  const longest = Math.max(...children.split(' ').map((word) => word.length));
  const scale = Platform.OS === 'web' ? Math.max(tileLabel.smallest, Math.min(1, fits / longest)) : 1;
  const words = children.includes(' ');
  return (
    <AppText
      variant="caption"
      weight="semibold"
      align="center"
      tone={tone}
      numberOfLines={words ? 2 : 1}
      adjustsFontSizeToFit={!words}
      minimumFontScale={tileLabel.smallest}
      style={scale < 1 ? { fontSize: fontSize.caption * scale } : null}
    >
      {children}
    </AppText>
  );
}
