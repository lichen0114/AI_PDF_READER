'use client';

import { forwardRef, useImperativeHandle, useRef } from 'react';
import { CornerDownLeft, Paperclip, Square } from 'lucide-react';
import type { PdfContext } from '@/types/pdf';

export type ComposerHandle = { focus: () => void };

export const ChatComposer = forwardRef<ComposerHandle, {
  input: string;
  context: PdfContext;
  status: 'submitted' | 'streaming' | 'ready' | 'error';
  offline: boolean;
  onInput: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
}>(function ChatComposer({ input, context, status, offline, onInput, onSubmit, onStop }, ref) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(ref, () => ({ focus: () => textareaRef.current?.focus() }), []);
  const busy = status === 'submitted' || status === 'streaming';
  return (
    <div className="composer-wrap">
      <div className="composer">
        <textarea
          ref={textareaRef}
          value={input}
          rows={2}
          placeholder={context.kind === 'text' ? 'Ask about the selected passage…' : context.kind === 'region' ? 'What would you like to know about this region?' : `Ask about page ${context.pageNumber}…`}
          onChange={(event) => onInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              if (input.trim() && !busy && !offline) onSubmit();
            }
          }}
          aria-label="Ask a question about the PDF"
        />
        <div className="composer-tools">
          <button type="button" disabled title="The PDF context is attached automatically"><Paperclip /><span>Context attached</span></button>
          {busy ? (
            <button className="send-button stop-button" onClick={onStop}><Square /> Stop</button>
          ) : (
            <button className="send-button" onClick={onSubmit} disabled={!input.trim() || offline}>Send <CornerDownLeft /></button>
          )}
        </div>
      </div>
      <p className="privacy-note">Only this {context.kind === 'page' ? 'page text' : context.kind === 'text' ? 'selected text' : 'selected crop and intersecting text'} is sent—not the complete PDF.</p>
    </div>
  );
});
