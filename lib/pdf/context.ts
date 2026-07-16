import type { PdfContext } from '@/types/pdf';

export function resolvePdfContext(
  pinned: PdfContext | null,
  currentPage: PdfContext,
): PdfContext {
  return pinned ?? currentPage;
}

export function surroundingText(pageText: string, selectedText: string, radius = 320): string | undefined {
  const index = pageText.toLocaleLowerCase().indexOf(selectedText.trim().toLocaleLowerCase());
  if (index < 0) return undefined;
  const start = Math.max(0, index - radius);
  const end = Math.min(pageText.length, index + selectedText.length + radius);
  return pageText.slice(start, end).trim();
}
