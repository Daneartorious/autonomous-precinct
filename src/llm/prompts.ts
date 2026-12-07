import type {
  AffinityMatrix,
  AgentId,
  AgentState,
  DistrictState,
  EpisodicLedgerEntry,
  SituationSeed,
  StandingPosture,
  TacticalApproach,
  ZoneId,
} from '../types/simulation';

function formatLedger(ledger: EpisodicLedgerEntry[]): string {
  if (ledger.length === 0) return '- No major recent incidents logged.';
  return ledger
    .slice(0, 6)
    .map((entry) => `- [${entry.simTimeLabel} | ${entry.category}] ${entry.summary}`)
    .join('\n');
}

function formatAgentBrief(agent: AgentState): string {
  const skillNames = agent.skills.map((s) => `${s.name} (${s.cyberware})`).join(', ');
  return [
    `${agent.name} (${agent.callsign}, ${agent.role})`,
    `Zone: ${agent.zone} | Cortisol: ${agent.cortisol}/100 | ChromeLoad: ${agent.chromeLoad}/100 | Fatigue: ${agent.fatigue}/100 | Injured: ${agent.injured}`,
    `Personality: ${agent.personalitySummary}`,
    `Voice: ${agent.voiceStyle}`,
    `Skills: ${skillNames}`,
  ].join('\n');
}

export function buildAgentIntentMessages(params: {
  agent: AgentState;
  allAgents: Record<AgentId, AgentState>;
  affinity: AffinityMatrix;
  ledger: EpisodicLedgerEntry[];
  standingPosture: StandingPosture;
  overwatchOrder?: string;
}): Array<{ role: 'system' | 'user'; content: string }> {
  const { agent, allAgents, affinity, ledger, standingPosture, overwatchOrder } = params;
  const relations = (Object.keys(allAgents) as AgentId[])
    .filter((id) => id !== agent.id)
    .map((id) => `${allAgents[id].name}: ${affinity[agent.id][id]}`)
    .join(', ');

  return [
    {
      role: 'system',
      content: [
        'You simulate a grounded Cyberpunk 2077 NCPD MaxTac operative inside Precinct HQ.',
        'Respond in strict JSON ONLY (no prose, no markdown fences). English only.',
        'Schema: {"thought": string, "action": "MOVE_TO_ZONE"|"CALIBRATE_GEAR"|"PSY_EVAL"|"REST_LOUNGE"|"MONITOR_DECK"|"BANTER"|"CONFRONT_AGENT"|"TACTICAL_VOTE"|"BOARD_AV"|"ATTEND_MEETING", "targetZone"?: "HOLOTABLE"|"ARMORY"|"MEDBAY"|"LOUNGE"|"AV_HANGAR", "speech"?: string, "targetAgentId"?: "vance"|"nyx"|"kael"|"sora", "cortisolDelta": number (-15..15), "affinityDelta"?: number (-15..15)}',
        'Stay strictly in character. Keep speech concise (under 24 words), gritty, tactical.',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        formatAgentBrief(agent),
        `Affinity toward squad: ${relations}`,
        `Squad Standing Posture: ${standingPosture}`,
        'Recent Squad Ledger:',
        formatLedger(ledger),
        overwatchOrder
          ? `DIRECT OVERWATCH ORDER TO ${agent.name.toUpperCase()}: "${overwatchOrder}"\nDecide whether to obey, push back, or comply reluctantly based on personality and current cortisol/chromeLoad.`
          : 'Choose your next autonomous HQ intent and optional short spoken line.',
      ].join('\n\n'),
    },
  ];
}

