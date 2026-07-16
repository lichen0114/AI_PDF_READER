import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { POST } from '@/app/api/chat/route';

afterEach(() => vi.unstubAllEnvs());

describe('chat route model configuration', () => {
  it('returns a safe 503 when a real model is selected without a Google key', async () => {
    vi.stubEnv('AI_MODEL', 'gemini-3.1-flash-lite');
    vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', '');

    const response = await POST(new Request('http://localhost/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        messages: [{ id: 'user-1', role: 'user', parts: [{ type: 'text', text: 'Explain this.' }] }],
        pdfContext: {
          kind: 'text',
          documentId: 'test-document',
          pageNumber: 2,
          selectedText: 'A bounded passage.',
          rects: [{ x: 0.1, y: 0.1, width: 0.2, height: 0.1 }],
        },
      }),
    }));

    expect(response.status).toBe(503);
    const body = await response.json() as { error: string };
    expect(body.error).toBe(
      'Google Generative AI is not configured. Set GOOGLE_GENERATIVE_AI_API_KEY on the server.',
    );
    expect(JSON.stringify(body)).not.toContain('gemini-3.1-flash-lite');
  });
});
