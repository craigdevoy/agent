import type {
  DraftReplyInput,
  ExtractedRequest,
  ExtractRequestInput,
  ModelClient,
} from '../types.ts';
import {
  buildExtractionMessages,
  buildReplyMessages,
  EXTRACTION_JSON_SCHEMA,
  normalizeExtractedRequest,
} from './prompts.ts';

export interface OpenAICompatibleConfig {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
}

export function createOpenAICompatibleClient(config: OpenAICompatibleConfig): ModelClient {
  const baseUrl = (config.baseUrl ?? 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = config.model ?? 'gpt-4o-mini';
  const timeoutMs = config.timeoutMs ?? 20_000;

  async function callChat(body: Record<string, unknown>): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Model API error (${response.status}): ${errorText.slice(0, 300)}`);
      }

      const data = (await response.json()) as ChatCompletionResponse;
      return data.choices?.[0]?.message?.content?.trim() ?? '';
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async extractRequest(input: ExtractRequestInput): Promise<ExtractedRequest> {
      const content = await callChat({
        model,
        temperature: 0,
        messages: buildExtractionMessages(input),
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'customer_service_request',
            strict: true,
            schema: EXTRACTION_JSON_SCHEMA,
          },
        },
      });

      let parsed: unknown = {};
      try {
        parsed = JSON.parse(content);
      } catch {
        parsed = {};
      }
      return normalizeExtractedRequest(parsed, input.categories);
    },

    async draftReply(input: DraftReplyInput): Promise<string> {
      return callChat({
        model,
        temperature: 0.2,
        messages: buildReplyMessages(input),
      });
    },
  };
}
