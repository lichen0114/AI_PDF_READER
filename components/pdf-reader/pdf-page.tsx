'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import type { PDFDocumentProxy, RenderTask, TextLayer as PdfTextLayer } from 'pdfjs-dist';
import { cachePageText } from '@/lib/pdf/text-extraction';
import type { NormalizedRect, PdfContext, ToolMode } from '@/types/pdf';

type PdfPageProps = {
  document: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  mode: ToolMode;
  viewportRoot: HTMLDivElement | null;
  context: PdfContext | null;
  draftRect?: NormalizedRect;
  flash: boolean;
  onText: (pageNumber: number, text: string) => void;
};

function RectOverlay({ rect, className }: { rect: NormalizedRect; className: string }) {
  return <span className={className} style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.width * 100}%`, height: `${rect.height * 100}%` }} />;
}

function PdfPageComponent({ document, pageNumber, scale, mode, viewportRoot, context, draftRect, flash, onText }: PdfPageProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = useState(pageNumber <= 2);
  const [size, setSize] = useState({ width: 612 * scale, height: 792 * scale });
  const [loading, setLoading] = useState(pageNumber <= 2);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const element = pageRef.current;
    if (!element || !viewportRoot || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setIsNear(entry.isIntersecting), { root: viewportRoot, rootMargin: '1200px 0px' });
    observer.observe(element);
    return () => observer.disconnect();
  }, [viewportRoot]);

  useEffect(() => {
    let renderTask: RenderTask | undefined;
    let textLayer: PdfTextLayer | undefined;
    let cancelled = false;

    if (!isNear) {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = 1;
        canvas.height = 1;
      }
      return;
    }

    const render = async () => {
      setLoading(true);
      setError(undefined);
      try {
        const [page, pdfjs] = await Promise.all([document.getPage(pageNumber), import('pdfjs-dist')]);
        if (cancelled) return;
        const viewport = page.getViewport({ scale });
        setSize({ width: viewport.width, height: viewport.height });
        const canvas = canvasRef.current;
        const textContainer = textRef.current;
        if (!canvas || !textContainer) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        const context2d = canvas.getContext('2d', { alpha: false });
        if (!context2d) throw new Error('Canvas rendering is unavailable.');

        renderTask = page.render({ canvasContext: context2d, canvas, viewport, transform: dpr === 1 ? undefined : [dpr, 0, 0, dpr, 0, 0] });
        const textContent = await page.getTextContent();
        const pageText = cachePageText(document, pageNumber, textContent);
        onText(pageNumber, pageText);

        textContainer.replaceChildren();
        textContainer.style.setProperty('--scale-factor', String(viewport.scale));
        textLayer = new pdfjs.TextLayer({ textContentSource: textContent, container: textContainer, viewport });
        await Promise.all([renderTask.promise, textLayer.render()]);
        if (!cancelled) setLoading(false);
      } catch (caught) {
        if (cancelled || (caught instanceof Error && caught.name === 'RenderingCancelledException')) return;
        setError(caught instanceof Error ? caught.message : 'This page could not be rendered.');
        setLoading(false);
      }
    };
    void render();

    return () => {
      cancelled = true;
      renderTask?.cancel();
      textLayer?.cancel();
    };
  }, [document, isNear, onText, pageNumber, scale]);

  const applies = context?.pageNumber === pageNumber;
  const textRects = applies && context?.kind === 'text' ? context.rects : [];
  const regionRect = applies && context?.kind === 'region' ? context.rect : null;

  return (
    <article
      ref={pageRef}
      className={`pdf-page ${mode === 'area' ? 'area-mode' : ''} ${mode === 'pan' ? 'pan-mode' : ''} ${flash ? 'page-flash' : ''}`}
      data-page-number={pageNumber}
      aria-label={`PDF page ${pageNumber}`}
      style={{ width: size.width, height: size.height }}
    >
      <canvas ref={canvasRef} />
      <div ref={textRef} className="textLayer" />
      <div className="saved-highlights-layer" aria-hidden="true">
        {textRects.map((rect, index) => <RectOverlay key={index} rect={rect} className="saved-highlight" />)}
      </div>
      <div className="region-selection-layer" aria-hidden="true">
        {regionRect && <RectOverlay rect={regionRect} className="saved-region" />}
        {draftRect && <RectOverlay rect={draftRect} className="draft-region" />}
      </div>
      {loading && <div className="page-loading"><LoaderCircle /> Rendering page {pageNumber}</div>}
      {error && <div className="page-error">Page {pageNumber} failed to render<br /><small>{error}</small></div>}
      <span className="page-folio" aria-hidden="true">{pageNumber}</span>
    </article>
  );
}

export const PdfPage = memo(PdfPageComponent);
