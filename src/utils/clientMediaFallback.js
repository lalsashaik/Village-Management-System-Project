/**
 * Client-side media compression & Base64 Data URL encoder used automatically
 * when running on static Firebase Hosting without a separate Express Drive server,
 * allowing photo, banner, carousel, gallery, profile, and document uploads
 * to work cleanly in Firebase RTDB.
 */

export function extractFormDataFiles(fd, fieldNames = null) {
  if (!(fd instanceof FormData)) return [];
  const out = [];
  for (const [key, val] of fd.entries()) {
    if (fieldNames && !fieldNames.includes(key)) continue;
    if (typeof File !== 'undefined' && val instanceof File && val.size > 0) {
      out.push({ fieldName: key, file: val });
    }
  }
  return out;
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Unable to read file "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

function compressImageToDataUrl(file, { maxDim = 1280, quality = 0.82 } = {}) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let w = img.naturalWidth || 1000;
        let h = img.naturalHeight || 750;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          readAsDataUrl(file).then(resolve).catch(reject);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      readAsDataUrl(file).then(resolve).catch(reject);
    };
    img.src = objectUrl;
  });
}

export async function processClientFileForRtdb(
  file,
  { maxDim = 1280, quality = 0.82, maxRawBytes = 2_400_000 } = {}
) {
  if (!file || typeof File === 'undefined' || !(file instanceof File)) {
    throw new Error('Invalid file selected.');
  }

  const isImg = String(file.type || '').toLowerCase().startsWith('image/');
  let dataUrl;
  if (isImg) {
    dataUrl = await compressImageToDataUrl(file, { maxDim, quality });
  } else {
    if (file.size > maxRawBytes) {
      throw new Error(
        `File "${file.name}" exceeds the 2.4 MB limit for direct portal storage. Please compress or use a smaller PDF/document.`
      );
    }
    dataUrl = await readAsDataUrl(file);
  }

  const fileId = `RTDB_${Date.now()}_${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  return {
    fileId,
    fileName: file.name,
    mimeType: isImg ? (dataUrl.startsWith('data:image/webp') ? 'image/webp' : file.type) : file.type || 'application/octet-stream',
    size: file.size,
    publicUrl: dataUrl,
    downloadUrl: dataUrl,
    storageMode: 'rtdb_inline',
  };
}
