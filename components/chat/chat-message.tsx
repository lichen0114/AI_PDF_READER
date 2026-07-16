'use client';

import { useState } from 'react';
import type { UIMessage } from 'ai';
import { Check, Copy, RotateCcw, ThumbsDown, ThumbsUp } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { SnapshotCard } from '@/components/chat/context-card';
import type { ChatMessageMetadata } from '@/types/chat';

export type AppUIMessage = UIMessage<ChatMessageMetadata>;

const citationLinks = (text: string) => text.replace(/\[p\.\s*(\d+)\]/gi, '[p. $1](#pdf-page-$1)');
const messageText = (message: AppUIMessage) => message.parts.filter((part) => part.type === 'text').map((part) => part.text).join('');

export function ChatMessage({ message, streaming, onCitation, onRegenerate }: {
  message: AppUIMessage;
  streaming?: boolean;
  onCitation: (page: number) => void;
  onRegenerate: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null);
  const text = messageText(message);
  const isUser = message.role === 'user';

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <article className={`chat-message ${isUser ? 'user-message' : 'assistant-message'}`}>
      <div className="message-author"><span>{isUser ? 'You' : 'AI'}</span><small>{isUser ? 'Question' : streaming ? 'Writing…' : 'Grounded response'}</small></div>
      {isUser && message.metadata?.pdfSnapshot && <SnapshotCard snapshot={message.metadata.pdfSnapshot} />}
      <div className="message-body">
        {isUser ? <p>{text}</p> : (
          <ReactMarkdown
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[rehypeKatex]}
            components={{
              a: ({ href, children }) => {
                const match = href?.match(/^#pdf-page-(\d+)$/);
                return match ? <button className="citation" onClick={() => onCitation(Number(match[1]))}>{children}</button> : <a href={href} target="_blank" rel="noreferrer">{children}</a>;
              },
            }}
          >
            {citationLinks(text)}
          </ReactMarkdown>
        )}
        {streaming && <span className="stream-caret" aria-hidden="true" />}
      </div>
      {!isUser && !streaming && text && (
        <div className="message-actions">
          <button onClick={copy} aria-label="Copy response">{copied ? <Check /> : <Copy />}{copied ? 'Copied' : 'Copy'}</button>
          <button className={feedback === 'up' ? 'chosen' : ''} onClick={() => setFeedback('up')} aria-label="Helpful response"><ThumbsUp /></button>
          <button className={feedback === 'down' ? 'chosen' : ''} onClick={() => setFeedback('down')} aria-label="Unhelpful response"><ThumbsDown /></button>
          <button onClick={onRegenerate}><RotateCcw /> Regenerate</button>
        </div>
      )}
    </article>
  );
}
