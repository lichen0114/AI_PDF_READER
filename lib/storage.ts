import type { Bookmark, PdfDocumentMeta } from '@/types/pdf';

const canUseStorage = () => typeof window !== 'undefined' && 'localStorage' in window;

export function readLocal<T>(key: string, fallback: T): T {
  if (!canUseStorage()) return fallback;
  try {
    const value = window.localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeLocal<T>(key: string, value: T): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Persistence is best-effort (private browsing and storage limits may reject writes).
  }
}

export const storageKeys = {
  theme: 'ai-pdf-reader:theme',
  sidebar: 'ai-pdf-reader:sidebar',
  lastDocument: 'ai-pdf-reader:last-document',
  bookmarks: (documentId: string) => `ai-pdf-reader:bookmarks:${documentId}`,
  chat: (documentId: string) => `ai-pdf-reader:chat:${documentId}`,
} as const;

export type PersistedDocument = Pick<PdfDocumentMeta, 'id' | 'filename' | 'pageCount' | 'fileSize'>;
export type PersistedBookmarks = Bookmark[];
