// The web link's photo storage: without storage in the browser it quietly
// keeps nothing, and never throws at the screen that asked.

import { photoFiles } from '@/photos/photoFiles';

describe('photos on the web link', () => {
  it('says it could not store a photo when the browser has no storage', async () => {
    const kept = photoFiles.keep('photo-1', 'data:image/jpeg;base64,/9j/');
    expect(kept.uri).toBe('data:image/jpeg;base64,/9j/');
    await expect(kept.saved).resolves.toBe(false);
    await expect(photoFiles.remove(['photo-1'])).resolves.toBeUndefined();
  });
});
