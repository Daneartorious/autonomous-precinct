import { z } from 'zod';

export const AgentIdEnum = z.enum(['vance', 'nyx', 'kael', 'sora']);

export const ZoneEnum = z.enum([
  'HOLOTABLE',
  'ARMORY',
  'MEDBAY',
  'LOUNGE',
  'AV_HANGAR',
]);

export const AgentActionEnum = z.enum([
  'MOVE_TO_ZONE',
  'CALIBRATE_GEAR',
  'PSY_EVAL',
  'REST_LOUNGE',
  'MONITOR_DECK',
  'BANTER',
  'CONFRONT_AGENT',
  'TACTICAL_VOTE',
  'BOARD_AV',
  'ATTEND_MEETING',
]);

export const StandingPostureEnum = z.enum([
  'STANDARD_PROTOCOL',
  'STRICT_NON_LETHAL',
  'WEAPONS_FREE',
  'NETRUN_FIRST',
  'MANDATORY_PSYCH_EVAL',
]);

export const TacticalApproachEnum = z.enum([
  'STEALTH_NETRUN',
  'SURGICAL_BREACH',
  'HEAVY_SUPPRESSION',
]);

export const ChoreographyPrimitiveEnum = z.enum([
  'PERIMETER_LOCK',
  'DE_ESCALATION_TALK',
  'QUICKHACK_BREACH',
  'HOSTAGE_STANDOFF',
  'FIREFIGHT_EXCHANGE',
  'HEAVY_BREACH',
  'ROGUE_ACTION',
  'CYBERWARE_MELTDOWN',
  'SQUAD_INJURY',
  'SUBJECT_SURRENDER',
  'SUBJECT_ESCAPE',
]);

export const MissionOutcomeEnum = z.enum([
  'SURRENDERED',
  'CONTAINED_NONLETHAL',
  'NEUTRALIZED_LETHAL',
  'FALSE_ALARM',
  'SUBJECT_ESCAPED',
  'ABORTED',
]);

/**
 * Tier 2 — Individual HQ Decision & Direct Overwatch Order Response
 */
export const AgentIntentSchema = z.object({
  thought: z.string().min(1).max(260),
  action: AgentActionEnum,
  targetZone: ZoneEnum.optional(),
  speech: z.string().max(240).optional(),
  targetAgentId: AgentIdEnum.optional(),
  cortisolDelta: z.number().min(-25).max(25).default(0),
  affinityDelta: z.number().min(-20).max(20).optional(),
});
export type AgentIntentOutput = z.infer<typeof AgentIntentSchema>;

/**
 * Tier 2 — Single-Call Multi-Turn Proximity Banter (2–3 lines)
 */
export const BanterExchangeSchema = z.object({
  topic: z.string().min(1).max(120),
  lines: z
    .array(
      z.object({
        speakerId: AgentIdEnum,
        speech: z.string().min(1).max(220),
        thought: z.string().max(180).optional(),
      }),
    )
    .min(2)
    .max(3),
  cortisolDeltas: z
    .record(AgentIdEnum, z.number().min(-15).max(15))
    .default({}),
  affinityDelta: z.number().min(-15).max(15).default(0),
});
export type BanterExchangeOutput = z.infer<typeof BanterExchangeSchema>;

/**
 * Tier 2/3 — Holotable Squad Meeting / Overwatch Directive / Post-Op Debrief
 */
export const SquadMeetingSchema = z.object({
  topic: z.string().min(1).max(140),
  lines: z
    .array(
      z.object({
        speakerId: AgentIdEnum,
        speech: z.string().min(1).max(240),
        thought: z.string().max(180).optional(),
      }),
    )
    .min(3)
    .max(6),
  recommendedPosture: StandingPostureEnum.optional(),
  cortisolDeltas: z
    .record(AgentIdEnum, z.number().min(-15).max(15))
    .default({}),
  affinityShifts: z
    .array(
      z.object({
        from: AgentIdEnum,
        to: AgentIdEnum,
        delta: z.number().min(-15).max(15),
      }),
    )
    .optional(),
  ledgerSummary: z.string().max(220).optional(),
});
export type SquadMeetingOutput = z.infer<typeof SquadMeetingSchema>;

/**
 * Tier 3 — Pre-Deployment Tactical Briefing
 */
export const TacticalBriefingSchema = z.object({
  approach: TacticalApproachEnum,
  rationale: z.string().min(1).max(220),
  dialogue: z
    .array(
      z.object({
        speakerId: AgentIdEnum,
        speech: z.string().min(1).max(220),
      }),
    )
    .min(2)
    .max(4),
  dissentAgentId: AgentIdEnum.optional(),
});
export type TacticalBriefingOutput = z.infer<typeof TacticalBriefingSchema>;

/**
 * Tier 3 — Emergent Field Director (Dynamic Choreography + Contextual Overwatch Choices)
 */
export const FieldDirectorSchema = z.object({
  phases: z
    .array(
      z.object({
        primitive: ChoreographyPrimitiveEnum,
        actorId: AgentIdEnum,
        durationMs: z.number().min(2500).max(9000).default(4500),
        radioComms: z
          .array(
            z.object({
              speakerId: AgentIdEnum,
              text: z.string().min(1).max(200),
            }),
          )
          .min(1)
          .max(2),
        cortisolDelta: z
          .record(AgentIdEnum, z.number().min(-15).max(25))
          .optional(),
        chromeLoadDelta: z
          .record(AgentIdEnum, z.number().min(-10).max(25))
          .optional(),
        injuryTarget: AgentIdEnum.optional(),
      }),
    )
    .min(1)
    .max(4),
  pauseForOverwatch: z.boolean().default(false),
  overwatchPrompt: z.string().max(200).optional(),
  overwatchChoices: z
    .array(
      z.object({
        id: z.string().min(1).max(40),
        label: z.string().min(1).max(60),
        riskTag: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
        description: z.string().min(1).max(140),
      }),
    )
    .max(3)
    .optional(),
  finalOutcome: MissionOutcomeEnum.optional(),
  ledgerSummary: z.string().max(240).optional(),
});
export type FieldDirectorOutput = z.infer<typeof FieldDirectorSchema>;

/**
 * Tolerant JSON extractor for third-party & local models that wrap JSON in markdown fences or prose.
 */
export function extractRawJsonObject(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }
  return candidate.slice(firstBrace, lastBrace + 1);
}

export function parseStructuredJson<T extends z.ZodTypeAny>(
  rawText: string,
  schema: T,
): { ok: true; data: z.infer<T> } | { ok: false; error: string } {
  const jsonSlice = extractRawJsonObject(rawText);
  if (!jsonSlice) {
    return { ok: false, error: 'No JSON object found in model output' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonSlice);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON syntax: ${err instanceof Error ? err.message : 'parse error'}`,
    };
  }

  const result = schema.safeParse(parsed);
  if (!result.success) {
    const issueSummary = result.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
      .join('; ');
    return { ok: false, error: `Zod validation failed: ${issueSummary}` };
  }

  return { ok: true, data: result.data };
}
