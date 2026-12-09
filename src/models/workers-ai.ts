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

export interface WorkersAIBindingLike {
  run(
    model: string,
    input: Record<string, unknown>,
  ): Promise<{ response?: unknown } | string>;
}

export interface WorkersAIClientConfig {
  ai: WorkersAIBindingLike;
  model?: string;
}

function extractTextResponse(result: { response?: unknown } | string): string {
  if (typeof result === 'string') {
    return result.trim();
  }
  if (typeof result?.response === 'string') {
    return result.response.trim();
  }
  if (result?.response && typeof result.response === 'object') {
    return JSON.stringify(result.response);
  }
  return '';
}

export function createWorkersAIClient(config: WorkersAIClientConfig): ModelClient {
  const model = config.model ?? '@cf/meta/llama-3.1-8b-instruct';

  return {
    async extractRequest(input: ExtractRequestInput): Promise<ExtractedRequest> {
      const result = await config.ai.run(model, {
        messages: buildExtractionMessages(input),
        response_format: {
          type: 'json_schema',
          json_schema: EXTRACTION_JSON_SCHEMA,
        },
      });

      const rawText = extractTextResponse(result);
      let parsed: unknown = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = {};
      }
      return normalizeExtractedRequest(parsed, input.categories);
    },

    async draftReply(input: DraftReplyInput): Promise<string> {
      const result = await config.ai.run(model, {
        messages: buildReplyMessages(input),
      });
      return extractTextResponse(result);
    },
  };
}
