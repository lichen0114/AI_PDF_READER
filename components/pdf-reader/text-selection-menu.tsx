'use client';

import { Languages, MessageCircleQuestion, Sparkles, TextQuote } from 'lucide-react';

type TextSelectionMenuProps = {
  position: { x: number; y: number };
  onAction: (action: 'explain' | 'summarize' | 'translate' | 'ask') => void;
};

export function TextSelectionMenu({ position, onAction }: TextSelectionMenuProps) {
  return (
    <div className="selection-menu" style={{ left: position.x, top: position.y }} role="toolbar" aria-label="Ask AI about selected text">
      <button onClick={() => onAction('explain')}><Sparkles /> Explain</button>
      <button onClick={() => onAction('summarize')}><TextQuote /> Summarize</button>
      <button onClick={() => onAction('translate')}><Languages /> Translate</button>
      <button onClick={() => onAction('ask')}><MessageCircleQuestion /> Ask AI</button>
    </div>
  );
}
