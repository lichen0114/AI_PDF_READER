'use client';

import { Bookmark, Hand, MousePointer2, ScanSearch } from 'lucide-react';
import { IconButton } from '@/components/ui/icon-button';
import type { ToolMode } from '@/types/pdf';

const tools = [
  { mode: 'pan', label: 'Pan document', icon: Hand },
  { mode: 'text', label: 'Select text', icon: MousePointer2 },
  { mode: 'area', label: 'Select area', icon: ScanSearch },
  { mode: 'bookmarks', label: 'View bookmarks', icon: Bookmark },
] as const;

export function PdfToolbar({ mode, onChange }: { mode: ToolMode; onChange: (mode: ToolMode) => void }) {
  return (
    <aside className="tool-rail" aria-label="PDF tools">
      <span className="rail-label">Tools</span>
      {tools.map(({ mode: toolMode, label, icon: Icon }) => (
        <IconButton key={toolMode} label={label} active={mode === toolMode} onClick={() => onChange(toolMode)}>
          <Icon />
        </IconButton>
      ))}
      <span className="rail-rule" />
      <span className="rail-hint">{mode === 'area' ? 'DRAG' : mode === 'text' ? 'SELECT' : 'SCROLL'}</span>
    </aside>
  );
}
