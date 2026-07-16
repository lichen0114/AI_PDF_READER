'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { FileQuestion, UploadCloud } from 'lucide-react';
import { calculateActivePage } from '@/lib/pdf/active-page';
import { normalizeRect, rectsIntersect, selectionBelongsToSinglePage } from '@/lib/pdf/coordinates';
import { cropCanvasRegion } from '@/lib/pdf/crop-region';
import { surroundingText } from '@/lib/pdf/context';
import { PdfPage } from '@/components/pdf-reader/pdf-page';
import type { NormalizedRect, PdfContext, ToolMode } from '@/types/pdf';

type PdfViewportProps = {
  document: PDFDocumentProxy | null;
  documentId?: string;
  pageCount: number;
  scale: number;
  mode: ToolMode;
  pinnedContext: PdfContext | null;
  flashPage: number | null;
  onActivePage: (pageNumber: number, ratio: number) => void;
  onPageText: (pageNumber: number, text: string) => void;
  onTextSelection: (context: PdfContext, menu: { x: number; y: number }) => void;
  onRegionSelection: (context: PdfContext) => void;
  onError: (message: string) => void;
  onOpen: () => void;
  viewportRef: React.RefObject<HTMLDivElement | null>;
  onViewport: (node: HTMLDivElement | null) => void;
};

type AreaDrag = {
  pageNumber: number;
  page: HTMLElement;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
};

const closestPage = (node: Node | null): HTMLElement | null => {
  const element = node instanceof Element ? node : node?.parentElement;
  return element?.closest<HTMLElement>('[data-page-number]') ?? null;
};

function dragRect(drag: AreaDrag): NormalizedRect {
  const pageBounds = drag.page.getBoundingClientRect();
  return normalizeRect({
    left: Math.min(drag.startX, drag.currentX),
    top: Math.min(drag.startY, drag.currentY),
    width: Math.abs(drag.currentX - drag.startX),
    height: Math.abs(drag.currentY - drag.startY),
  }, pageBounds);
}

