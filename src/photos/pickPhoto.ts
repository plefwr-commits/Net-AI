// A photo from the phone's own library, or a few of them (the pages of a menu).
// The phone shows its own picker, so Net AI only ever sees what was tapped, and gets a copy of it
// (never the original, so clearing it away can't touch the person's library).

import { launchImageLibraryAsync } from 'expo-image-picker';

export interface Picture {
  uri: string;
  width: number;
  height: number;
}

export async function pickPhoto(): Promise<Picture | null> {
  try {
    const result = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const asset = result.canceled ? undefined : result.assets[0];
    return asset ? { uri: asset.uri, width: asset.width, height: asset.height } : null;
  } catch {
    return null;
  }
}

/** Up to `most` at once, in the order they were tapped. Empty when they changed their mind. */
export async function pickPhotos(most: number): Promise<Picture[]> {
  try {
    const result = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsMultipleSelection: most > 1, selectionLimit: most, orderedSelection: true });
    // The web and older Androids let them tap more than that.
    return result.canceled ? [] : result.assets.slice(0, most).map(({ uri, width, height }) => ({ uri, width, height }));
  } catch {
    return [];
  }
}
