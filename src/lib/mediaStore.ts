/**
 * IndexedDB storage for homework lesson page images.
 * Avoids hitting iPhone Safari's 5MB localStorage limit when storing 10+ book photos.
 * Existing localStorage data for classes, students, homeworks, and submissions stays untouched.
 */

const DB_NAME = 'al_wajib_lesson_pages_db';
const DB_VERSION = 1;
const STORE_NAME = 'pages';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open media DB'));
  });
}

export async function saveLessonPage(id: string, dataUrl: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save page'));
    });
    db.close();
  } catch {
    // Graceful no-op fallback if storage is blocked
  }
}

export async function getLessonPage(id: string): Promise<string | null> {
  try {
    const db = await openDb();
    const result = await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () =>
        resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error ?? new Error('Failed to read page'));
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function getLessonPages(ids: string[]): Promise<Array<{ id: string; url: string }>> {
  if (!ids || ids.length === 0) return [];
  const loaded: Array<{ id: string; url: string }> = [];
  for (const id of ids) {
    const url = await getLessonPage(id);
    if (url) loaded.push({ id, url });
  }
  return loaded;
}

export async function deleteLessonPage(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete page'));
    });
    db.close();
  } catch {
    // Ignore
  }
}
