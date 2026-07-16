'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { Bot, FileText, LoaderCircle, X } from 'lucide-react';
import { AssistantPanel, type AssistantPanelHandle } from '@/components/chat/assistant-panel';
import { CurrentContextBar } from '@/components/pdf-reader/current-context-bar';
import { PdfSidebar } from '@/components/pdf-reader/pdf-sidebar';
import { PdfToolbar } from '@/components/pdf-reader/pdf-toolbar';
import { PdfTopbar } from '@/components/pdf-reader/pdf-topbar';
import { PdfViewport } from '@/components/pdf-reader/pdf-viewport';
import { TextSelectionMenu } from '@/components/pdf-reader/text-selection-menu';
import { extractPageText } from '@/lib/pdf/text-extraction';
import { readLocal, storageKeys, writeLocal } from '@/lib/storage';
import type { Bookmark, PdfContext, PdfDocumentMeta, ToolMode } from '@/types/pdf';

type LoadState = 'idle' | 'reading' | 'parsing' | 'ready' | 'error';

const clampScale = (value: number) => Math.min(2.5, Math.max(0.5, value));

async function documentIdFor(file: File, bytes: ArrayBuffer): Promise<string> {
  const sample = bytes.slice(0, Math.min(bytes.byteLength, 1024 * 1024));
  const digest = await crypto.subtle.digest('SHA-256', sample);
  const hash = [...new Uint8Array(digest)].slice(0, 10).map((value) => value.toString(16).padStart(2, '0')).join('');
  return `${hash}-${file.size}`;
}

