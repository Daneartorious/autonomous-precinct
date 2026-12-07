import { z } from 'zod';
import {
  AgentIntentSchema,
  BanterExchangeSchema,
  FieldDirectorSchema,
  SquadMeetingSchema,
  TacticalBriefingSchema,
  parseStructuredJson,
  type AgentIntentOutput,
  type BanterExchangeOutput,
  type FieldDirectorOutput,
  type SquadMeetingOutput,
  type TacticalBriefingOutput,
} from '../schemas/llmSchemas';
import type {
  AffinityMatrix,
  AgentId,
  AgentState,
  ByokSettings,
  DistrictState,
  EpisodicLedgerEntry,
  ProviderProfile,
  ProviderProfileId,
  SituationSeed,
  StandingPosture,
  TacticalApproach,
  ZoneId,
} from '../types/simulation';
import {
  heuristicAgentIntent,
  heuristicBanterExchange,
  heuristicFieldDirector,
  heuristicSquadMeeting,
  heuristicTacticalBriefing,
} from './heuristics';
import {
  buildAgentIntentMessages,
  buildBanterMessages,
  buildFieldDirectorMessages,
  buildSquadMeetingMessages,
  buildTacticalBriefingMessages,
} from './prompts';
import { cognitiveQueue } from './queue';

export interface LlmCallMeta {
  source: ProviderProfileId | 'offline_heuristic';
  model: string;
  latencyMs: number;
  fallbackReason?: string;
}

export interface LlmResult<T> {
  data: T;
  meta: LlmCallMeta;
}

export function normalizeBaseUrl(raw: string): string {
  let clean = raw.trim().replace(/\/+$/, '');
  // Strip accidental full endpoint paths if user pasted /chat/completions or /models
  clean = clean.replace(/\/chat\/completions$/i, '');
  clean = clean.replace(/\/models$/i, '');
  return clean.replace(/\/+$/, '');
}

function buildBaseUrlCandidates(raw: string): string[] {
  const clean = normalizeBaseUrl(raw);
  if (!clean) return [];
  const candidates = [clean];
  // If user omitted /v1 (e.g. https://router.example.com), also probe /v1 automatically
  if (!/\/v\d+(?:beta)?$/i.test(clean) && !/\/openai$/i.test(clean)) {
    candidates.push(`${clean}/v1`);
  }
  return candidates;
}

function extractModelIdsFromPayload(payload: unknown): string[] {
  if (!payload || typeof payload !== 'object') return [];

  const list: unknown[] = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as { data?: unknown[] }).data)
      ? (payload as { data: unknown[] }).data
      : Array.isArray((payload as { models?: unknown[] }).models)
        ? (payload as { models: unknown[] }).models
        : [];

  const ids: string[] = [];
  for (const item of list) {
    if (typeof item === 'string' && item.trim()) {
      ids.push(item.trim());
    } else if (item && typeof item === 'object') {
      const rec = item as { id?: unknown; name?: unknown; model?: unknown };
      const id =
        typeof rec.id === 'string'
          ? rec.id.trim()
          : typeof rec.name === 'string'
            ? rec.name.trim()
            : typeof rec.model === 'string'
              ? rec.model.trim()
              : '';
      if (id) ids.push(id);
    }
  }

  return Array.from(new Set(ids)).slice(0, 120);
}

function summarizeHttpError(status: number, text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return `HTTP ${status}`;
  if (/^<!doctype html|^<html/i.test(trimmed)) {
    return `HTTP ${status} (HTML page returned — check Base URL /v1 path)`;
  }
  try {
    const json = JSON.parse(trimmed) as { error?: string | { message?: string }; message?: string };
    const msg =
      typeof json.error === 'string'
        ? json.error
        : json.error?.message || json.message || trimmed.slice(0, 140);
    return `HTTP ${status}: ${msg}`;
  } catch {
    return `HTTP ${status}: ${trimmed.slice(0, 140)}`;
  }
}

