import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';

type TextContent = Awaited<ReturnType<PDFPageProxy['getTextContent']>>;

const textCache = new WeakMap<PDFDocumentProxy, Map<number, string>>();

export function cachePageText(document: PDFDocumentProxy, pageNumber: number, content: TextContent): string {
  const text = content.items
    .map((item) => ('str' in item ? item.str : ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  const cache = textCache.get(document) ?? new Map<number, string>();
  cache.set(pageNumber, text);
  textCache.set(document, cache);
  return text;
}

export function getCachedPageText(document: PDFDocumentProxy, pageNumber: number): string | undefined {
  return textCache.get(document)?.get(pageNumber);
}

export async function extractPageText(document: PDFDocumentProxy, pageNumber: number): Promise<string> {
  const cached = getCachedPageText(document, pageNumber);
  if (cached !== undefined) return cached;
  const page = await document.getPage(pageNumber);
  const content = await page.getTextContent();
  const text = cachePageText(document, pageNumber, content);
  page.cleanup();
  return text;
}
