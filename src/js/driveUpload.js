/**
 * Optional Google Drive Event Collection Uploader (Explicit Consent Only)
 * - Never uploads silently; requires explicit user confirmation.
 * - Prevents duplicate uploads of the same composition.
 * - Validates file size client-side before sending.
 * - Maintains an IndexedDB retry queue ONLY for consented uploads that fail offline.
 */

const DB_NAME = 'haliza_consented_queue';
const STORE_NAME = 'pending_uploads';

function openQueueDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function queuePut(item) {
  const db = await openQueueDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function queueDelete(id) {
  const db = await openQueueDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPendingQueueCount() {
  try {
    const db = await openQueueDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result || []).length);
      req.onerror = () => resolve(0);
    });
  } catch {
    return 0;
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const str = String(reader.result || '');
      const idx = str.indexOf(',');
      resolve(idx >= 0 ? str.slice(idx + 1) : str);
    };
    reader.onerror = () => reject(new Error('Failed to read image data for upload.'));
    reader.readAsDataURL(blob);
  });
}

export class DriveUploader {
  constructor(driveConfig) {
    this.cfg = driveConfig || {};
    this.uploadedSignatures = new Set();
    this.flushing = false;
  }

  isConfigured() {
    return Boolean(this.cfg.enabled && this.cfg.uploadEndpoint && this.cfg.uploadEndpoint.startsWith('https://'));
  }

  hasAlreadyUploaded(signature) {
    return Boolean(signature && this.uploadedSignatures.has(signature));
  }

  async uploadConsentedPhoto({ blob, filename, signature, collectionId, layoutId, onProgress }) {
    if (!this.isConfigured()) {
      throw new Error('Event collection upload is not configured.');
    }
    if (this.hasAlreadyUploaded(signature)) {
      return { ok: true, duplicate: true };
    }

    const maxBytes = (this.cfg.maxUploadMB || 12) * 1024 * 1024;
    if (blob.size > maxBytes) {
      throw new Error(`Photograph exceeds the ${this.cfg.maxUploadMB || 12} MB upload limit.`);
    }

    const report = (pct) => {
      if (typeof onProgress === 'function') onProgress(pct);
    };

    report(15);

    if (!navigator.onLine) {
      await queuePut({
        id: signature || filename,
        filename,
        blob,
        collectionId,
        layoutId,
        createdAt: Date.now(),
      }).catch(() => {});
      report(0);
      return { ok: false, queuedOffline: true };
    }

    const base64 = await blobToBase64(blob);
    report(45);

    const payload = JSON.stringify({
      filename,
      mimeType: blob.type || 'image/jpeg',
      data: base64,
      collection: collectionId,
      layout: layoutId,
      passcode: this.cfg.eventPasscode || '',
      clientUploadId: signature || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    });

    try {
      // Apps Script Web Apps use text/plain to avoid CORS preflight failures
      const res = await fetch(this.cfg.uploadEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: payload,
      });

      report(85);
      if (!res.ok) {
        throw new Error(`Upload service returned status ${res.status}`);
      }

      let data = { ok: true };
      try {
        data = await res.json();
      } catch {
        // Some GAS opaque responses return empty text on success
      }

      if (data && data.ok === false) {
        throw new Error(data.error || 'Upload was rejected by the event archive.');
      }

      if (signature) this.uploadedSignatures.add(signature);
      await queueDelete(signature || filename).catch(() => {});
      report(100);
      return { ok: true, duplicate: Boolean(data.duplicate), fileId: data.id || null };
    } catch (err) {
      report(0);
      throw err;
    }
  }

  async flushPendingQueue() {
    if (this.flushing || !this.isConfigured() || !navigator.onLine) return 0;
    this.flushing = true;
    let uploadedCount = 0;
    try {
      const db = await openQueueDB();
      const items = await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      });
      for (const item of items) {
        try {
          await this.uploadConsentedPhoto({
            blob: item.blob,
            filename: item.filename,
            signature: item.id,
            collectionId: item.collectionId,
            layoutId: item.layoutId,
          });
          uploadedCount++;
        } catch {
          break;
        }
      }
    } catch {
      // ignore
    } finally {
      this.flushing = false;
    }
    return uploadedCount;
  }
}
