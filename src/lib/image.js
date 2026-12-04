/** Compress an image File to a WebP (or JPEG fallback) data URL under maxBytes. */
export async function compressImage(file, maxBytes = 200 * 1024) {
  const url = URL.createObjectURL(file);
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  URL.revokeObjectURL(url);
  let dim = 640;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const bytes = (d) => Math.ceil((d.length - d.indexOf(',') - 1) * 3 / 4);
  const supportsWebp = canvas.toDataURL('image/webp').startsWith('data:image/webp');
  const type = supportsWebp ? 'image/webp' : 'image/jpeg';
  for (let attempt = 0; attempt < 8; attempt++) {
    const scale = Math.min(1, dim / Math.max(img.width, img.height));
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (let q = 0.85; q >= 0.4; q -= 0.15) {
      const out = canvas.toDataURL(type, q);
      if (bytes(out) <= maxBytes) return { dataUrl: out, size: bytes(out) };
    }
    dim = Math.round(dim * 0.75);
  }
  const out = canvas.toDataURL(type, 0.4);
  return { dataUrl: out, size: bytes(out) };
}
export const fmtKB = (b) => `${(b / 1024).toFixed(0)} KB`;