export function PdfViewport(props: PdfViewportProps) {
  const { onPageText, viewportRef } = props;
  const [viewportElement, setViewportElement] = useState<HTMLDivElement | null>(null);
  const [areaDrag, setAreaDrag] = useState<AreaDrag | null>(null);
  const areaDragRef = useRef<AreaDrag | null>(null);
  const panDragRef = useRef<{ x: number; y: number; scrollLeft: number; scrollTop: number } | null>(null);
  const rafRef = useRef<number | null>(null);

  const setViewport = useCallback((node: HTMLDivElement | null) => {
    props.onViewport(node);
    setViewportElement(node);
  }, [props]);

  const updateActivePage = useCallback(() => {
    const root = props.viewportRef.current;
    if (!root) return;
    const rootBounds = root.getBoundingClientRect();
    const pages = [...root.querySelectorAll<HTMLElement>('[data-page-number]')].map((element) => {
      const bounds = element.getBoundingClientRect();
      return {
        pageNumber: Number(element.dataset.pageNumber),
        top: bounds.top - rootBounds.top + root.scrollTop,
        bottom: bounds.bottom - rootBounds.top + root.scrollTop,
        height: bounds.height,
      };
    });
    const active = calculateActivePage(pages, root.scrollTop, root.clientHeight);
    props.onActivePage(active.pageNumber, active.visibleRatio);
  }, [props]);

  useEffect(() => {
    const root = props.viewportRef.current;
    if (!root || !props.document) return;
    const onScroll = () => {
      if (rafRef.current) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        updateActivePage();
      });
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onScroll);
    resizeObserver?.observe(root);
    if (!resizeObserver) window.addEventListener('resize', onScroll);
    const timer = window.setTimeout(updateActivePage, 100);
    return () => {
      window.clearTimeout(timer);
      root.removeEventListener('scroll', onScroll);
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener('resize', onScroll);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [props.document, props.viewportRef, updateActivePage]);

  const handleRenderedText = useCallback((page: number, text: string) => {
    const pageElement = viewportRef.current?.querySelector<HTMLElement>(`[data-page-number="${page}"]`);
    if (pageElement) pageElement.dataset.pageText = text;
    onPageText(page, text);
  }, [onPageText, viewportRef]);

  const handleTextSelection = useCallback(() => {
    if (props.mode !== 'text' || !props.documentId) return;
    const selection = window.getSelection();
    const selectedText = selection?.toString().trim();
    if (!selection || !selectedText || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    const startPage = closestPage(range.startContainer);
    const endPage = closestPage(range.endContainer);
    const pageNumber = selectionBelongsToSinglePage([Number(startPage?.dataset.pageNumber), Number(endPage?.dataset.pageNumber)]);
    if (!pageNumber || !startPage || startPage !== endPage) {
      props.onError('Select text on one page at a time. Multi-page selection is not supported yet.');
      selection.removeAllRanges();
      return;
    }
    const pageBounds = startPage.getBoundingClientRect();
    const rects = [...range.getClientRects()]
      .filter((rect) => rect.width > 1 && rect.height > 1)
      .map((rect) => normalizeRect(rect, pageBounds));
    if (rects.length === 0) {
      props.onError('The selected text could not be mapped to this page. Try selecting a smaller passage.');
      return;
    }
    const pageText = startPage.dataset.pageText ?? '';
    const lastRect = range.getBoundingClientRect();
    props.onTextSelection({
      kind: 'text', documentId: props.documentId, pageNumber, selectedText,
      surroundingText: surroundingText(pageText, selectedText), rects,
    }, {
      x: Math.max(12, Math.min(window.innerWidth - 380, lastRect.left)),
      y: Math.max(72, Math.min(window.innerHeight - 58, lastRect.top - 54)),
    });
  }, [props]);

  const handlePointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    if (props.mode === 'pan') {
      event.currentTarget.setPointerCapture(event.pointerId);
      panDragRef.current = { x: event.clientX, y: event.clientY, scrollLeft: event.currentTarget.scrollLeft, scrollTop: event.currentTarget.scrollTop };
      event.preventDefault();
      return;
    }
    if (props.mode !== 'area' || !props.documentId) return;
    const page = (event.target as Element).closest<HTMLElement>('[data-page-number]');
    if (!page) return;
    page.setPointerCapture(event.pointerId);
    const next = { pageNumber: Number(page.dataset.pageNumber), page, startX: event.clientX, startY: event.clientY, currentX: event.clientX, currentY: event.clientY };
    areaDragRef.current = next;
    setAreaDrag(next);
    event.preventDefault();
  }, [props.documentId, props.mode]);

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const pan = panDragRef.current;
    if (pan) {
      event.currentTarget.scrollLeft = pan.scrollLeft - (event.clientX - pan.x);
      event.currentTarget.scrollTop = pan.scrollTop - (event.clientY - pan.y);
      return;
    }
    const current = areaDragRef.current;
    if (!current) return;
    const next = { ...current, currentX: event.clientX, currentY: event.clientY };
    areaDragRef.current = next;
    setAreaDrag(next);
  }, []);

  const handlePointerUp = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (panDragRef.current) {
      panDragRef.current = null;
      event.preventDefault();
      return;
    }
    const current = areaDragRef.current;
    areaDragRef.current = null;
    setAreaDrag(null);
    if (!current || !props.documentId) return;
    const width = Math.abs(current.currentX - current.startX);
    const height = Math.abs(current.currentY - current.startY);
    if (width < 12 || height < 12) {
      props.onError('That area was too small. Drag a larger rectangle around the content.');
      return;
    }
    try {
      const rect = dragRect(current);
      const canvas = current.page.querySelector<HTMLCanvasElement>('canvas');
      if (!canvas || canvas.width <= 1) throw new Error('Wait for this page to finish rendering, then select the area again.');
      const imageDataUrl = cropCanvasRegion(canvas, rect);
      const pageBounds = current.page.getBoundingClientRect();
      const text = [...current.page.querySelectorAll<HTMLElement>('.textLayer span')]
        .filter((span) => rectsIntersect(rect, normalizeRect(span.getBoundingClientRect(), pageBounds)))
        .map((span) => span.textContent ?? '')
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      props.onRegionSelection({ kind: 'region', documentId: props.documentId, pageNumber: current.pageNumber, rect, intersectingText: text || undefined, imageDataUrl });
    } catch (caught) {
      props.onError(caught instanceof Error ? caught.message : 'The selected area could not be captured.');
    }
    event.preventDefault();
  }, [props]);

  if (!props.document) {
    return (
      <main ref={setViewport} className="pdf-viewport empty-viewport">
        <div className="empty-document-card">
          <div className="empty-art" aria-hidden="true"><FileQuestion /><span>PDF</span></div>
          <p className="eyebrow">A quiet place for difficult documents</p>
          <h1>Read what matters.<br /><em>Question every detail.</em></h1>
          <p>Open a PDF to select passages, inspect visual regions, and keep an evidence-grounded conversation beside the page.</p>
          <button onClick={props.onOpen}><UploadCloud /> Choose a PDF</button>
          <small>PDF stays in this browser. Only the context you choose is sent to AI.</small>
        </div>
      </main>
    );
  }

  const draft = areaDrag ? dragRect(areaDrag) : null;
  return (
    <main
      ref={setViewport}
      className={`pdf-viewport mode-${props.mode}`}
      onPointerUp={props.mode === 'text' ? handleTextSelection : handlePointerUp}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
    >
      <div className="page-stack">
        {Array.from({ length: props.pageCount }, (_, index) => index + 1).map((pageNumber) => (
          <PdfPage
            key={pageNumber}
            document={props.document!}
            pageNumber={pageNumber}
            scale={props.scale}
            mode={props.mode}
            viewportRoot={viewportElement}
            context={props.pinnedContext}
            draftRect={draft && areaDrag?.pageNumber === pageNumber ? draft : undefined}
            flash={props.flashPage === pageNumber}
            onText={handleRenderedText}
          />
        ))}
      </div>
    </main>
  );
}
