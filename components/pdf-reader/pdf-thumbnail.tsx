'use client';

import { memo, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

function PdfThumbnailComponent({ document, pageNumber, active, bookmarked, onClick }: {
  document: PDFDocumentProxy;
  pageNumber: number;
  active: boolean;
  bookmarked: boolean;
  onClick: () => void;
}) {
  const wrapperRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(pageNumber < 5);

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible(true), { rootMargin: '300px' });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let task: RenderTask | undefined;
    let cancelled = false;
    if (!visible) return;
    void document.getPage(pageNumber).then((page) => {
      if (cancelled || !canvasRef.current) return;
      const viewport = page.getViewport({ scale: 0.2 });
      const canvas = canvasRef.current;
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      task = page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport });
      return task.promise;
    }).catch(() => undefined);
    return () => { cancelled = true; task?.cancel(); };
  }, [document, pageNumber, visible]);

  return (
    <button ref={wrapperRef} className={`thumbnail ${active ? 'is-active' : ''}`} onClick={onClick} aria-label={`Go to page ${pageNumber}`} aria-current={active ? 'page' : undefined}>
      <span className="thumbnail-paper"><canvas ref={canvasRef} />{!visible && <span className="thumbnail-skeleton" />}</span>
      <span className="thumbnail-number">{String(pageNumber).padStart(2, '0')}</span>
      {bookmarked && <span className="thumbnail-bookmark" aria-label="Bookmarked" />}
    </button>
  );
}

export const PdfThumbnail = memo(PdfThumbnailComponent);
