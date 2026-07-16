import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

let AIConfigurationError: typeof import('@/lib/ai/model.server').AIConfigurationError;
let DEFAULT_GOOGLE_MODEL: typeof import('@/lib/ai/model.server').DEFAULT_GOOGLE_MODEL;
let getChatModelConfiguration: typeof import('@/lib/ai/model.server').getChatModelConfiguration;

beforeAll(async () => {
  ({
    AIConfigurationError,
    DEFAULT_GOOGLE_MODEL,
    getChatModelConfiguration,
  } = await import('@/lib/ai/model.server'));
});

describe('chat model configuration', () => {
  it('uses mock mode without creating a Google model', () => {
    expect(getChatModelConfiguration({ AI_MODEL: 'mock' })).toEqual({ kind: 'mock' });
    expect(getChatModelConfiguration({})).toEqual({ kind: 'mock' });
  });

  it('creates a direct Google model for every non-mock AI_MODEL', () => {
    const configuration = getChatModelConfiguration({
      AI_MODEL: DEFAULT_GOOGLE_MODEL,
      GOOGLE_GENERATIVE_AI_API_KEY: 'test-only-key',
    });

    expect(configuration.kind).toBe('google');
    if (configuration.kind !== 'google') throw new Error('Expected Google configuration.');
    expect(configuration.model.provider).toBe('google.generative-ai');
    expect(configuration.model.modelId).toBe(DEFAULT_GOOGLE_MODEL);
    expect(configuration.providerOptions).toEqual({
      google: { thinkingConfig: { thinkingLevel: 'minimal' } },
    });
  });

  it('reports a safe configuration error when the Google key is absent', () => {
    const environment = {
      AI_MODEL: DEFAULT_GOOGLE_MODEL,
      GOOGLE_GENERATIVE_AI_API_KEY: '',
    };

    expect(() => getChatModelConfiguration(environment)).toThrow(AIConfigurationError);
    expect(() => getChatModelConfiguration(environment)).toThrow(
      'Google Generative AI is not configured. Set GOOGLE_GENERATIVE_AI_API_KEY on the server.',
    );
    try {
      getChatModelConfiguration(environment);
    } catch (error) {
      expect(String(error)).not.toContain(DEFAULT_GOOGLE_MODEL);
      expect(String(error)).not.toContain('test-only-key');
    }
  });
});
