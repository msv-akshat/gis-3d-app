/**
 * IndexedDB-backed storage for IFC file buffers.
 * Enables persistent IFC files across page reloads — no server required.
 */

const DB_NAME = 'bim-validator-v1';
const DB_VERSION = 1;
const STORE_NAME = 'ifc-files';

async function openDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = () => reject(req.error);
    });
}

/**
 * Saves an IFC file buffer + metadata to IndexedDB.
 */
export async function saveFileToStorage(id, name, size, buffer, anchor = null) {
    try {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).put({
                id,
                name,
                size,
                buffer: buffer instanceof ArrayBuffer ? buffer : buffer.buffer,
                anchor, // save the user's manual placement/rotation tweaks
                savedAt: Date.now(),
            });
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    } catch (e) {
        console.warn('⚠️ Could not save file to IndexedDB:', e.message);
    }
}

/**
 * Loads all saved IFC file records from IndexedDB.
 * Returns array of { id, name, size, buffer, anchor, savedAt }.
 */
export async function loadAllFromStorage() {
    try {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const req = tx.objectStore(STORE_NAME).getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => reject(req.error);
        });
    } catch (e) {
        console.warn('⚠️ Could not load files from IndexedDB:', e.message);
        return [];
    }
}

/**
 * Deletes a single IFC file record from IndexedDB.
 */
export async function deleteFileFromStorage(id) {
    try {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).delete(id);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    } catch (e) {
        console.warn('⚠️ Could not delete file from IndexedDB:', e.message);
    }
}

/**
 * Clears ALL stored files.
 */
export async function clearAllStorage() {
    try {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    } catch (e) {
        console.warn('⚠️ Could not clear IndexedDB:', e.message);
    }
}
