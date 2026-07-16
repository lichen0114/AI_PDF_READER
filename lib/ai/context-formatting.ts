import type { PdfContext } from '@/types/pdf';

const sanitize = (value: string) => value.replaceAll('[PDF_CONTEXT_END]', '[PDF_CONTEXT_END_ESCAPED]');

export function formatPdfContext(context: PdfContext): string {
  const lines = [
    '[PDF_CONTEXT_START]',
    `Document ID: ${sanitize(context.documentId)}`,
    `Page: ${context.pageNumber}`,
    `Context type: ${context.kind}`,
    '',
  ];

  if (context.kind === 'page') {
    lines.push('Page content:', sanitize(context.pageText || '(No machine-readable text on this page.)'));
  } else if (context.kind === 'text') {
    lines.push('Selected content:', sanitize(context.selectedText));
    if (context.surroundingText) lines.push('', 'Surrounding content:', sanitize(context.surroundingText));
  } else {
    lines.push('Selected region text:', sanitize(context.intersectingText || '(No machine-readable text intersects the region.)'));
    lines.push('', 'A PNG image of the selected region is attached to this user message.');
  }

  lines.push('[PDF_CONTEXT_END]');
  return lines.join('\n');
}
