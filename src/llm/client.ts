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

function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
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
    const headers: Record<string, string> = {};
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
): Promise<{ ok: boolean; models: string[]; latencyMs: number; message: string }> {
  const baseUrl = normalizeBaseUrl(profile.baseUrl);
  if (!baseUrl) {
    return { ok: false, models: [], latencyMs: 0, message: 'Base URL is required' };
  }

  try {
    const res = await fetchOpenAiCompatible({
      targetUrl: `${baseUrl}/models`,
      method: 'GET',
      apiKey: profile.apiKey,
      useDevProxy,
      timeoutMs: 10_000,
    });

    if (!res.ok) {
      return {
        ok: false,
        models: [],
        latencyMs: res.latencyMs,
        message: `HTTP ${res.status}: ${res.text.slice(0, 120)}`,
      };
    }

    const json = JSON.parse(res.text) as { data?: Array<{ id?: string }> };
    const models = Array.from(
      new Set(
        (json.data ?? [])
          .map((m) => m.id?.trim())
          .filter((id): id is string => Boolean(id)),
      ),
    ).slice(0, 80);

    return {
      ok: true,
      models,
      latencyMs: res.latencyMs,
      message: `Connected (${res.latencyMs}ms) — ${models.length} models discovered`,
    };
  } catch (err) {
    return {
      ok: false,
      models: [],
      latencyMs: 0,
      message: err instanceof Error ? err.message : 'Connection failed',
    };
  }
}

export async function testProviderConnection(
  profile: ProviderProfile,
  useDevProxy: boolean,
): Promise<{ ok: boolean; latencyMs: number; message: string; models: string[] }> {
  const discovered = await discoverProviderModels(profile, useDevProxy);
  if (discovered.ok) {
    return discovered;
  }

  // Fallback ping via tiny chat completion for endpoints without /models
  const baseUrl = normalizeBaseUrl(profile.baseUrl);
  try {
    const res = await fetchOpenAiCompatible({
      targetUrl: `${baseUrl}/chat/completions`,
      method: 'POST',
      apiKey: profile.apiKey,
      useDevProxy,
      timeoutMs: 14_000,
      body: {
        model: profile.model,
        messages: [{ role: 'user', content: 'Respond with OK.' }],
        max_tokens: 8,
      },
    });

    if (!res.ok) {
      return {
        ok: false,
        latencyMs: res.latencyMs,
        message: `HTTP ${res.status}: ${res.text.slice(0, 140)}`,
        models: [],
      };
    }

    return {
      ok: true,
      latencyMs: res.latencyMs,
      message: `Chat endpoint OK (${res.latencyMs}ms)`,
      models: profile.model ? [profile.model] : [],
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: 0,
      message: err instanceof Error ? err.message : 'Connection error',
      models: [],
    };
  }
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
