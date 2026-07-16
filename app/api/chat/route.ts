import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
  validateUIMessages,
  type ModelMessage,
  type UIMessage,
  type UserModelMessage,
} from 'ai';
import { chatRequestSchema } from '@/lib/ai/schemas';
import { formatPdfContext } from '@/lib/ai/context-formatting';
import { PDF_ASSISTANT_SYSTEM_PROMPT } from '@/lib/ai/prompts';
import {
  AIConfigurationError,
  getChatModelConfiguration,
} from '@/lib/ai/model.server';
import type { PdfContext } from '@/types/pdf';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_BODY_BYTES = 4_000_000;
const MAX_IMAGE_DIMENSION = 2_048;

function imageDimensions(dataUrl: string): { width: number; height: number } | null {
  try {
    const bytes = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
    const isPng = bytes.length >= 24 && bytes.subarray(1, 4).toString('ascii') === 'PNG';
    return isPng ? { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) } : null;
  } catch {
    return null;
  }
}

function attachContext(messages: ModelMessage[], context: PdfContext): ModelMessage[] {
  const result = messages.map((message) => ({ ...message }));
  const userIndex = result.findLastIndex((message) => message.role === 'user');
  if (userIndex < 0) throw new Error('A user message is required.');
  const user = result[userIndex] as UserModelMessage;
  const original = typeof user.content === 'string' ? [{ type: 'text' as const, text: user.content }] : [...user.content];
  const contextParts: UserModelMessage['content'] = [
    ...original,
    { type: 'text', text: `\n\n${formatPdfContext(context)}` },
  ];
  if (context.kind === 'region') {
    contextParts.push({ type: 'image', image: context.imageDataUrl, mediaType: 'image/png' });
  } else if (context.kind === 'page' && context.pageImageDataUrl) {
    contextParts.push({ type: 'image', image: context.pageImageDataUrl, mediaType: 'image/png' });
  }
  result[userIndex] = { ...user, content: contextParts };
  return result;
}

function mockResponse(messages: UIMessage[], context: PdfContext) {
  const stream = createUIMessageStream({
    originalMessages: messages,
    async execute({ writer }) {
      const id = crypto.randomUUID();
      const answer = context.kind === 'region'
        ? `The selected region combines visual and textual evidence. Its machine-readable text was included alongside the image, so I can reason about both without receiving the full document [p. ${context.pageNumber}].`
        : context.kind === 'text'
          ? `The passage’s central idea is best understood from the selected wording and its nearby context [p. ${context.pageNumber}]. In production, configure AI_MODEL to receive a model-generated explanation.`
          : `This question is grounded only in the text from the page currently in view [p. ${context.pageNumber}]. Configure AI_MODEL to receive a model-generated answer.`;
      writer.write({ type: 'text-start', id });
      for (const word of answer.split(' ')) {
        if (word) writer.write({ type: 'text-delta', id, delta: `${word} ` });
        await new Promise((resolve) => setTimeout(resolve, 8));
      }
      writer.write({ type: 'text-end', id });
    },
  });
  return createUIMessageStreamResponse({ stream });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const contentLength = Number(request.headers.get('content-length') ?? 0);
    if (contentLength > MAX_BODY_BYTES) return Response.json({ error: 'The selected context is too large. Select a smaller area or passage.' }, { status: 413 });

    const bodyText = await request.text();
    if (new TextEncoder().encode(bodyText).byteLength > MAX_BODY_BYTES) {
      return Response.json({ error: 'The selected context is too large. Select a smaller area or passage.' }, { status: 413 });
    }
    const raw: unknown = JSON.parse(bodyText);
    const parsed = chatRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return Response.json({ error: 'The chat request or PDF context is invalid.', details: parsed.error.flatten() }, { status: 400 });
    }

    const messages = await validateUIMessages({ messages: parsed.data.messages });
    const context = parsed.data.pdfContext;
    const image = context.kind === 'region' ? context.imageDataUrl : context.kind === 'page' ? context.pageImageDataUrl : undefined;
    if (image) {
      const dimensions = imageDimensions(image);
      if (!dimensions || dimensions.width > MAX_IMAGE_DIMENSION || dimensions.height > MAX_IMAGE_DIMENSION) {
        return Response.json({ error: 'The selected image is invalid or exceeds 2048 × 2048 pixels.' }, { status: 413 });
      }
    }
    const modelConfiguration = getChatModelConfiguration();
    if (modelConfiguration.kind === 'mock') return mockResponse(messages, context);

    const modelMessages = attachContext(await convertToModelMessages(messages), context);
    const result = streamText({
      model: modelConfiguration.model,
      system: PDF_ASSISTANT_SYSTEM_PROMPT,
      messages: modelMessages,
      abortSignal: request.signal,
      maxOutputTokens: 2_000,
      providerOptions: modelConfiguration.providerOptions,
      experimental_telemetry: { isEnabled: false },
    });
    return result.toUIMessageStreamResponse({
      originalMessages: messages,
      onError: (error) => error instanceof Error && /image|vision|multimodal/i.test(error.message)
        ? 'The configured model could not process this image. Choose a vision-capable AI_MODEL.'
        : 'The AI service could not complete this request. Please try again.',
    });
  } catch (error) {
    if (request.signal.aborted) return Response.json({ error: 'Generation was cancelled.' }, { status: 499 });
    if (error instanceof SyntaxError) return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
    if (error instanceof AIConfigurationError) return Response.json({ error: error.message }, { status: 503 });
    return Response.json({ error: error instanceof Error ? error.message : 'Unexpected chat request failure.' }, { status: 500 });
  }
}
