import 'server-only';

import {
  createGoogleGenerativeAI,
  type GoogleLanguageModelOptions,
} from '@ai-sdk/google';

export const DEFAULT_GOOGLE_MODEL = 'gemini-3.1-flash-lite';

export const GOOGLE_PROVIDER_OPTIONS = {
  google: {
    thinkingConfig: {
      thinkingLevel: 'minimal',
    },
  } satisfies GoogleLanguageModelOptions,
};

export class AIConfigurationError extends Error {
  constructor() {
    super('Google Generative AI is not configured. Set GOOGLE_GENERATIVE_AI_API_KEY on the server.');
    this.name = 'AIConfigurationError';
  }
}

type ModelEnvironment = Record<string, string | undefined>;

export function getChatModelConfiguration(environment: ModelEnvironment = process.env) {
  const modelId = environment.AI_MODEL?.trim() || 'mock';
  if (modelId === 'mock') return { kind: 'mock' as const };

  const apiKey = environment.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  if (!apiKey) throw new AIConfigurationError();

  const google = createGoogleGenerativeAI({ apiKey });
  return {
    kind: 'google' as const,
    model: google(modelId),
    providerOptions: GOOGLE_PROVIDER_OPTIONS,
  };
}
