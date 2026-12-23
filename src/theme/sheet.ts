// StyleSheet.create for the app's two looks. Every style sheet in the app is
// made here, so it follows the look that's worn (perLook.ts).

import { StyleSheet } from 'react-native';

import { colorMap } from './perLook.ts';

type Styles = Parameters<typeof StyleSheet.create>[0];

export function sheet<S extends Styles>(make: () => S & Styles): Readonly<S> {
  return colorMap<Readonly<S>>(() => StyleSheet.create<S>(make()));
}
