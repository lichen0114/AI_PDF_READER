'use client';

import {
  ChevronDown,
  FilePlus2,
  Focus,
  Maximize2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { IconButton } from '@/components/ui/icon-button';

type PdfTopbarProps = {
  filename?: string;
  pageNumber: number;
  pageCount: number;
  scale: number;
  dark: boolean;
  sidebarOpen: boolean;
  onOpen: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitWidth: () => void;
  onToggleTheme: () => void;
  onToggleSidebar: () => void;
  onFullscreen: () => void;
  onNewChat: () => void;
};

export function PdfTopbar(props: PdfTopbarProps) {
  return (
    <header className="topbar">
      <div className="brand-lockup">
        <div className="brand-mark" aria-hidden="true"><span>A</span></div>
        <div>
          <p className="brand-name">AI PDF Reader</p>
          <p className="brand-tagline">Read closely · ask precisely</p>
        </div>
      </div>

      <div className="document-title" title={props.filename ?? 'No PDF open'}>
        <span className="document-dot" />
        <span>{props.filename ?? 'Untitled reading desk'}</span>
      </div>

      <nav className="topbar-actions" aria-label="Document controls">
        <IconButton label={props.sidebarOpen ? 'Collapse thumbnails' : 'Expand thumbnails'} onClick={props.onToggleSidebar}>
          {props.sidebarOpen ? <PanelLeftClose /> : <PanelLeftOpen />}
        </IconButton>
        <div className="page-counter" aria-label={`Page ${props.pageNumber} of ${props.pageCount || 0}`}>
          <strong>{props.pageNumber}</strong><span>/</span><span>{props.pageCount || '—'}</span>
        </div>
        <div className="control-cluster">
          <IconButton label="Zoom out" onClick={props.onZoomOut} disabled={!props.filename}><ZoomOut /></IconButton>
          <button className="zoom-readout" onClick={props.onFitWidth} title="Fit width">
            {Math.round(props.scale * 100)}% <ChevronDown aria-hidden="true" />
          </button>
          <IconButton label="Zoom in" onClick={props.onZoomIn} disabled={!props.filename}><ZoomIn /></IconButton>
          <IconButton label="Fit page width" onClick={props.onFitWidth} disabled={!props.filename}><Focus /></IconButton>
        </div>
        <IconButton label={props.dark ? 'Use light theme' : 'Use dark theme'} onClick={props.onToggleTheme}>
          {props.dark ? <Sun /> : <Moon />}
        </IconButton>
        <IconButton label="Enter full screen" onClick={props.onFullscreen}><Maximize2 /></IconButton>
        <button className="new-chat-button" onClick={props.onNewChat}><Plus /> <span>New chat</span></button>
        <button className="open-file-button" onClick={props.onOpen}><FilePlus2 /> <span>Open PDF</span></button>
      </nav>
    </header>
  );
}
