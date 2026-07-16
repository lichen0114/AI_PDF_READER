'use client';

import { Bookmark, Plus, Trash2 } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { PdfThumbnail } from '@/components/pdf-reader/pdf-thumbnail';
import type { Bookmark as BookmarkType, ToolMode } from '@/types/pdf';

export function PdfSidebar({ document, pageCount, activePage, bookmarks, mode, onNavigate, onRemoveBookmark, onAddBookmark }: {
  document: PDFDocumentProxy;
  pageCount: number;
  activePage: number;
  bookmarks: BookmarkType[];
  mode: ToolMode;
  onNavigate: (page: number) => void;
  onRemoveBookmark: (page: number) => void;
  onAddBookmark: () => void;
}) {
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1);
  if (mode === 'bookmarks') {
    return (
      <aside className="page-sidebar bookmark-list" aria-label="Bookmarked pages">
        <div className="sidebar-heading"><span>Bookmarks</span><strong>{bookmarks.length}</strong></div>
        <button className="add-bookmark" onClick={onAddBookmark}><Plus /> Bookmark current page</button>
        {bookmarks.length === 0 ? <p className="bookmark-empty"><Bookmark />No pages saved yet.</p> : bookmarks.map((bookmark) => (
          <div className="bookmark-row" key={bookmark.pageNumber}>
            <button onClick={() => onNavigate(bookmark.pageNumber)}><span>PAGE</span>{bookmark.pageNumber}</button>
            <button aria-label={`Remove bookmark on page ${bookmark.pageNumber}`} onClick={() => onRemoveBookmark(bookmark.pageNumber)}><Trash2 /></button>
          </div>
        ))}
      </aside>
    );
  }
  return (
    <aside className="page-sidebar" aria-label="Page thumbnails">
      <div className="sidebar-heading"><span>Pages</span><strong>{pageCount}</strong></div>
      <div className="thumbnail-scroll">
        {pages.map((pageNumber) => (
          <PdfThumbnail key={pageNumber} document={document} pageNumber={pageNumber} active={activePage === pageNumber} bookmarked={bookmarks.some((item) => item.pageNumber === pageNumber)} onClick={() => onNavigate(pageNumber)} />
        ))}
      </div>
    </aside>
  );
}