export function buildBanterMessages(params: {
  agentA: AgentState;
  agentB: AgentState;
  zone: ZoneId;
  affinityAB: number;
  ledger: EpisodicLedgerEntry[];
}): Array<{ role: 'system' | 'user'; content: string }> {
  const { agentA, agentB, zone, affinityAB, ledger } = params;
  return [
    {
      role: 'system',
      content: [
        'You write a sharp, grounded 2-to-3 line off-duty Cyberpunk 2077 MaxTac exchange.',
        'Reference the recent Squad Ledger events rather than generic small talk.',
        'Respond in strict JSON ONLY. English only.',
        'Schema: {"topic": string, "lines": [{"speakerId": "vance"|"nyx"|"kael"|"sora", "speech": string, "thought"?: string}], "cortisolDeltas": {"vance"?: number, "nyx"?: number, "kael"?: number, "sora"?: number}, "affinityDelta": number (-12..12)}',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `Zone: ${zone} | Pairwise Affinity (${agentA.name} <-> ${agentB.name}): ${affinityAB}`,
        formatAgentBrief(agentA),
        formatAgentBrief(agentB),
        'Recent Squad Ledger:',
        formatLedger(ledger),
        'Generate 2-3 crisp lines between them reflecting their stress, chromeLoad, and history.',
      ].join('\n\n'),
    },
  ];
}

export function buildSquadMeetingMessages(params: {
  topic: string;
  initiatedBy: 'OVERWATCH' | AgentId;
  agents: Record<AgentId, AgentState>;
  affinity: AffinityMatrix;
  ledger: EpisodicLedgerEntry[];
  standingPosture: StandingPosture;
}): Array<{ role: 'system' | 'user'; content: string }> {
  const { topic, initiatedBy, agents, ledger, standingPosture } = params;
  const rosterBlock = (Object.values(agents) as AgentState[])
    .map(
      (a) =>
        `- ${a.name} (${a.id}, ${a.role}): cortisol=${a.cortisol}, chromeLoad=${a.chromeLoad}, fatigue=${a.fatigue}, injured=${a.injured}. Voice: ${a.voiceStyle}`,
    )
    .join('\n');

  return [
    {
      role: 'system',
      content: [
        'You direct a 4-operative MaxTac Holotable Briefing / Debrief in Cyberpunk 2077.',
        'Respond in strict JSON ONLY. English only.',
        'Schema: {"topic": string, "lines": [{"speakerId": "vance"|"nyx"|"kael"|"sora", "speech": string, "thought"?: string}] (3-6 lines), "recommendedPosture"?: "STANDARD_PROTOCOL"|"STRICT_NON_LETHAL"|"WEAPONS_FREE"|"NETRUN_FIRST"|"MANDATORY_PSYCH_EVAL", "cortisolDeltas": Record<AgentId, number>, "affinityShifts"?: [{"from": AgentId, "to": AgentId, "delta": number}], "ledgerSummary": string}',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `Initiated by: ${initiatedBy} | Current Standing Posture: ${standingPosture}`,
        `Meeting Directive / Topic: "${topic}"`,
        'Squad Status:\n' + rosterBlock,
        'Recent Squad Ledger:\n' + formatLedger(ledger),
        'Produce a sharp, realistic 4-to-5 line Holotable discussion with distinct voices and a concrete ledgerSummary.',
      ].join('\n\n'),
    },
  ];
}

export function buildTacticalBriefingMessages(params: {
  district: DistrictState;
  seed: SituationSeed;
  agents: Record<AgentId, AgentState>;
  standingPosture: StandingPosture;
  ledger: EpisodicLedgerEntry[];
}): Array<{ role: 'system' | 'user'; content: string }> {
  const { district, seed, agents, standingPosture, ledger } = params;
  return [
    {
      role: 'system',
      content: [
        'You direct a rapid MaxTac pre-deployment tactical briefing in the AV Hangar.',
        'Respond in strict JSON ONLY. English only.',
        'Schema: {"approach": "STEALTH_NETRUN"|"SURGICAL_BREACH"|"HEAVY_SUPPRESSION", "rationale": string, "dialogue": [{"speakerId": "vance"|"nyx"|"kael"|"sora", "speech": string}] (2-4 lines), "dissentAgentId"?: "vance"|"nyx"|"kael"|"sora"}',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `Target District: ${district.name} (Threat=${district.threatIndex}, CorpoHeat=${district.corporateHeat}, Civilians=${district.civilianDensity})`,
        `Intel: ${seed.subjectLabel} — ${seed.initialIntel}`,
        `Standing Posture: ${standingPosture}`,
        `Squad Chrome/Cortisol: Vance(${agents.vance.cortisol}/${agents.vance.chromeLoad}), Nyx(${agents.nyx.cortisol}/${agents.nyx.chromeLoad}), Kael(${agents.kael.cortisol}/${agents.kael.chromeLoad}), Sora(${agents.sora.cortisol}/${agents.sora.chromeLoad})`,
        'Recent Ledger:\n' + formatLedger(ledger),
      ].join('\n\n'),
    },
  ];
}

