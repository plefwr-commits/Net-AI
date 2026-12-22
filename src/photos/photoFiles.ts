// Meal photos on the web link: kept in this browser (IndexedDB) as plain
// bytes, and shown through an address only this page can open.

import type { PhotoFiles } from './photoTypes.ts';

const DATABASE = 'net-ai-photos';
const TABLE = 'photos';

let opening: Promise<IDBDatabase> | null = null;

function database(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('No storage in this browser'));
      return;
    }
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(TABLE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Storage did not open'));
  }).catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}

async function run<T>(mode: IDBTransactionMode, work: (table: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(TABLE, mode);
    const request = work(transaction.objectStore(TABLE));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error ?? new Error('Storage failed'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Storage failed'));
  });
}

async function store(id: string, tempUri: string): Promise<boolean> {
  try {
    const bytes = await (await fetch(tempUri)).arrayBuffer();
    await run('readwrite', (table) => table.put(bytes, id));
    return true;
  } catch {
    return false;
  }
}

export const photoFiles: PhotoFiles = {
  keep: (id, tempUri) => ({ uri: tempUri, saved: store(id, tempUri) }),
  async uri(id) {
    const bytes = await run<ArrayBuffer | undefined>('readonly', (table) => table.get(id) as IDBRequest<ArrayBuffer | undefined>);
    return bytes ? URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })) : null;
  },
  async remove(ids) {
    for (const id of ids) await run('readwrite', (table) => table.delete(id)).catch(() => {});
  },
  dropTemp(tempUri) {
    if (tempUri.startsWith('blob:')) URL.revokeObjectURL(tempUri);
  },
};
