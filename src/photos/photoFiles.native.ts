// Meal photos on a phone: small JPEGs in the app's own documents folder, which
// no other app can open. The folder's path changes when the app updates, so
// only the picture's name is ever stored, never its full address.

import { Directory, File, Paths } from 'expo-file-system';

import type { PhotoFiles } from './photoTypes.ts';

const folder = () => new Directory(Paths.document, 'meal-photos');
const fileOf = (id: string) => new File(folder(), `${id}.jpg`);

function removeFile(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // Already gone.
  }
}

export const photoFiles: PhotoFiles = {
  keep(id, tempUri) {
    try {
      folder().create({ intermediates: true, idempotent: true });
      const temp = new File(tempUri);
      const target = fileOf(id);
      temp.copySync(target, { overwrite: true });
      removeFile(temp);
      return { uri: target.uri, saved: Promise.resolve(true) };
    } catch {
      return { uri: tempUri, saved: Promise.resolve(false) };
    }
  },
  uri(id) {
    const file = fileOf(id);
    return file.exists ? file.uri : null;
  },
  async remove(ids) {
    for (const id of ids) removeFile(fileOf(id));
  },
  dropTemp(tempUri) {
    removeFile(new File(tempUri));
  },
};
