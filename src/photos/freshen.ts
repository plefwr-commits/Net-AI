// The restaurant finish for a meal photo: the person's own food on fine white
// ceramic, in soft light. When it isn't certain what's food, their own plate
// stays, only brighter and cleaner. It runs on the phone with no AI and no
// network, and no food is ever added or taken away. The scan always reads the photo as it was taken, so a
// prettier picture can never change a number. When anything goes wrong, the
// photo simply stays as it was.

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { fitWithin } from '@/log/resize.ts';

// No extension on purpose: phones load the .native.ts files.
import { developPhoto } from '@/photos/developPhoto';
import { photoFiles } from '@/photos/photoFiles';

/** Room to crop in and still be sharp on a big phone. */
const WORK_EDGE = 1920;
/** A slow phone keeps the photo as it is, so logging is never held up. */
export const FRESHEN_LIMIT_MS = 5000;

async function freshened(uri: string, width: number, height: number): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  const resize = fitWithin(width, height, WORK_EDGE);
  if (resize) context.resize(resize);
  const image = await context.renderAsync();
  const small = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 });
  try {
    return await developPhoto(small.uri, small.width, small.height);
  } finally {
    photoFiles.dropTemp(small.uri);
  }
}

/** The finished picture, in temporary storage; null to keep the photo as it is. */
export function freshenPhoto(uri: string, width: number, height: number): Promise<string | null> {
  return new Promise((resolve) => {
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      resolve(null);
    }, FRESHEN_LIMIT_MS);
    freshened(uri, width, height)
      .catch(() => null)
      .then((made) => {
        clearTimeout(timer);
        if (late && made) photoFiles.dropTemp(made);
        else resolve(made);
      });
  });
}
