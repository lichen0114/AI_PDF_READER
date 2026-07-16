'use client';

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { Bot, Eraser, MessageSquareText, RotateCcw, Sparkles, WifiOff, X } from 'lucide-react';
import { ChatComposer, type ComposerHandle } from '@/components/chat/chat-composer';
import { ChatMessage, type AppUIMessage } from '@/components/chat/chat-message';
import { ContextCard } from '@/components/chat/context-card';
import { readLocal, storageKeys, writeLocal } from '@/lib/storage';
import type { MessagePdfSnapshot, PdfContext } from '@/types/pdf';

export type AssistantPanelHandle = {
  send: (text: string, context: PdfContext) => void;
  focus: () => void;
  clear: () => void;
};

const toSnapshot = (context: PdfContext): MessagePdfSnapshot => ({
  documentId: context.documentId,
  pageNumber: context.pageNumber,
  contextKind: context.kind,
  selectedText: context.kind === 'text' ? context.selectedText : context.kind === 'region' ? context.intersectingText : undefined,
  rects: context.kind === 'text' ? context.rects : context.kind === 'region' ? [context.rect] : undefined,
  createdAt: new Date().toISOString(),
});

export const AssistantPanel = forwardRef<AssistantPanelHandle, {
  context: PdfContext;
  documentId?: string;
  collapsed: boolean;
  onCollapse: () => void;
  onCitation: (page: number, snapshot?: MessagePdfSnapshot) => void;
}>(function AssistantPanel({ context, documentId, collapsed, onCollapse, onCitation }, ref) {
  const composerRef = useRef<ComposerHandle>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const latestContextRef = useRef<PdfContext>(context);
  const contextsRef = useRef(new Map<string, PdfContext>());
  const [input, setInput] = useState('');
  const [offline, setOffline] = useState(false);
  const [hydratedFor, setHydratedFor] = useState<string>();

  latestContextRef.current = context;
  const transport = useMemo(() => new DefaultChatTransport({
    api: '/api/chat',
    prepareSendMessagesRequest: ({ messages: outgoing, body }) => ({
      body: {
        ...body,
        // Context snapshots remain local UI metadata; the server only receives conversational parts.
        messages: outgoing.map(({ id, role, parts }) => ({ id, role, parts })),
      },
    }),
  }), []);
  const { messages, sendMessage, status, stop, error, regenerate, setMessages, clearError } = useChat<AppUIMessage>({
    transport,
    experimental_throttle: 40,
  });

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);

  useEffect(() => {
    if (!documentId || hydratedFor === documentId) return;
    setMessages(readLocal<AppUIMessage[]>(storageKeys.chat(documentId), []));
    setHydratedFor(documentId);
  }, [documentId, hydratedFor, setMessages]);

  useEffect(() => {
    if (documentId && hydratedFor === documentId && status === 'ready') {
      const safeMessages = messages.slice(-40).map((message) => ({ ...message, metadata: message.metadata ? { ...message.metadata, pdfSnapshot: message.metadata.pdfSnapshot ? { ...message.metadata.pdfSnapshot, regionPreviewUrl: undefined } : undefined } : undefined }));
      writeLocal(storageKeys.chat(documentId), safeMessages);
    }
  }, [documentId, hydratedFor, messages, status]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const nearBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 140;
    if (nearBottom || status === 'submitted') element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' });
  }, [messages, status]);

  const send = (text: string, pdfContext = latestContextRef.current) => {
    const trimmed = text.trim();
    if (!trimmed || offline || status === 'streaming' || status === 'submitted') return;
    const messageId = crypto.randomUUID();
    contextsRef.current.set(messageId, structuredClone(pdfContext));
    clearError();
    void sendMessage({
      id: messageId,
      role: 'user',
      parts: [{ type: 'text', text: trimmed }],
      metadata: { pdfSnapshot: toSnapshot(pdfContext), createdAt: new Date().toISOString() },
    }, { body: { pdfContext } });
    setInput('');
  };

  const clear = () => {
    stop();
    setMessages([]);
    contextsRef.current.clear();
    if (documentId) writeLocal(storageKeys.chat(documentId), []);
  };

  useImperativeHandle(ref, () => ({ send, focus: () => composerRef.current?.focus(), clear }));

  const retry = () => {
    clearError();
    const lastUser = [...messages].reverse().find((message) => message.role === 'user');
    const originalContext = lastUser ? contextsRef.current.get(lastUser.id) : undefined;
    void regenerate({ body: { pdfContext: originalContext ?? latestContextRef.current } });
  };

  if (collapsed) {
    return <button className="chat-collapsed" onClick={onCollapse}><Bot /><span>Open AI assistant</span></button>;
  }

  return (
    <aside className="assistant-panel" aria-label="AI assistant">
      <div className="assistant-heading">
        <div><span className="assistant-orbit"><Sparkles /></span><div><h2>Reader AI</h2><p>Evidence-grounded companion</p></div></div>
        <div><button onClick={clear} title="Clear conversation" aria-label="Clear conversation"><Eraser /></button><button onClick={onCollapse} title="Collapse assistant" aria-label="Collapse assistant"><X /></button></div>
      </div>
      <ContextCard context={context} />
      <div className="chat-scroll" ref={scrollRef} aria-live="polite">
        {offline && <div className="chat-alert offline-alert"><WifiOff /> You are offline. Reading still works; AI questions will resume when you reconnect.</div>}
        {messages.length === 0 ? (
          <div className="chat-empty">
            <span><MessageSquareText /></span>
            <p className="eyebrow">Begin with the evidence</p>
            <h3>What do you want to understand?</h3>
            <p>Ask about the current page, or select text and visual regions for a more precise answer.</p>
            <div className="prompt-suggestions">
              <button onClick={() => send('Give me the key idea on this page in plain language.')}>Explain the key idea</button>
              <button onClick={() => send('Summarize the important claims and evidence on this page.')}>Summarize this page</button>
              <button onClick={() => send('What should I pay closest attention to on this page?')}>Guide my reading</button>
            </div>
          </div>
        ) : messages.map((message, index) => (
          <ChatMessage
            key={message.id}
            message={message}
            streaming={index === messages.length - 1 && message.role === 'assistant' && status === 'streaming'}
            onCitation={(page) => onCitation(page, message.metadata?.pdfSnapshot)}
            onRegenerate={retry}
          />
        ))}
        {(status === 'submitted') && <div className="thinking-state"><span /><span /><span /> Reading the supplied context…</div>}
        {error && <div className="chat-alert error-alert"><strong>AI request failed.</strong><span>{error.message}</span><button onClick={retry}><RotateCcw /> Retry</button></div>}
      </div>
      <ChatComposer ref={composerRef} input={input} context={context} status={status} offline={offline} onInput={setInput} onSubmit={() => send(input)} onStop={stop} />
    </aside>
  );
});
