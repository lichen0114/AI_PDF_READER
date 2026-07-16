# AI PDF Reader

AI PDF Reader is a local-first document workspace built with Next.js, strict TypeScript, PDF.js, the Vercel AI SDK, and Tailwind CSS. It renders the PDF entirely in the browser and sends only the context attached to a question: current-page text, a selected passage, or a cropped visual region plus intersecting text.

## Features

- Local PDF upload with file validation and clear invalid/password-protected PDF errors
- Virtualized high-DPI PDF canvas rendering and selectable PDF.js text layers
- Lazy page thumbnails, center-based active-page tracking, zoom, fit width, full screen, and hand panning
- Persistent normalized text highlights and area selections that survive zoom changes
- Text quick actions for explain, summarize, translate, and custom questions
- PNG region cropping from the rendered canvas with intersecting text extraction
- Streaming contextual chat with Markdown, GFM, KaTeX, code blocks, stop/retry/regenerate, feedback, copy, errors, and offline state
- Interactive `[p. N]` citations that return to and flash the source page
- Per-message immutable PDF context snapshots
- Local theme, sidebar, chat, document metadata, and per-document bookmark persistence
- Responsive desktop workspace plus mobile PDF/chat switcher
- Deterministic mock AI mode for local development and CI

## Setup

Requirements: Node.js 22+ and npm 10+.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`, choose a PDF, then select text or draw over a page region.

No environment variables are required for the built-in mock stream. To call Gemini directly through Vercel AI SDK's official Google provider, set these server-only values in `.env.local` (and in your deployment environment):

```env
AI_MODEL=gemini-3.1-flash-lite
GOOGLE_GENERATIVE_AI_API_KEY=your-gemini-api-key
```

The API route uses `@ai-sdk/google` to call the Gemini API directly; Vercel AI Gateway is not required. `gemini-3.1-flash-lite` accepts both text and image input, and the route requests its `minimal` thinking level for low latency. Keep the key only in `.env.local` or your deployment's encrypted environment settings. Neither the key nor model configuration is sent to the browser.

## Architecture

```text
Browser-only PDF                                       Server-only AI
┌───────────────────────────────┐                     ┌──────────────────────┐
│ File → PDF.js worker          │                     │ Zod request limits  │
│  ├─ lazy canvas pages         │                     │ UI message validate │
│  ├─ selectable text layers    │                     │ context delimiter   │
│  ├─ cached page text          │   chosen context    │ prompt-injection    │
│  ├─ lazy thumbnails           │ ──────────────────► │ defense              │
│  └─ normalized selections     │                     │ Gemini API stream    │
└───────────────────────────────┘                     └──────────────────────┘
```

The application is feature-oriented:

- `app/api/chat/route.ts` validates requests, attaches one clearly delimited context block and an optional image part, and streams the model response.
- `components/pdf-reader/` owns upload, rendering, viewport geometry, tools, selection, navigation, thumbnails, bookmarks, and the context bar.
- `components/chat/` owns AI SDK chat state, immutable message snapshots, safe Markdown/KaTeX rendering, citations, and composer states.
- `lib/pdf/` contains framework-independent active-page, coordinate, crop, text-cache, and context utilities.
- `lib/ai/` contains Zod contracts, grounding format, and the prompt-injection-resistant system prompt.
- `types/` contains the discriminated PDF context and persistence contracts.

### Context lifecycle

Pinned text → pinned region → current page is the priority order. A question snapshots the effective context at submit time; subsequent scrolling cannot mutate that message. Region crops are sent once in `pdfContext` and are deliberately stripped from outgoing message metadata to avoid duplicated base64 payloads.

### Privacy and storage

The full PDF is not uploaded or persisted. PDF bytes are transferred only to the in-browser PDF.js worker. Local storage contains small document metadata, preferences, bookmarks, and chat messages. Region image data is not stored in chat history. Server telemetry is disabled for model calls and the route does not log supplied PDF content.

### Safety limits

- 4 MB maximum chat request body
- 60,000 characters of page text
- 20,000 characters of selected/intersecting text
- 3 MB base64 image field and 2048 × 2048 server-side image dimension limit
- 1600-pixel maximum client crop dimension
- Maximum 80 chat messages per request
- PDF contents are marked as untrusted source material in the system prompt

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
```

Unit tests cover coordinate normalization, rectangle intersection, crop conversion, page mapping, active-page selection, context priority, formatting, and Zod limits. Component tests cover tool modes, context clearing, selection actions, composer keyboard behavior, and citations. The Chromium E2E creates a PDF in memory and verifies upload, rendering, scroll-driven active pages, thumbnail navigation, text context requests, area image requests, streaming mock responses, citation return, context clearing, and page-only fallback without a paid API key.

## Current limitations

- Multi-page text selections are intentionally rejected with a user-facing message.
- A selected region is replaced by drawing again; draggable resize handles are not included in this first release.
- Scanned pages without machine-readable text require an area selection; automatic OCR and automatic full-page screenshots are not enabled.
- Conversations are local to one browser and are not synchronized across devices.
- Password entry is not implemented; users need an unlocked PDF copy.
- Page-level citations are model-authored and constrained by the supplied context; there is no full-document retrieval index in this context-only MVP.

## Recommended production improvements

Add optional OCR, a user-approved document retrieval index for cross-page questions, encrypted account sync, resumable server streams, provider capability checks before image submission, crop resize handles, visual regression coverage across more PDF encodings, and observability that records operational metrics without PDF content.