async function fetchOpenAiCompatible(params: {
  targetUrl: string;
  method: 'GET' | 'POST';
  apiKey: string;
  body?: unknown;
  useDevProxy: boolean;
  timeoutMs?: number;
}): Promise<{ status: number; ok: boolean; text: string; latencyMs: number }> {
  const { targetUrl, method, apiKey, body, useDevProxy, timeoutMs = 28_000 } = params;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const started = performance.now();

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (apiKey.trim()) {
      headers.Authorization = `Bearer ${apiKey.trim()}`;
    }
    if (method === 'POST') {
      headers['Content-Type'] = 'application/json';
    }

    const useProxy = useDevProxy && import.meta.env.DEV;
    const fetchUrl = useProxy ? '/api/llm-proxy' : targetUrl;
    if (useProxy) {
      headers['x-target-url'] = targetUrl;
    }

    const res = await fetch(fetchUrl, {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    return {
      status: res.status,
      ok: res.ok,
      text,
      latencyMs: Math.round(performance.now() - started),
    };
  } finally {
    window.clearTimeout(timer);
  }
}

function getFallbackChain(
  byok: ByokSettings,
  preferredId: ProviderProfileId,
): ProviderProfile[] {
  const order: ProviderProfileId[] = [
    preferredId,
    ...(['cloudPrimary', 'cloudSecondary', 'ollama'] as ProviderProfileId[]).filter(
      (id) => id !== preferredId,
    ),
  ];

  return order
    .map((id) => byok.profiles[id])
    .filter((p) => {
      if (!p.enabled || !p.baseUrl.trim() || !p.model.trim()) return false;
      if (p.kind === 'cloud' && !p.apiKey.trim()) return false;
      return true;
    });
}

async function executeStructuredCall<T extends z.ZodTypeAny>(params: {
  byok: ByokSettings;
  tier: 'light' | 'tactical';
  messages: Array<{ role: 'system' | 'user'; content: string }>;
  schema: T;
  fallbackFn: () => z.infer<T>;
}): Promise<LlmResult<z.infer<T>>> {
  const { byok, tier, messages, schema, fallbackFn } = params;

  if (byok.offlineMode) {
    return {
      data: fallbackFn(),
      meta: { source: 'offline_heuristic', model: 'heuristic-v1', latencyMs: 1 },
    };
  }

  const preferredId = tier === 'light' ? byok.lightProviderId : byok.tacticalProviderId;
  const candidates = getFallbackChain(byok, preferredId);

  if (candidates.length === 0) {
    return {
      data: fallbackFn(),
      meta: {
        source: 'offline_heuristic',
        model: 'heuristic-v1',
        latencyMs: 1,
        fallbackReason: 'No enabled provider profile with valid URL/model/API key',
      },
    };
  }

  let lastError = 'All providers failed';

  for (const profile of candidates) {
    const lane = profile.kind === 'local' ? 'local' : 'cloud';
    try {
      const result = await cognitiveQueue.enqueue(lane, async () => {
        const endpoint = `${normalizeBaseUrl(profile.baseUrl)}/chat/completions`;
        const response = await fetchOpenAiCompatible({
          targetUrl: endpoint,
          method: 'POST',
          apiKey: profile.apiKey,
          useDevProxy: byok.useDevProxy,
          body: {
            model: profile.model,
            messages,
            temperature: tier === 'light' ? 0.75 : 0.65,
            max_tokens: tier === 'light' ? 320 : 620,
          },
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.text.slice(0, 140)}`);
        }

        const payload = JSON.parse(response.text) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = payload.choices?.[0]?.message?.content ?? '';
        const parsed = parseStructuredJson(content, schema);
        if (!parsed.ok) {
          throw new Error(parsed.error);
        }

        return {
          data: parsed.data,
          meta: {
            source: profile.id,
            model: profile.model,
            latencyMs: response.latencyMs,
          } satisfies LlmCallMeta,
        };
      });

      return result;
    } catch (err) {
      lastError = `${profile.label}: ${err instanceof Error ? err.message : 'Request failed'}`;
    }
  }

  return {
    data: fallbackFn(),
    meta: {
      source: 'offline_heuristic',
      model: 'heuristic-v1',
      latencyMs: 1,
      fallbackReason: lastError,
    },
  };
}

export async function discoverProviderModels(
  profile: ProviderProfile,
  useDevProxy: boolean,
): Promise<{
  ok: boolean;
  models: string[];
  latencyMs: number;
  message: string;
  resolvedBaseUrl?: string;
}> {
  const candidates = buildBaseUrlCandidates(profile.baseUrl);
  if (candidates.length === 0) {
    return { ok: false, models: [], latencyMs: 0, message: 'Base URL is required' };
  }

  let lastError = 'Connection failed';
  let lastLatency = 0;

  for (const baseUrl of candidates) {
    try {
      const res = await fetchOpenAiCompatible({
        targetUrl: `${baseUrl}/models`,
        method: 'GET',
        apiKey: profile.apiKey,
        useDevProxy,
        timeoutMs: 12_000,
      });
      lastLatency = res.latencyMs;

      if (!res.ok) {
        lastError = summarizeHttpError(res.status, res.text);
        continue;
      }

      if (/^<!doctype html|^<html/i.test(res.text.trim())) {
        lastError = `HTML returned at ${baseUrl}/models`;
        continue;
      }

      let json: unknown;
      try {
        json = JSON.parse(res.text);
      } catch {
        lastError = `Invalid JSON response from ${baseUrl}/models`;
        continue;
      }

      const models = extractModelIdsFromPayload(json);
      return {
        ok: true,
        models,
        latencyMs: res.latencyMs,
        resolvedBaseUrl: baseUrl,
        message: `Connected (${res.latencyMs}ms) — ${models.length} models loaded`,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Connection failed';
    }
  }

  // Fallback for local Ollama native /api/tags endpoint
  if (profile.kind === 'local') {
    const ollamaRoot = normalizeBaseUrl(profile.baseUrl).replace(/\/v1$/i, '');
    try {
      const res = await fetchOpenAiCompatible({
        targetUrl: `${ollamaRoot}/api/tags`,
        method: 'GET',
        apiKey: '',
        useDevProxy,
        timeoutMs: 8_000,
      });
      if (res.ok) {
        const json = JSON.parse(res.text) as unknown;
        const models = extractModelIdsFromPayload(json);
        return {
          ok: true,
          models,
          latencyMs: res.latencyMs,
          resolvedBaseUrl: `${ollamaRoot}/v1`,
          message: `Ollama connected (${res.latencyMs}ms) — ${models.length} local models`,
        };
      }
    } catch {
      // Keep original error
    }
  }

  return {
    ok: false,
    models: [],
    latencyMs: lastLatency,
    message: lastError,
  };
}

export async function testProviderConnection(
  profile: ProviderProfile,
  useDevProxy: boolean,
): Promise<{
  ok: boolean;
  latencyMs: number;
  message: string;
  models: string[];
  resolvedBaseUrl?: string;
}> {
  const discovered = await discoverProviderModels(profile, useDevProxy);
  if (discovered.ok) {
    return discovered;
  }

  // Fallback ping via tiny chat completion for endpoints without /models
  const candidates = buildBaseUrlCandidates(profile.baseUrl);
  let lastError = discovered.message;
  let lastLatency = discovered.latencyMs;

  for (const baseUrl of candidates) {
    try {
      const res = await fetchOpenAiCompatible({
        targetUrl: `${baseUrl}/chat/completions`,
        method: 'POST',
        apiKey: profile.apiKey,
        useDevProxy,
        timeoutMs: 14_000,
        body: {
          model: profile.model || 'gpt-4o-mini',
          messages: [{ role: 'user', content: 'Respond with OK.' }],
          max_tokens: 8,
        },
      });
      lastLatency = res.latencyMs;

      if (!res.ok) {
        lastError = summarizeHttpError(res.status, res.text);
        continue;
      }

      return {
        ok: true,
        latencyMs: res.latencyMs,
        resolvedBaseUrl: baseUrl,
        message: `Chat endpoint OK (${res.latencyMs}ms)`,
        models: profile.model ? [profile.model] : [],
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Connection error';
    }
  }

  return {
    ok: false,
    latencyMs: lastLatency,
    message: lastError,
    models: [],
  };
}

export function requestAgentIntent(params: {
  byok: ByokSettings;
  agent: AgentState;
  allAgents: Record<AgentId, AgentState>;
  affinity: AffinityMatrix;
  ledger: EpisodicLedgerEntry[];
  standingPosture: StandingPosture;
  overwatchOrder?: string;
}): Promise<LlmResult<AgentIntentOutput>> {
  return executeStructuredCall({
    byok: params.byok,
    tier: 'light',
    messages: buildAgentIntentMessages(params),
    schema: AgentIntentSchema,
    fallbackFn: () =>
      heuristicAgentIntent({
        agent: params.agent,
        standingPosture: params.standingPosture,
        overwatchOrder: params.overwatchOrder,
      }),
  });
}

export function requestBanterExchange(params: {
  byok: ByokSettings;
  agentA: AgentState;
  agentB: AgentState;
  zone: ZoneId;
  affinityAB: number;
  ledger: EpisodicLedgerEntry[];
}): Promise<LlmResult<BanterExchangeOutput>> {
  return executeStructuredCall({
    byok: params.byok,
    tier: 'light',
    messages: buildBanterMessages(params),
    schema: BanterExchangeSchema,
    fallbackFn: () => heuristicBanterExchange(params),
  });
}

export function requestSquadMeeting(params: {
  byok: ByokSettings;
  topic: string;
  initiatedBy: 'OVERWATCH' | AgentId;
  agents: Record<AgentId, AgentState>;
  affinity: AffinityMatrix;
  ledger: EpisodicLedgerEntry[];
  standingPosture: StandingPosture;
}): Promise<LlmResult<SquadMeetingOutput>> {
  return executeStructuredCall({
    byok: params.byok,
    tier: 'tactical',
    messages: buildSquadMeetingMessages(params),
    schema: SquadMeetingSchema,
    fallbackFn: () =>
      heuristicSquadMeeting({
        topic: params.topic,
        agents: params.agents,
        ledger: params.ledger,
      }),
  });
}

export function requestTacticalBriefing(params: {
  byok: ByokSettings;
  district: DistrictState;
  seed: SituationSeed;
  agents: Record<AgentId, AgentState>;
  standingPosture: StandingPosture;
  ledger: EpisodicLedgerEntry[];
}): Promise<LlmResult<TacticalBriefingOutput>> {
  return executeStructuredCall({
    byok: params.byok,
    tier: 'tactical',
    messages: buildTacticalBriefingMessages(params),
    schema: TacticalBriefingSchema,
    fallbackFn: () =>
      heuristicTacticalBriefing({
        district: params.district,
        seed: params.seed,
        standingPosture: params.standingPosture,
      }),
  });
}

export function requestFieldDirector(params: {
  byok: ByokSettings;
  district: DistrictState;
  seed: SituationSeed;
  approach: TacticalApproach;
  agents: Record<AgentId, AgentState>;
  standingPosture: StandingPosture;
  overwatchDecision?: string;
}): Promise<LlmResult<FieldDirectorOutput>> {
  return executeStructuredCall({
    byok: params.byok,
    tier: 'tactical',
    messages: buildFieldDirectorMessages(params),
    schema: FieldDirectorSchema,
    fallbackFn: () => heuristicFieldDirector(params),
  });
}
