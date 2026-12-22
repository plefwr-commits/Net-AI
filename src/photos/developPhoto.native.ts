// The restaurant finish on a phone: its graphics chip draws the photo again, off screen
// (expo-gl), and the result goes to temporary storage. Nothing leaves the phone.

import { developFood, sheet } from './foodStudio.ts';

/** Finishes a small picture and gives back a new one's address in temporary storage. Throws when it can't. */
export async function developPhoto(uri: string, width: number, height: number): Promise<string> {
  // Only a file on the phone can be opened here.
  if (!uri.startsWith('file://')) throw new Error('Not a file');
  // Loaded on the first photo, so it costs nothing when the app opens.
  const { GLView } = await import('expo-gl');
  const gl = await GLView.createContextAsync();
  try {
    // expo-gl reads the picture straight from its file, top row first, like a browser does.
    const file = { localUri: uri } as unknown as HTMLImageElement;
    let into: ReturnType<typeof sheet> | null = null;
    const finished = developFood(gl, { width, height, load: () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, file) }, (wide, tall) => {
      into = sheet(gl, wide, tall);
      return into.framebuffer;
    });
    const framebuffer = (into as ReturnType<typeof sheet> | null)?.framebuffer;
    if (!framebuffer) throw new Error('No picture');
    const shot = await GLView.takeSnapshotAsync(gl, { framebuffer, rect: { x: 0, y: 0, width: finished.width, height: finished.height }, format: 'jpeg', compress: 0.9 });
    const made = shot.localUri || (typeof shot.uri === 'string' ? shot.uri : '');
    if (!made) throw new Error('No picture');
    return made.startsWith('/') ? `file://${made}` : made;
  } finally {
    await GLView.destroyContextAsync(gl).catch(() => false);
  }
}
