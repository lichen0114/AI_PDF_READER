export type ToolMode = 'pan' | 'text' | 'area' | 'bookmarks';

export type NormalizedRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type ActivePageState = {
  pageNumber: number;
  visibleRatio: number;
};

export type PagePdfContext = {
  kind: 'page';
  documentId: string;
  pageNumber: number;
  pageText: string;
  pageImageDataUrl?: string;
};

export type TextPdfContext = {
  kind: 'text';
  documentId: string;
  pageNumber: number;
  selectedText: string;
  surroundingText?: string;
  rects: NormalizedRect[];
};

export type RegionPdfContext = {
  kind: 'region';
  documentId: string;
  pageNumber: number;
  rect: NormalizedRect;
  intersectingText?: string;
  imageDataUrl: string;
};

export type PdfContext = PagePdfContext | TextPdfContext | RegionPdfContext;

export type MessagePdfSnapshot = {
  documentId: string;
  pageNumber: number;
  contextKind: PdfContext['kind'];
  selectedText?: string;
  rects?: NormalizedRect[];
  regionPreviewUrl?: string;
  createdAt: string;
};

export type PdfDocumentMeta = {
  id: string;
  filename: string;
  pageCount: number;
  fileSize: number;
};

export type SelectionMenuState = {
  x: number;
  y: number;
};

export type Bookmark = {
  documentId: string;
  pageNumber: number;
  createdAt: string;
};
