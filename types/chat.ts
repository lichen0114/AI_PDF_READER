import type { MessagePdfSnapshot } from '@/types/pdf';

export type ChatMessageMetadata = {
  pdfSnapshot?: MessagePdfSnapshot;
  createdAt?: string;
};
