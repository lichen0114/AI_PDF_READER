'use client';

import { ScanSearch, TextQuote, X } from 'lucide-react';
import type { PdfContext } from '@/types/pdf';

export function CurrentContextBar({ context, activePage, onClear }: {
  context: PdfContext | null;
  activePage: number;
  onClear: () => void;
}) {
  return (
    <div className="context-bar" data-testid="context-bar" aria-live="polite">
      <span className="context-bar-label">Current context</span>
      <span className="context-divider" />
      <span className="context-page">Page {context?.pageNumber ?? activePage}</span>
      <span className="context-kind">
        {context?.kind === 'text' ? <><TextQuote /> Text selection</> : context?.kind === 'region' ? <><ScanSearch /> Area selection</> : 'Current page'}
      </span>
      {/* Data URLs are local ephemeral crops and cannot use the Next image optimizer. */}
      {context?.kind === 'region' && <img src={context.imageDataUrl} alt="Selected region preview" /> /* eslint-disable-line @next/next/no-img-element */}
      <p className="context-preview">
        {context?.kind === 'text' ? context.selectedText : context?.kind === 'region' ? context.intersectingText || 'Visual region pinned' : 'Your next question will use the page in view.'}
      </p>
      {context && <button className="context-clear" onClick={onClear}><X /> Clear</button>}
    </div>
  );
}
