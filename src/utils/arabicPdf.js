import arabicReshaper from 'arabic-persian-reshaper';

const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

let cachedFontBase64 = null;
let fontLoadAttempted = false;

export const containsArabic = (val) => ARABIC_RE.test(String(val ?? ''));

/**
 * Reshapes Arabic contextual glyphs and reverses Arabic word order so jsPDF
 * renders readable RTL Arabic inside generated PDF reports.
 */
export const shapePdfText = (val) => {
  if (val === null || val === undefined) return '-';
  const s = String(val).replace(/[\u200B-\u200F\u202A-\u202E]/g, '');
  if (!ARABIC_RE.test(s)) return s;

  try {
    const reshaped = arabicReshaper.ArabicShaper
      ? arabicReshaper.ArabicShaper.convertArabic(s)
      : arabicReshaper.convertArabic(s);
    // Split into directional runs; reverse Arabic runs for LTR canvas placement
    return reshaped
      .split(/(\s+)/)
      .reverse()
      .map((tok) => (ARABIC_RE.test(tok) ? Array.from(tok).reverse().join('') : tok))
      .join('');
  } catch {
    return s;
  }
};

const arrayBufferToBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
};

/**
 * Loads `/fonts/ArabicPDF.ttf` once and registers `ArabicPDF` inside jsPDF's VFS.
 * Returns true if Arabic font rendering is ready, false otherwise.
 */
export async function ensureArabicPdfFont(doc) {
  if (!cachedFontBase64 && !fontLoadAttempted) {
    fontLoadAttempted = true;
    try {
      const resp = await fetch('/fonts/ArabicPDF.ttf');
      if (resp.ok) {
        const buf = await resp.arrayBuffer();
        if (buf.byteLength > 1000) {
          cachedFontBase64 = arrayBufferToBase64(buf);
        }
      }
    } catch {
      cachedFontBase64 = null;
    }
  }

  if (!cachedFontBase64) return false;

  try {
    doc.addFileToVFS('ArabicPDF.ttf', cachedFontBase64);
    doc.addFont('ArabicPDF.ttf', 'ArabicPDF', 'normal');
    doc.addFont('ArabicPDF.ttf', 'ArabicPDF', 'bold');
    return true;
  } catch {
    return false;
  }
}
