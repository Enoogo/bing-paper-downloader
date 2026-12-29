import { numbered } from './names.js';

// Keep a single user-approved handle in this extension's origin. A new path
// must be confirmed even when its last folder name happens to be identical.
function handleStore(mode, operation) {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('bing-paper', 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore('folders');
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const tx = db.transaction('folders', mode);
      const request = operation(tx.objectStore('folders'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}

export const recall = path => handleStore('readonly', store => store.get(path.toLowerCase()));
export const forget = () => handleStore('readwrite', store => store.clear());
export function remember(path, handle) {
  if (handle.name.toLowerCase() !== path.split('\\').at(-1).toLowerCase()) {
    throw new Error('所选文件夹名称与保存路径不符，请重新选择。');
  }
  return handleStore('readwrite', store => {
    store.clear();
    return store.put(handle, path.toLowerCase());
  });
}

export async function writeToFolder(folder, base, blob) {
  for (let i = 0; i < 10000; i++) {
    const name = numbered(base, i);
    try {
      await folder.getFileHandle(name);
      continue;
    } catch (error) {
      if (error.name === 'TypeMismatchError') continue;
      if (error.name !== 'NotFoundError') throw error;
    }
    const file = await folder.getFileHandle(name, { create: true });
    const output = await file.createWritable({ mode: 'exclusive' });
    try {
      await output.write(blob);
      await output.close();
      return name;
    } catch (error) {
      await output.abort().catch(() => {});
      throw error;
    }
  }
  throw new Error('同名文件过多，请修改文件名。');
}
