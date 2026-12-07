export type AgentId = 'vance' | 'nyx' | 'kael' | 'sora';

export type ZoneId =
  | 'HOLOTABLE'
  | 'ARMORY'
  | 'MEDBAY'
  | 'LOUNGE'
  | 'AV_HANGAR';

export type AgentAction =
  | 'MOVE_TO_ZONE'
  | 'CALIBRATE_GEAR'
  | 'PSY_EVAL'
  | 'REST_LOUNGE'
  | 'MONITOR_DECK'
  | 'BANTER'
  | 'CONFRONT_AGENT'
  | 'TACTICAL_VOTE'
  | 'BOARD_AV'
  | 'ATTEND_MEETING';

export type DistrictId =
  | 'watson_industrial'
  | 'kabuki_market'
  | 'corpo_plaza'
  | 'heywood_glen'
  | 'pacifica_edge'
  | 'westbrook';

export type IncidentStage =
  | 'IDLE'
  | 'SIGNAL_ANOMALY'
  | 'LOCAL_OVERWHELMED'
  | 'MAXTAC_AUTHORIZED'
  | 'AV_IN_TRANSIT'
  | 'FIELD_ENGAGEMENT'
  | 'RTB_AND_DEBRIEF';

export type TacticalApproach =
  | 'STEALTH_NETRUN'
  | 'SURGICAL_BREACH'
  | 'HEAVY_SUPPRESSION';

export type ChoreographyPrimitive =
  | 'PERIMETER_LOCK'
  | 'DE_ESCALATION_TALK'
  | 'QUICKHACK_BREACH'
  | 'HOSTAGE_STANDOFF'
  | 'FIREFIGHT_EXCHANGE'
  | 'HEAVY_BREACH'
  | 'ROGUE_ACTION'
  | 'CYBERWARE_MELTDOWN'
  | 'SQUAD_INJURY'
  | 'SUBJECT_SURRENDER'
  | 'SUBJECT_ESCAPE';

export type MissionOutcome =
  | 'SURRENDERED'
  | 'CONTAINED_NONLETHAL'
  | 'NEUTRALIZED_LETHAL'
  | 'FALSE_ALARM'
  | 'SUBJECT_ESCAPED'
  | 'ABORTED';

export type StandingPosture =
  | 'STANDARD_PROTOCOL'
  | 'STRICT_NON_LETHAL'
  | 'WEAPONS_FREE'
  | 'NETRUN_FIRST'
  | 'MANDATORY_PSYCH_EVAL';

export type SimSpeed = 0 | 1 | 2;
export type ActiveView = 'HQ' | 'CITY' | 'ROSTER';
export type CommsTier = 'SYSTEM' | 'TIER1_BARK' | 'TIER2_BANTER' | 'TIER3_TACTICAL' | 'OVERWATCH' | 'MEETING';

export interface OperativeSkill {
  id: string;
  name: string;
  cyberware: string;
  tag: 'TACTICAL' | 'NETRUN' | 'BREACH' | 'TRAUMA' | 'TRAIT';
  description: string;
  affectedPrimitives: ChoreographyPrimitive[];
}

export interface AgentProfile {
  id: AgentId;
  name: string;
  callsign: string;
  role: string;
  accentColor: string;
  personalitySummary: string;
  voiceStyle: string;
  conflictAxis: string;
  skills: OperativeSkill[];
}

export interface AgentState extends AgentProfile {
  zone: ZoneId;
  targetZone: ZoneId;
  action: AgentAction;
  activityProgress: number; // 0-100
  cortisol: number; // 0-100 stress
  chromeLoad: number; // 0-100 cyberpsychosis risk
  fatigue: number; // 0-100
  gearCalibration: number; // 0-100
  injured: boolean;
  cyberpsychosisAlert: boolean;
  thought: string;
  lastSpeech: string;
  lastSpeechAt: number;
  lastLlmCallAt: number;
}

export type AffinityMatrix = Record<AgentId, Record<AgentId, number>>;

export interface EpisodicLedgerEntry {
  id: string;
  timestamp: number;
  simTimeLabel: string;
  category: 'MISSION' | 'HQ_CONFLICT' | 'MEDICAL' | 'MEETING' | 'OVERWATCH';
  summary: string;
  involvedAgents: AgentId[];
  districtId?: DistrictId;
  outcome?: MissionOutcome;
}

export interface CommsMessage {
  id: string;
  timestamp: number;
  simTimeLabel: string;
  tier: CommsTier;
  speakerId: AgentId | 'OVERWATCH' | 'DISPATCH';
  speakerLabel: string;
  text: string;
  thought?: string;
  zone?: ZoneId;
  districtId?: DistrictId;
}

export interface DistrictState {
  id: DistrictId;
  name: string;
  code: string;
  threatIndex: number; // 0-100
  corporateHeat: number; // 0-100
  civilianDensity: number; // 0-100
  signatureTrait: string;
}

export interface SituationSeed {
  id: string;
  archetype: string;
  subjectLabel: string;
  initialIntel: string;
  complianceLikelihood: 'HIGH' | 'MEDIUM' | 'LOW';
  isPotentialFalseAlarm: boolean;
}

export interface OverwatchChoice {
  id: string;
  label: string;
  riskTag: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description: string;
}

export interface FieldPhase {
  primitive: ChoreographyPrimitive;
  actorId: AgentId;
  durationMs: number;
  radioComms: Array<{ speakerId: AgentId; text: string }>;
  cortisolDelta?: Partial<Record<AgentId, number>>;
  chromeLoadDelta?: Partial<Record<AgentId, number>>;
  injuryTarget?: AgentId;
}

export interface ActiveIncident {
  id: string;
  districtId: DistrictId;
  stage: IncidentStage;
  severity: number; // 1-100
  seed: SituationSeed;
  approach?: TacticalApproach;
  startedAt: number;
  etaSeconds: number;
  phases: FieldPhase[];
  currentPhaseIndex: number;
  awaitingOverwatch: boolean;
  overwatchPrompt?: string;
  overwatchChoices: OverwatchChoice[];
  overwatchDeadlineAt?: number;
  outcome?: MissionOutcome;
}

export type ProviderProfileId = 'ollama' | 'cloudPrimary' | 'cloudSecondary';

export interface ProviderProfile {
  id: ProviderProfileId;
  label: string;
  kind: 'local' | 'cloud';
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  model: string;
  discoveredModels: string[];
  lastTestStatus?: 'idle' | 'ok' | 'error';
  lastTestLatencyMs?: number;
  lastTestMessage?: string;
}

export interface ByokSettings {
  offlineMode: boolean;
  useDevProxy: boolean;
  lightProviderId: ProviderProfileId;
  tacticalProviderId: ProviderProfileId;
  profiles: Record<ProviderProfileId, ProviderProfile>;
}
