import { readFile } from 'node:fs/promises';
import '../utils/promiseTryPolyfill.js';
import { extractText, getDocumentProxy } from 'unpdf';

function normalizeExtractedText(value) {
  return String(value || '')
    .replace(/\u0000/g, ' ')
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

class PdfTextExtractorService {
  async extractFromPath(filePath) {
    const buffer = await readFile(filePath);
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const { totalPages, text } = await extractText(pdf, { mergePages: true });

    return {
      totalPages: Number(totalPages || 0),
      text: normalizeExtractedText(text),
    };
  }
}

export default new PdfTextExtractorService();
