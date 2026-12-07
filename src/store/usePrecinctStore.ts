import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { tacticalAudio } from '../audio/synth';
import { INITIAL_DISTRICTS } from '../data/districts';
import {
  INITIAL_AFFINITY_MATRIX,
  INITIAL_AGENTS,
  INITIAL_EPISODIC_LEDGER,
} from '../data/roster';
import type {
  ActiveIncident,
  ActiveView,
  AffinityMatrix,
  AgentAction,
  AgentId,
  AgentState,
  ByokSettings,
  CommsMessage,
  CommsTier,
  DistrictId,
  DistrictState,
  EpisodicLedgerEntry,
  ProviderProfile,
  ProviderProfileId,
  SimSpeed,
  StandingPosture,
  ZoneId,
} from '../types/simulation';

const MAX_LEDGER_ENTRIES = 8;
const MAX_COMMS_MESSAGES = 120;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Math.round(value)));

export function formatSimClock(simMinutes: number): string {
  const total = ((Math.floor(simMinutes) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const DEFAULT_BYOK_SETTINGS: ByokSettings = {
  offlineMode: true,
  useDevProxy: true,
  lightProviderId: 'ollama',
  tacticalProviderId: 'cloudPrimary',
  profiles: {
    ollama: {
      id: 'ollama',
      label: 'Local Ollama (GPU)',
      kind: 'local',
      enabled: true,
      baseUrl: 'http://127.0.0.1:11434/v1',
      apiKey: 'ollama',
      model: 'gemma3:4b',
      discoveredModels: ['gemma3:4b'],
      lastTestStatus: 'idle',
    },
    cloudPrimary: {
      id: 'cloudPrimary',
      label: 'Third-Party API #1 (Primary)',
      kind: 'cloud',
      enabled: false,
      baseUrl: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o-mini',
      discoveredModels: [],
      lastTestStatus: 'idle',
    },
    cloudSecondary: {
      id: 'cloudSecondary',
      label: 'Third-Party API #2 (Secondary)',
      kind: 'cloud',
      enabled: false,
      baseUrl: 'https://openrouter.ai/api/v1',
      apiKey: '',
      model: 'openai/gpt-4o-mini',
      discoveredModels: [],
      lastTestStatus: 'idle',
    },
  },
};

function cloneInitialAgents(): Record<AgentId, AgentState> {
  return structuredClone(INITIAL_AGENTS);
}

function cloneInitialAffinity(): AffinityMatrix {
  return structuredClone(INITIAL_AFFINITY_MATRIX);
}

function cloneInitialDistricts(): Record<DistrictId, DistrictState> {
  return structuredClone(INITIAL_DISTRICTS);
}

export interface PrecinctStore {
  // Simulation clock & view controls
  simMinutes: number;
  simSpeed: SimSpeed;
  activeView: ActiveView;
  selectedAgentId: AgentId | null;
  audioMuted: boolean;
  byokDrawerOpen: boolean;

  // Core simulation state
  agents: Record<AgentId, AgentState>;
  affinityMatrix: AffinityMatrix;
  ledger: EpisodicLedgerEntry[];
  standingPosture: StandingPosture;
  districts: Record<DistrictId, DistrictState>;
  activeIncident: ActiveIncident | null;
  comms: CommsMessage[];
  queueInFlight: number;
  queuePending: number;

  // BYOK Multi-Provider settings
  byok: ByokSettings;

  // Actions
  setSimSpeed: (speed: SimSpeed) => void;
  setActiveView: (view: ActiveView) => void;
  setSelectedAgentId: (id: AgentId | null) => void;
  toggleAudioMuted: () => void;
  setByokDrawerOpen: (open: boolean) => void;
  advanceSimMinutes: (delta: number) => void;

  // Agent & psychology mutations
  updateAgent: (id: AgentId, patch: Partial<AgentState>) => void;
  applyAgentDeltas: (
    id: AgentId,
    deltas: {
      cortisol?: number;
      chromeLoad?: number;
      fatigue?: number;
      gearCalibration?: number;
      injured?: boolean;
    },
  ) => void;
  applyAgentIntent: (
    id: AgentId,
    intent: {
      thought: string;
      action: AgentAction;
      targetZone?: ZoneId;
      speech?: string;
      targetAgentId?: AgentId;
      cortisolDelta?: number;
      affinityDelta?: number;
    },
  ) => void;
  shiftAffinity: (from: AgentId, to: AgentId, delta: number, symmetric?: boolean) => void;

  // Ledger, posture, comms, districts, incidents
  addLedgerEntry: (entry: Omit<EpisodicLedgerEntry, 'id' | 'timestamp' | 'simTimeLabel'>) => void;
  setStandingPosture: (posture: StandingPosture) => void;
  pushComms: (msg: {
    tier: CommsTier;
    speakerId: AgentId | 'OVERWATCH' | 'DISPATCH';
    speakerLabel: string;
    text: string;
    thought?: string;
    zone?: ZoneId;
    districtId?: DistrictId;
  }) => void;
  updateDistrict: (id: DistrictId, patch: Partial<DistrictState>) => void;
  setActiveIncident: (incident: ActiveIncident | null) => void;
  setQueueStats: (inFlight: number, pending: number) => void;

  // BYOK actions
  updateByok: (patch: Partial<Omit<ByokSettings, 'profiles'>>) => void;
  updateProviderProfile: (id: ProviderProfileId, patch: Partial<ProviderProfile>) => void;

  // Reset simulation (keeps BYOK credentials intact)
  resetSimulation: () => void;
}

export const usePrecinctStore = create<PrecinctStore>()(
  persist(
    (set, get) => ({
      simMinutes: 22 * 60, // 22:00 Night City
      simSpeed: 1,
      activeView: 'HQ',
      selectedAgentId: 'vance',
      audioMuted: false,
      byokDrawerOpen: false,

      agents: cloneInitialAgents(),
      affinityMatrix: cloneInitialAffinity(),
      ledger: [...INITIAL_EPISODIC_LEDGER],
      standingPosture: 'STANDARD_PROTOCOL',
      districts: cloneInitialDistricts(),
      activeIncident: null,
      comms: [
        {
          id: 'comms-boot-1',
          timestamp: Date.now(),
          simTimeLabel: '22:00',
          tier: 'SYSTEM',
          speakerId: 'DISPATCH',
          speakerLabel: 'NCPD // DISPATCH',
          text: 'MAXTAC OVERWATCH link established. Precinct telemetry live. 4 operatives on rotation.',
        },
      ],
      queueInFlight: 0,
      queuePending: 0,

      byok: structuredClone(DEFAULT_BYOK_SETTINGS),

      setSimSpeed: (simSpeed) => set({ simSpeed }),
      setActiveView: (activeView) => set({ activeView }),
      setSelectedAgentId: (selectedAgentId) => set({ selectedAgentId }),
      toggleAudioMuted: () => set((s) => ({ audioMuted: !s.audioMuted })),
      setByokDrawerOpen: (byokDrawerOpen) => set({ byokDrawerOpen }),
      advanceSimMinutes: (delta) => set((s) => ({ simMinutes: s.simMinutes + delta })),

      updateAgent: (id, patch) =>
        set((s) => {
          const prev = s.agents[id];
          const nextChrome = clamp(patch.chromeLoad ?? prev.chromeLoad, 0, 100);
          return {
            agents: {
              ...s.agents,
              [id]: {
                ...prev,
                ...patch,
                cortisol: clamp(patch.cortisol ?? prev.cortisol, 0, 100),
                chromeLoad: nextChrome,
                fatigue: clamp(patch.fatigue ?? prev.fatigue, 0, 100),
                gearCalibration: clamp(patch.gearCalibration ?? prev.gearCalibration, 0, 100),
                cyberpsychosisAlert: nextChrome >= 90,
              },
            },
          };
        }),

      applyAgentDeltas: (id, deltas) =>
        set((s) => {
          const prev = s.agents[id];
          const nextChrome = clamp(prev.chromeLoad + (deltas.chromeLoad ?? 0), 0, 100);
          return {
            agents: {
              ...s.agents,
              [id]: {
                ...prev,
                cortisol: clamp(prev.cortisol + (deltas.cortisol ?? 0), 0, 100),
                chromeLoad: nextChrome,
                fatigue: clamp(prev.fatigue + (deltas.fatigue ?? 0), 0, 100),
                gearCalibration: clamp(
                  prev.gearCalibration + (deltas.gearCalibration ?? 0),
                  0,
                  100,
                ),
                injured: deltas.injured ?? prev.injured,
                cyberpsychosisAlert: nextChrome >= 90,
              },
            },
          };
        }),

      applyAgentIntent: (id, intent) => {
        const state = get();
        const prev = state.agents[id];
        const nextZone = intent.targetZone ?? prev.targetZone;
        const now = Date.now();

        state.updateAgent(id, {
          thought: intent.thought,
          action: intent.action,
          targetZone: nextZone,
          zone: nextZone, // Milestone 2 A* will animate movement from zone -> targetZone
          cortisol: prev.cortisol + (intent.cortisolDelta ?? 0),
          lastSpeech: intent.speech ?? prev.lastSpeech,
          lastSpeechAt: intent.speech ? now : prev.lastSpeechAt,
          lastLlmCallAt: now,
        });

        if (intent.targetAgentId && intent.affinityDelta) {
          state.shiftAffinity(id, intent.targetAgentId, intent.affinityDelta, false);
        }

        if (intent.speech) {
          state.pushComms({
            tier: 'TIER2_BANTER',
            speakerId: id,
            speakerLabel: `${prev.name.toUpperCase()} // ${prev.callsign}`,
            text: intent.speech,
            thought: intent.thought,
            zone: nextZone,
          });
        }
      },

      shiftAffinity: (from, to, delta, symmetric = true) =>
        set((s) => {
          if (from === to || delta === 0) return s;
          const next: AffinityMatrix = {
            ...s.affinityMatrix,
            [from]: {
              ...s.affinityMatrix[from],
              [to]: clamp(s.affinityMatrix[from][to] + delta, -100, 100),
            },
          };
          if (symmetric) {
            next[to] = {
              ...s.affinityMatrix[to],
              [from]: clamp(s.affinityMatrix[to][from] + Math.round(delta * 0.75), -100, 100),
            };
          }
          return { affinityMatrix: next };
        }),

      addLedgerEntry: (entry) =>
        set((s) => {
          const nextEntry: EpisodicLedgerEntry = {
            ...entry,
            id: `ledger-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            timestamp: Date.now(),
            simTimeLabel: formatSimClock(s.simMinutes),
          };
          return {
            ledger: [nextEntry, ...s.ledger].slice(0, MAX_LEDGER_ENTRIES),
          };
        }),

      setStandingPosture: (standingPosture) => set({ standingPosture }),

      pushComms: (msg) => {
        const muted = get().audioMuted;
        if (msg.tier !== 'SYSTEM') {
          tacticalAudio.playRadioSquelch(muted);
        }
        set((s) => {
          const entry: CommsMessage = {
            ...msg,
            id: `comms-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
            timestamp: Date.now(),
            simTimeLabel: formatSimClock(s.simMinutes),
          };
          return {
            comms: [entry, ...s.comms].slice(0, MAX_COMMS_MESSAGES),
          };
        });
      },

      updateDistrict: (id, patch) =>
        set((s) => {
          const prev = s.districts[id];
          return {
            districts: {
              ...s.districts,
              [id]: {
                ...prev,
                ...patch,
                threatIndex: clamp(patch.threatIndex ?? prev.threatIndex, 0, 100),
                corporateHeat: clamp(patch.corporateHeat ?? prev.corporateHeat, 0, 100),
                civilianDensity: clamp(patch.civilianDensity ?? prev.civilianDensity, 0, 100),
              },
            },
          };
        }),

      setActiveIncident: (activeIncident) => set({ activeIncident }),
      setQueueStats: (queueInFlight, queuePending) => set({ queueInFlight, queuePending }),

      updateByok: (patch) =>
        set((s) => ({
          byok: {
            ...s.byok,
            ...patch,
          },
        })),

      updateProviderProfile: (id, patch) =>
        set((s) => ({
          byok: {
            ...s.byok,
            profiles: {
              ...s.byok.profiles,
              [id]: {
                ...s.byok.profiles[id],
                ...patch,
              },
            },
          },
        })),

      resetSimulation: () =>
        set((s) => ({
          simMinutes: 22 * 60,
          simSpeed: 1,
          activeView: 'HQ',
          selectedAgentId: 'vance',
          agents: cloneInitialAgents(),
          affinityMatrix: cloneInitialAffinity(),
          ledger: [...INITIAL_EPISODIC_LEDGER],
          standingPosture: 'STANDARD_PROTOCOL',
          districts: cloneInitialDistricts(),
          activeIncident: null,
          comms: [
            {
              id: `comms-reset-${Date.now()}`,
              timestamp: Date.now(),
              simTimeLabel: '22:00',
              tier: 'SYSTEM',
              speakerId: 'DISPATCH',
              speakerLabel: 'NCPD // DISPATCH',
              text: 'Simulation state reset. Precinct telemetry re-initialized.',
            },
          ],
          byok: s.byok,
        })),
    }),
    {
      name: 'maxtac_overwatch_state_v1',
      partialize: (state) => ({
        simMinutes: state.simMinutes,
        agents: state.agents,
        affinityMatrix: state.affinityMatrix,
        ledger: state.ledger,
        standingPosture: state.standingPosture,
        districts: state.districts,
        byok: state.byok,
        audioMuted: state.audioMuted,
      }),
    },
  ),
);
