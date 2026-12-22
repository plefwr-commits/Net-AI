// A photo from the phone's own library. The phone shows its own picker, so
// Net AI only ever sees the one picture that was tapped, and gets a copy of it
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
