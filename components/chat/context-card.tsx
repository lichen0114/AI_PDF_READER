'use client';

import { FileText, ScanSearch, TextQuote } from 'lucide-react';
import type { MessagePdfSnapshot, PdfContext } from '@/types/pdf';

const contextTitle = (kind: PdfContext['kind']) => kind === 'text' ? 'Selected passage' : kind === 'region' ? 'Selected region' : 'Current page';

export function ContextCard({ context }: { context: PdfContext }) {
  const Icon = context.kind === 'text' ? TextQuote : context.kind === 'region' ? ScanSearch : FileText;
  return (
    <div className="context-card">
      <div className="context-card-icon"><Icon /></div>
      <div>
        <span>{contextTitle(context.kind)} · Page {context.pageNumber}</span>
        <p>{context.kind === 'text' ? context.selectedText : context.kind === 'region' ? context.intersectingText || 'Visual content' : context.pageText || 'Page has no extractable text'}</p>
      </div>
      {/* Data URLs are local ephemeral crops and cannot use the Next image optimizer. */}
      {context.kind === 'region' && <img src={context.imageDataUrl} alt="Selected PDF region" /> /* eslint-disable-line @next/next/no-img-element */}
    </div>
  );
}

export function SnapshotCard({ snapshot }: { snapshot: MessagePdfSnapshot }) {
  const Icon = snapshot.contextKind === 'text' ? TextQuote : snapshot.contextKind === 'region' ? ScanSearch : FileText;
  return (
    <div className="snapshot-card" data-testid="message-context">
      <Icon /><span>Page {snapshot.pageNumber}</span><strong>{contextTitle(snapshot.contextKind)}</strong>
      {snapshot.selectedText && <p>{snapshot.selectedText}</p>}
    </div>
  );
}
