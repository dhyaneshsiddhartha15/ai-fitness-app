import Anthropic from '@anthropic-ai/sdk';
import {
  BadGatewayException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { z } from 'zod';
import { loadEnv } from '../config/env';
import { AiUsageService } from './ai-usage.service';

export type AiTier = 'plan' | 'fast';

export interface ImageInput {
  data: Buffer;
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface JsonRequest<T> {
  /** User whose daily cap is charged. Omit for system jobs (crons). */
  userId?: string;
  tier: AiTier;
  system: string;
  text: string;
  images?: ImageInput[];
  schema: z.ZodType<T>;
  /** Realistic sample response used when MOCK_AI=true. */
  mock: () => T;
  maxTokens?: number;
}

export interface TextRequest {
  userId?: string;
  tier: AiTier;
  system: string;
  messages: Anthropic.MessageParam[];
  mock: () => string;
  maxTokens?: number;
}

/** Extracts the JSON object from model text (tolerates fences or stray prose). */
export function extractJson(text: string): unknown {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) throw new SyntaxError('No JSON object found');
  return JSON.parse(cleaned.slice(start, end + 1));
}

/** Parses + validates; returns a readable error list on failure. */
export function parseWithSchema<T>(
  text: string,
  schema: z.ZodType<T>,
): { ok: true; data: T } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = extractJson(text);
  } catch (e) {
    return { ok: false, error: `Invalid JSON: ${(e as Error).message}` };
  }
  const res = schema.safeParse(raw);
  if (res.success) return { ok: true, data: res.data };
  const issues = res.error.issues
    .slice(0, 15)
    .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
    .join('; ');
  return { ok: false, error: issues };
}

/**
 * The only place the app talks to Claude. Backend-only; model names come from env
 * (CLAUDE_MODEL_PLAN / CLAUDE_MODEL_FAST). Images are sent as base64 from the upload buffer.
 * Never logs prompts, images or responses (health data).
 */
@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private client: Anthropic | null = null;

  constructor(private readonly usage: AiUsageService) {}

  get isMock(): boolean {
    return loadEnv().MOCK_AI;
  }

  private getClient(): Anthropic {
    if (!this.client)
      this.client = new Anthropic({ apiKey: loadEnv().ANTHROPIC_API_KEY, maxRetries: 2 });
    return this.client;
  }

  private model(tier: AiTier): string {
    const env = loadEnv();
    return tier === 'plan' ? env.CLAUDE_MODEL_PLAN : env.CLAUDE_MODEL_FAST;
  }

  /** Structured output: JSON validated with zod; one corrective retry on invalid output. */
  async generateJson<T>(req: JsonRequest<T>): Promise<T> {
    if (req.userId) await this.usage.consume(req.userId);
    if (this.isMock) {
      const parsed = req.schema.safeParse(req.mock());
      if (!parsed.success)
        throw new Error(`Mock data does not match schema: ${parsed.error.message}`);
      return parsed.data;
    }

    const content: Anthropic.ContentBlockParam[] = [
      ...(req.images ?? []).map((img): Anthropic.ImageBlockParam => ({
        type: 'image',
        source: { type: 'base64', media_type: img.mediaType, data: img.data.toString('base64') },
      })),
      { type: 'text', text: req.text },
    ];
    const messages: Anthropic.MessageParam[] = [{ role: 'user', content }];

    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await this.call(req.tier, req.system, messages, req.maxTokens);
      const text = textOf(response);
      const result = parseWithSchema(text, req.schema);
      if (result.ok) return result.data;
      this.logger.warn(`AI JSON invalid (attempt ${attempt + 1}, tier ${req.tier})`);
      // Corrective retry: show the model its own output and the validation errors.
      messages.push({ role: 'assistant', content: response.content });
      messages.push({
        role: 'user',
        content: `Your previous response was not valid for the schema. Problems: ${result.error}. Return ONLY the corrected JSON object.`,
      });
    }
    throw new BadGatewayException('The AI returned an invalid response. Please try again.');
  }

  async generateText(req: TextRequest): Promise<string> {
    if (req.userId) await this.usage.consume(req.userId);
    if (this.isMock) return req.mock();
    const response = await this.call(req.tier, req.system, req.messages, req.maxTokens);
    const text = textOf(response).trim();
    if (!text) throw new BadGatewayException('The AI returned an empty response.');
    return text;
  }

  private async call(
    tier: AiTier,
    system: string,
    messages: Anthropic.MessageParam[],
    maxTokens?: number,
  ): Promise<Anthropic.Message> {
    const client = this.getClient();
    try {
      let response: Anthropic.Message;
      if (tier === 'plan') {
        // Long structured output: stream to avoid HTTP timeouts, adaptive thinking for quality.
        response = await client.messages
          .stream({
            model: this.model(tier),
            max_tokens: maxTokens ?? 32_000,
            thinking: { type: 'adaptive' },
            system,
            messages,
          })
          .finalMessage();
      } else {
        response = await client.messages.create({
          model: this.model(tier),
          max_tokens: maxTokens ?? 4_000,
          system,
          messages,
        });
      }
      if (response.stop_reason === 'refusal')
        throw new UnprocessableEntityException('The AI could not help with this request.');
      return response;
    } catch (err) {
      if (err instanceof HttpException) throw err;
      if (err instanceof Anthropic.RateLimitError)
        throw new HttpException(
          'AI is busy right now. Please retry shortly.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      if (
        err instanceof Anthropic.AuthenticationError ||
        err instanceof Anthropic.PermissionDeniedError
      ) {
        this.logger.error('Anthropic authentication failed: check ANTHROPIC_API_KEY');
        throw new ServiceUnavailableException('AI is not configured.');
      }
      if (err instanceof Anthropic.BadRequestError) {
        this.logger.error(
          `Anthropic rejected the request (status ${err.status}); check CLAUDE_MODEL_* values`,
        );
        throw new BadGatewayException('AI request failed.');
      }
      if (err instanceof Anthropic.APIError) {
        this.logger.error(`Anthropic API error ${err.status}`);
        throw new BadGatewayException('AI service error. Please try again.');
      }
      if (err instanceof Anthropic.APIConnectionError)
        throw new ServiceUnavailableException('Could not reach the AI service.');
      throw err;
    }
  }
}

function textOf(message: Anthropic.Message): string {
  return message.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('');
}