export function buildFieldDirectorMessages(params: {
  district: DistrictState;
  seed: SituationSeed;
  approach: TacticalApproach;
  agents: Record<AgentId, AgentState>;
  standingPosture: StandingPosture;
  overwatchDecision?: string;
}): Array<{ role: 'system' | 'user'; content: string }> {
  const { district, seed, approach, agents, standingPosture, overwatchDecision } = params;
  return [
    {
      role: 'system',
      content: [
        'You are the Emergent Field Director for a Cyberpunk 2077 MaxTac deployment.',
        'NEVER repeat a generic firefight script. Vary outcomes realistically: subjects may surrender to Sora, turn out to be a false alarm, trigger a hostage standoff, suffer cyberware meltdown, escape, or force a brutal firefight.',
        'Respond in strict JSON ONLY. English only.',
        'Allowed primitives: PERIMETER_LOCK, DE_ESCALATION_TALK, QUICKHACK_BREACH, HOSTAGE_STANDOFF, FIREFIGHT_EXCHANGE, HEAVY_BREACH, ROGUE_ACTION, CYBERWARE_MELTDOWN, SQUAD_INJURY, SUBJECT_SURRENDER, SUBJECT_ESCAPE.',
        'Allowed finalOutcome: SURRENDERED, CONTAINED_NONLETHAL, NEUTRALIZED_LETHAL, FALSE_ALARM, SUBJECT_ESCAPED, ABORTED.',
        'Schema: {"phases": [{"primitive": Primitive, "actorId": AgentId, "durationMs": 3500..7000, "radioComms": [{"speakerId": AgentId, "text": string}]}] (1-3 phases), "pauseForOverwatch": boolean, "overwatchPrompt"?: string, "overwatchChoices"?: [{"id": string, "label": string, "riskTag": "LOW"|"MEDIUM"|"HIGH"|"CRITICAL", "description": string}], "finalOutcome"?: Outcome, "ledgerSummary"?: string}',
        overwatchDecision
          ? 'This is the RESOLUTION phase after an Overwatch/Lead decision. Set pauseForOverwatch=false and MUST include finalOutcome and a concrete 1-sentence ledgerSummary.'
          : 'This is the OPENING phase. Either resolve cleanly (pauseForOverwatch=false + finalOutcome + ledgerSummary) OR escalate into a dramatic decision point (pauseForOverwatch=true + overwatchPrompt + 2-3 contextual overwatchChoices).',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `District: ${district.name} (CorpoHeat=${district.corporateHeat}, Civilians=${district.civilianDensity})`,
        `Subject: ${seed.subjectLabel} (Compliance=${seed.complianceLikelihood}, PotentialFalseAlarm=${seed.isPotentialFalseAlarm})`,
        `Intel: ${seed.initialIntel}`,
        `Chosen Approach: ${approach} | Posture: ${standingPosture}`,
        `Kael chromeLoad=${agents.kael.chromeLoad} (volatile if >=75), Nyx fatigue=${agents.nyx.fatigue}, Sora cortisol=${agents.sora.cortisol}`,
        overwatchDecision ? `OVERWATCH / LEAD DECISION EXECUTED: "${overwatchDecision}"` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
    },
  ];
}
