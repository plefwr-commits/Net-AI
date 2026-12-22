// The restaurant finish on the web link: the browser's own graphics (WebGL) draw the
// photo again. Phones use developPhoto.native.ts.

import { developFood } from './foodStudio.ts';

/** Finishes a small picture and gives back a new one's address in temporary storage. Throws when it can't. */
export async function developPhoto(uri: string, width: number, height: number): Promise<string> {
  const picture = document.createElement('img');
  picture.src = uri;
  await picture.decode();
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true });
  if (!gl) throw new Error('No graphics');
  try {
    developFood(gl, { width, height, load: () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture) }, (wide, tall) => {
      canvas.width = wide;
      canvas.height = tall;
      return null;
    });
    const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!jpeg) throw new Error('No picture');
    return URL.createObjectURL(jpeg);
  } finally {
    // A browser only allows a few of these at once.
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
