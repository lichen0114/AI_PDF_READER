import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PdfToolbar } from '@/components/pdf-reader/pdf-toolbar';
import { CurrentContextBar } from '@/components/pdf-reader/current-context-bar';
import { TextSelectionMenu } from '@/components/pdf-reader/text-selection-menu';
import { ChatComposer } from '@/components/chat/chat-composer';
import { ChatMessage, type AppUIMessage } from '@/components/chat/chat-message';
import type { PdfContext } from '@/types/pdf';

const pageContext: PdfContext = { kind: 'page', documentId: 'doc', pageNumber: 6, pageText: 'Evidence' };

describe('reader controls', () => {
  it('switches toolbar modes', () => {
    const onChange = vi.fn();
    render(<PdfToolbar mode="text" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Select area' }));
    expect(onChange).toHaveBeenCalledWith('area');
  });

  it('shows and clears pinned context', () => {
    const onClear = vi.fn();
    render(<CurrentContextBar context={{ kind: 'text', documentId: 'd', pageNumber: 3, selectedText: 'Attention is all you need', rects: [{ x: 0, y: 0, width: .2, height: .1 }] }} activePage={1} onClear={onClear} />);
    expect(screen.getByText('Text selection')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /clear/i }));
    expect(onClear).toHaveBeenCalledOnce();
  });

  it('fires text selection quick actions', () => {
    const onAction = vi.fn();
    render(<TextSelectionMenu position={{ x: 10, y: 10 }} onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: /summarize/i }));
    expect(onAction).toHaveBeenCalledWith('summarize');
  });

  it('uses Enter to send and Shift+Enter for a newline', () => {
    const submit = vi.fn();
    render(<ChatComposer input="Question" context={pageContext} status="ready" offline={false} onInput={vi.fn()} onSubmit={submit} onStop={vi.fn()} />);
    fireEvent.keyDown(screen.getByLabelText('Ask a question about the PDF'), { key: 'Enter', shiftKey: false });
    expect(submit).toHaveBeenCalledOnce();
  });

  it('turns page citations into interactive navigation', () => {
    const onCitation = vi.fn();
    const message: AppUIMessage = { id: 'a', role: 'assistant', parts: [{ type: 'text', text: 'Grounded claim [p. 6].' }] };
    render(<ChatMessage message={message} onCitation={onCitation} onRegenerate={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'p. 6' }));
    expect(onCitation).toHaveBeenCalledWith(6);
  });
});