export function PdfReaderShell() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const assistantRef = useRef<AssistantPanelHandle>(null);
  const textCacheRef = useRef(new Map<number, string>());
  const previousDocumentRef = useRef<PDFDocumentProxy | null>(null);
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null);
  const [meta, setMeta] = useState<PdfDocumentMeta>();
  const [loadState, setLoadState] = useState<LoadState>('idle');
  const [activePage, setActivePage] = useState(1);
  const [activeRatio, setActiveRatio] = useState(0);
  const [activePageText, setActivePageText] = useState('');
  const [scale, setScale] = useState(1);
  const [mode, setMode] = useState<ToolMode>('text');
  const [pinnedContext, setPinnedContext] = useState<PdfContext | null>(null);
  const [selectionMenu, setSelectionMenu] = useState<{ x: number; y: number }>();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [chatCollapsed, setChatCollapsed] = useState(false);
  const [dark, setDark] = useState(false);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [flashPage, setFlashPage] = useState<number | null>(null);
  const [notice, setNotice] = useState<string>();
  const [mobileTab, setMobileTab] = useState<'pdf' | 'chat'>('pdf');

  useEffect(() => {
    const savedTheme = readLocal<'light' | 'dark'>(storageKeys.theme, 'light');
    const savedSidebar = readLocal<boolean>(storageKeys.sidebar, true);
    queueMicrotask(() => {
      setDark(savedTheme === 'dark');
      setSidebarOpen(savedSidebar);
    });
  }, []);

  useEffect(() => {
    globalThis.document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    writeLocal(storageKeys.theme, dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => writeLocal(storageKeys.sidebar, sidebarOpen), [sidebarOpen]);

  useEffect(() => {
    if (!meta) return;
    writeLocal(storageKeys.lastDocument, { id: meta.id, filename: meta.filename, pageCount: meta.pageCount, fileSize: meta.fileSize });
  }, [meta]);

  useEffect(() => {
    return () => { void previousDocumentRef.current?.loadingTask.destroy(); };
  }, []);

  useEffect(() => {
    if (!pdfDocument) return;
    const cached = textCacheRef.current.get(activePage);
    if (cached !== undefined) {
      setActivePageText(cached);
      return;
    }
    let cancelled = false;
    void extractPageText(pdfDocument, activePage).then((text) => {
      if (!cancelled) {
        textCacheRef.current.set(activePage, text);
        setActivePageText(text);
      }
    }).catch(() => !cancelled && setActivePageText(''));
    return () => { cancelled = true; };
  }, [activePage, pdfDocument]);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(undefined), 5200);
  }, []);

  const openPdf = useCallback(async (file: File) => {
    if (file.type !== 'application/pdf' && !file.name.toLocaleLowerCase().endsWith('.pdf')) {
      showNotice('Choose a PDF file. Other file formats are not supported.');
      return;
    }
    if (file.size > 200 * 1024 * 1024) {
      showNotice('This PDF is larger than 200 MB. Try a smaller or optimized copy.');
      return;
    }
    setLoadState('reading');
    setNotice(undefined);
    try {
      const bytes = await file.arrayBuffer();
      const header = new TextDecoder('ascii').decode(bytes.slice(0, 5));
      if (header !== '%PDF-') throw new Error('This file does not contain a valid PDF header.');
      const id = await documentIdFor(file, bytes);
      setLoadState('parsing');
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
      const loadingTask = pdfjs.getDocument({ data: new Uint8Array(bytes) });
      const nextDocument = await loadingTask.promise;
      await previousDocumentRef.current?.loadingTask.destroy();
      previousDocumentRef.current = nextDocument;
      textCacheRef.current = new Map();
      setPdfDocument(nextDocument);
      setMeta({ id, filename: file.name.replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_').slice(0, 180), pageCount: nextDocument.numPages, fileSize: file.size });
      setBookmarks(readLocal<Bookmark[]>(storageKeys.bookmarks(id), []));
      setActivePage(1);
      setActivePageText('');
      setPinnedContext(null);
      setScale(1);
      setLoadState('ready');
      setMobileTab('pdf');
    } catch (caught) {
      setLoadState('error');
      const message = caught instanceof Error && /password/i.test(`${caught.name} ${caught.message}`)
        ? 'This PDF is password-protected. Open an unlocked copy to continue.'
        : caught instanceof Error ? caught.message : 'The PDF is invalid or corrupted.';
      showNotice(message);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [showNotice]);

  const navigateToPage = useCallback((page: number) => {
    const safePage = Math.min(meta?.pageCount ?? 1, Math.max(1, page));
    const viewport = viewportRef.current;
    const element = viewport?.querySelector<HTMLElement>(`[data-page-number="${safePage}"]`);
    if (viewport && element) {
      const top = element.offsetTop - Math.max(0, (viewport.clientHeight - element.offsetHeight) / 2);
      viewport.scrollTo({ top, behavior: 'smooth' });
    }
    setFlashPage(safePage);
    window.setTimeout(() => setFlashPage(null), 1200);
    setMobileTab('pdf');
  }, [meta?.pageCount]);

  const fitWidth = useCallback(async () => {
    if (!pdfDocument || !viewportRef.current) return;
    const page = await pdfDocument.getPage(activePage);
    const viewport = page.getViewport({ scale: 1 });
    setScale(clampScale((viewportRef.current.clientWidth - 72) / viewport.width));
  }, [activePage, pdfDocument]);

  const pageContext = useMemo<PdfContext>(() => ({
    kind: 'page', documentId: meta?.id ?? 'no-document', pageNumber: activePage, pageText: activePageText,
  }), [activePage, activePageText, meta?.id]);
  const effectiveContext = pinnedContext ?? pageContext;

  const handlePageText = useCallback((page: number, text: string) => {
    textCacheRef.current.set(page, text);
    if (page === activePage) setActivePageText((current) => current === text ? current : text);
  }, [activePage]);

  const pinText = useCallback((context: PdfContext, menu: { x: number; y: number }) => {
    setPinnedContext(context);
    setSelectionMenu(menu);
  }, []);

  const selectionAction = (action: 'explain' | 'summarize' | 'translate' | 'ask') => {
    if (!pinnedContext || pinnedContext.kind !== 'text') return;
    if (action === 'ask') {
      assistantRef.current?.focus();
      setMobileTab('chat');
    } else {
      const prompts = {
        explain: 'Explain this selected passage. Begin simply, then give the detailed mechanism.',
        summarize: 'Summarize this selected passage concisely, preserving its important claims and terminology.',
        translate: 'Translate this selected passage into the language most appropriate for my interface and explain any terms that do not translate literally.',
      } as const;
      assistantRef.current?.send(prompts[action], pinnedContext);
      setMobileTab('chat');
    }
    setSelectionMenu(undefined);
    window.getSelection()?.removeAllRanges();
  };

  const addBookmark = () => {
    if (!meta || bookmarks.some((item) => item.pageNumber === activePage)) return;
    const next = [...bookmarks, { documentId: meta.id, pageNumber: activePage, createdAt: new Date().toISOString() }].sort((a, b) => a.pageNumber - b.pageNumber);
    setBookmarks(next);
    writeLocal(storageKeys.bookmarks(meta.id), next);
  };

  const removeBookmark = (page: number) => {
    if (!meta) return;
    const next = bookmarks.filter((item) => item.pageNumber !== page);
    setBookmarks(next);
    writeLocal(storageKeys.bookmarks(meta.id), next);
  };

  return (
    <div className="reader-app">
      <input ref={fileInputRef} className="sr-only" type="file" accept="application/pdf,.pdf" onChange={(event) => event.target.files?.[0] && void openPdf(event.target.files[0])} />
      <PdfTopbar
        filename={meta?.filename} pageNumber={activePage} pageCount={meta?.pageCount ?? 0} scale={scale} dark={dark} sidebarOpen={sidebarOpen}
        onOpen={() => fileInputRef.current?.click()} onZoomIn={() => setScale((value) => clampScale(value + 0.15))} onZoomOut={() => setScale((value) => clampScale(value - 0.15))}
        onFitWidth={() => void fitWidth()} onToggleTheme={() => setDark((value) => !value)} onToggleSidebar={() => setSidebarOpen((value) => !value)}
        onFullscreen={() => globalThis.document.fullscreenElement ? void globalThis.document.exitFullscreen() : void globalThis.document.documentElement.requestFullscreen()}
        onNewChat={() => assistantRef.current?.clear()}
      />
      <div className={`reader-workspace mobile-${mobileTab}`}>
        <section className="document-workspace">
          {pdfDocument && sidebarOpen && <PdfSidebar document={pdfDocument} pageCount={meta?.pageCount ?? 0} activePage={activePage} bookmarks={bookmarks} mode={mode} onNavigate={navigateToPage} onRemoveBookmark={removeBookmark} onAddBookmark={addBookmark} />}
          <PdfToolbar mode={mode} onChange={(next) => { setMode(next); setSelectionMenu(undefined); }} />
          <div className="pdf-column">
            <PdfViewport
              document={pdfDocument} documentId={meta?.id} pageCount={meta?.pageCount ?? 0} scale={scale} mode={mode} pinnedContext={pinnedContext} flashPage={flashPage}
              onActivePage={(page, ratio) => { setActivePage((current) => current === page ? current : page); setActiveRatio(ratio); }}
              onPageText={handlePageText} onTextSelection={pinText}
              onRegionSelection={(context) => { setPinnedContext(context); setSelectionMenu(undefined); assistantRef.current?.focus(); }}
              onError={showNotice} onOpen={() => fileInputRef.current?.click()} viewportRef={viewportRef}
              onViewport={(node) => { viewportRef.current = node; }}
            />
            <CurrentContextBar context={pinnedContext} activePage={activePage} onClear={() => { setPinnedContext(null); setSelectionMenu(undefined); window.getSelection()?.removeAllRanges(); }} />
          </div>
        </section>
        <AssistantPanel ref={assistantRef} context={effectiveContext} documentId={meta?.id} collapsed={chatCollapsed} onCollapse={() => setChatCollapsed((value) => !value)} onCitation={(page, snapshot) => {
          if (snapshot?.contextKind === 'text' && snapshot.rects?.length) setPinnedContext({ kind: 'text', documentId: snapshot.documentId, pageNumber: snapshot.pageNumber, selectedText: snapshot.selectedText ?? 'Cited passage', rects: snapshot.rects });
          navigateToPage(page);
        }} />
      </div>
      {selectionMenu && <TextSelectionMenu position={selectionMenu} onAction={selectionAction} />}
      {(loadState === 'reading' || loadState === 'parsing') && <div className="loading-overlay" role="status"><LoaderCircle /><strong>{loadState === 'reading' ? 'Reading local file' : 'Parsing document structure'}</strong><span>The PDF remains in this browser.</span></div>}
      {notice && <div className="notice-toast" role="alert"><X /><span>{notice}</span><button aria-label="Dismiss error" onClick={() => setNotice(undefined)}>Dismiss</button></div>}
      <div className="sr-only" aria-live="polite">{meta && `PDF loaded: ${meta.filename}, ${meta.pageCount} pages.`} Page {activePage} in view, {Math.round(activeRatio * 100)} percent visible.</div>
      <nav className="mobile-switcher" aria-label="Mobile view">
        <button className={mobileTab === 'pdf' ? 'active' : ''} onClick={() => setMobileTab('pdf')}><FileText /> PDF</button>
        <button className={mobileTab === 'chat' ? 'active' : ''} onClick={() => { setMobileTab('chat'); setChatCollapsed(false); }}><Bot /> AI Chat</button>
      </nav>
    </div>
  );
}
