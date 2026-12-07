import { tacticalAudio } from '../audio/synth';
import { pickRandomSituationSeed, SITUATION_SEEDS } from '../data/districts';
import {
  requestAgentIntent,
  requestBanterExchange,
  requestFieldDirector,
  requestSquadMeeting,
  requestTacticalBriefing,
} from '../llm/client';
import { usePrecinctStore } from '../store/usePrecinctStore';
import type {
  ActiveIncident,
  AgentId,
  DistrictId,
  FieldPhase,
  MissionOutcome,
} from '../types/simulation';
import { kinematicsEngine } from './kinematics';

const AGENT_IDS: AgentId[] = ['vance', 'nyx', 'kael', 'sora'];
const DISTRICT_IDS: DistrictId[] = [
  'watson_industrial',
  'kabuki_market',
  'corpo_plaza',
  'heywood_glen',
  'pacifica_edge',
  'westbrook',
];

class CognitiveSimulationEngine {
  private timerId: number | null = null;
  private lastTickAt = Date.now();
  private stageElapsedSec = 0;
  private phaseElapsedMs = 0;
  private lastBanterAt = 0;
  private lastIntentAt = 0;
  private lastAutoIncidentAt = Date.now();
  private lastPsychosisFlareAt = 0;

  private briefingPending = false;
  private fieldCallPending = false;
  private banterPending = false;
  private intentPending = false;
  private emittedPhaseCommsIndex = -1;

  start(): void {
    if (this.timerId !== null) return;
    this.lastTickAt = Date.now();
    this.timerId = window.setInterval(() => {
      void this.tick();
    }, 500);
  }

  stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  reset(): void {
    this.stageElapsedSec = 0;
    this.phaseElapsedMs = 0;
    this.briefingPending = false;
    this.fieldCallPending = false;
    this.banterPending = false;
    this.intentPending = false;
    this.emittedPhaseCommsIndex = -1;
    this.lastAutoIncidentAt = Date.now();
  }

  /**
   * Director Trigger: Spawn a City Incident in a specific district immediately.
   * When fastTrack=true, skips escalation & transit delays to drop straight into 3D Sat-Link combat.
   */
  spawnCityIncident(
    districtId: DistrictId,
    severity = 78,
    archetype?: string,
    fastTrack = false,
  ): void {
    const store = usePrecinctStore.getState();
    if (store.activeIncident) return;

    const district = store.districts[districtId];
    const matchedSeed = archetype
      ? SITUATION_SEEDS.find((s) => s.archetype === archetype)
      : undefined;
    const seed = matchedSeed
      ? { ...matchedSeed, id: `seed-${Date.now()}-${Math.floor(Math.random() * 1000)}` }
      : pickRandomSituationSeed();

    store.updateDistrict(districtId, {
      threatIndex: Math.max(district.threatIndex, severity),
    });

    tacticalAudio.playDispatchChime(store.audioMuted, fastTrack);

    const incident: ActiveIncident = {
      id: `inc-${Date.now()}`,
      districtId,
      stage: fastTrack ? 'AV_IN_TRANSIT' : 'SIGNAL_ANOMALY',
      severity,
      seed,
      approach: fastTrack ? 'SURGICAL_BREACH' : undefined,
      startedAt: Date.now(),
      etaSeconds: fastTrack ? 1 : 0,
      phases: [],
      currentPhaseIndex: 0,
      awaitingOverwatch: false,
      overwatchChoices: [],
    };

    this.stageElapsedSec = fastTrack ? 6.0 : 0;
    this.phaseElapsedMs = 0;
    this.emittedPhaseCommsIndex = -1;
    this.briefingPending = false;
    this.fieldCallPending = false;
    this.lastAutoIncidentAt = Date.now();

    store.setActiveIncident(incident);
    if (fastTrack) {
      kinematicsEngine.sealAvDoorsForTakeoff();
      kinematicsEngine.setAvIncidentState('IN_TRANSIT', districtId, 0.85);
      store.pushComms({
        tier: 'OVERWATCH',
        speakerId: 'OVERWATCH',
        speakerLabel: 'OVERWATCH // FAST-TRACK DROP',
        text: `Priority hot-drop authorized in ${district.name}: ${seed.subjectLabel}. AV-551 descending to Sat-Link sector.`,
        districtId,
      });
    } else {
      store.pushComms({
        tier: 'TIER3_TACTICAL',
        speakerId: 'nyx',
        speakerLabel: 'NYX // MAX-02',
        text: `Signal anomaly in ${district.name} (${district.code}): ${seed.subjectLabel}. Scrubbing NCPD feeds now.`,
        districtId,
      });
      kinematicsEngine.showBubble('nyx', `Anomaly ping in ${district.name}!`, 6000);
    }
  }

  /**
   * Director Trigger: Override wait and authorize immediate MaxTac deployment.
   */
  overrideAuthorizeNow(): void {
    const store = usePrecinctStore.getState();
    const inc = store.activeIncident;
    if (!inc) return;
    if (inc.stage !== 'SIGNAL_ANOMALY' && inc.stage !== 'LOCAL_OVERWHELMED') return;

    // Penalize stress if squad is fatigued during forced override
    const avgFatigue =
      AGENT_IDS.reduce((sum, id) => sum + store.agents[id].fatigue, 0) / AGENT_IDS.length;
    if (avgFatigue >= 55) {
      for (const id of AGENT_IDS) {
        store.applyAgentDeltas(id, { cortisol: 7 });
      }
      store.pushComms({
        tier: 'OVERWATCH',
        speakerId: 'sora',
        speakerLabel: 'SORA // MAX-04',
        text: 'Overwatch override logged—squad fatigue is elevated. Expect elevated cortisol in the field.',
      });
    } else {
      store.pushComms({
        tier: 'OVERWATCH',
        speakerId: 'OVERWATCH',
        speakerLabel: 'OVERWATCH // AUTHORIZATION',
        text: `Priority deployment override issued for ${store.districts[inc.districtId].name}. All units to AV Hangar.`,
        districtId: inc.districtId,
      });
    }

    this.enterMaxTacAuthorized(inc);
  }

  /**
   * Director Trigger: Force immediate squad recall & abort active deployment.
   */
  forceSquadRecall(): void {
    const store = usePrecinctStore.getState();
    const inc = store.activeIncident;
    if (!inc) return;

    const district = store.districts[inc.districtId];
    store.pushComms({
      tier: 'OVERWATCH',
      speakerId: 'OVERWATCH',
      speakerLabel: 'OVERWATCH // RECALL',
      text: `ABORT ORDER: Immediate MaxTac extraction from ${district.name}. Return to HQ Hangar.`,
      districtId: inc.districtId,
    });

    this.concludeFieldEngagement(
      inc,
      'ABORTED',
      `${district.name}: Overwatch ordered emergency recall before neutralization; threat remains active.`,
    );
  }

  /**
   * Director / Autonomous Resolution of a Contextual Overwatch Decision Point.
   */
  async submitOverwatchDecision(choiceLabel: string, byOverwatch = true): Promise<void> {
    const store = usePrecinctStore.getState();
    const inc = store.activeIncident;
    if (!inc || !inc.awaitingOverwatch || this.fieldCallPending) return;

    this.fieldCallPending = true;
    store.setActiveIncident({
      ...inc,
      awaitingOverwatch: false,
      overwatchChoices: [],
      overwatchPrompt: undefined,
      overwatchDeadlineAt: undefined,
    });

    store.pushComms({
      tier: byOverwatch ? 'OVERWATCH' : 'TIER3_TACTICAL',
      speakerId: byOverwatch ? 'OVERWATCH' : 'vance',
      speakerLabel: byOverwatch ? 'OVERWATCH // DIRECTIVE' : 'VANCE // AUTONOMOUS CALL',
      text: `Executing directive: "${choiceLabel}"`,
      districtId: inc.districtId,
    });

    const latest = usePrecinctStore.getState();
    const res = await requestFieldDirector({
      byok: latest.byok,
      district: latest.districts[inc.districtId],
      seed: inc.seed,
      approach: inc.approach ?? 'SURGICAL_BREACH',
      agents: latest.agents,
      standingPosture: latest.standingPosture,
      overwatchDecision: choiceLabel,
    });

    this.fieldCallPending = false;
    const currentInc = usePrecinctStore.getState().activeIncident;
    if (!currentInc || currentInc.id !== inc.id || currentInc.stage !== 'FIELD_ENGAGEMENT') {
      return;
    }

    const appendedPhases = [...currentInc.phases, ...res.data.phases];
    const nextIndex = currentInc.phases.length;
    this.phaseElapsedMs = 0;
    this.emittedPhaseCommsIndex = nextIndex - 1;

    usePrecinctStore.getState().setActiveIncident({
      ...currentInc,
      phases: appendedPhases,
      currentPhaseIndex: nextIndex,
      outcome: res.data.finalOutcome ?? 'CONTAINED_NONLETHAL',
      overwatchPrompt: res.data.ledgerSummary,
    });
  }

  private async tick(): Promise<void> {
    const now = Date.now();
    const rawDtSec = Math.min((now - this.lastTickAt) / 1000, 1.5);
    this.lastTickAt = now;

    const store = usePrecinctStore.getState();
    if (store.simSpeed === 0) return;

    const dtSec = rawDtSec * store.simSpeed;

    // 1. Subtle Night City district threat drift
    this.stepDistrictDrift(dtSec);

    // 2. Check HQ Cyberpsychosis Flare-Up (chromeLoad >= 90)
    this.checkCyberpsychosisFlare(now);

    // 3. Active Incident Escalation Pipeline
    if (store.activeIncident) {
      await this.stepIncidentPipeline(dtSec, now);
      return;
    }

    // 4. Calm HQ Autonomous Cognitive Loop (Proximity Banter, Autonomous Intent, Auto-Incident)
    await this.stepCalmHqCognition(now);
  }

  private stepDistrictDrift(dtSec: number): void {
    if (Math.random() > dtSec * 0.28) return;
    const store = usePrecinctStore.getState();
    const id = DISTRICT_IDS[Math.floor(Math.random() * DISTRICT_IDS.length)];
    const d = store.districts[id];
    const drift = Math.floor(Math.random() * 5) - 2; // -2..+2
    if (drift !== 0) {
      store.updateDistrict(id, {
        threatIndex: Math.max(12, Math.min(92, d.threatIndex + drift)),
      });
    }
  }

  private checkCyberpsychosisFlare(now: number): void {
    const store = usePrecinctStore.getState();
    if (store.activeIncident) return;
    if (now - this.lastPsychosisFlareAt < 35_000) return;

    const flared = AGENT_IDS.find((id) => store.agents[id].chromeLoad >= 90);
    if (!flared) return;

    this.lastPsychosisFlareAt = now;
    const target = store.agents[flared];
    store.pushComms({
      tier: 'SYSTEM',
      speakerId: 'DISPATCH',
      speakerLabel: 'MEDBAY // PSYCHOSIS ALERT',
      text: `${target.name.toUpperCase()} (${target.callsign}) crossed 90% chromeLoad! Sora invoking Medical Grounding Authority.`,
      zone: target.zone,
    });

    kinematicsEngine.commandAgentToZone('sora', target.zone, `${target.name}, stand down—sedative incoming.`);
    kinematicsEngine.showBubble(flared, 'Get that hypo away from me—my chrome is fine!', 6500);
    store.applyAgentDeltas(flared, { chromeLoad: -16, cortisol: 8 });
    store.shiftAffinity(flared, 'sora', -5, false);
    store.addLedgerEntry({
      category: 'MEDICAL',
      summary: `Precinct HQ: ${target.name} hit cyberpsychosis redline (${target.chromeLoad}% chromeLoad); Sora intervened to stabilize their neural dampener.`,
      involvedAgents: [flared, 'sora'],
    });
  }

  private async stepCalmHqCognition(now: number): Promise<void> {
    const store = usePrecinctStore.getState();

    // A) Auto-trigger Tier 2 Proximity Banter when 2 operatives share a zone
    if (!this.banterPending && now - this.lastBanterAt > 24_000) {
      const pair = this.findSameZonePair();
      if (pair) {
        this.banterPending = true;
        this.lastBanterAt = now;
        try {
          const [idA, idB] = pair;
          const a = store.agents[idA];
          const b = store.agents[idB];
          const res = await requestBanterExchange({
            byok: store.byok,
            agentA: a,
            agentB: b,
            zone: a.zone,
            affinityAB: store.affinityMatrix[idA][idB],
            ledger: store.ledger,
          });

          res.data.lines.forEach((line, idx) => {
            window.setTimeout(() => {
              const live = usePrecinctStore.getState();
              const sp = live.agents[line.speakerId];
              kinematicsEngine.showBubble(line.speakerId, line.speech, 5800);
              live.pushComms({
                tier: 'TIER2_BANTER',
                speakerId: line.speakerId,
                speakerLabel: `${sp.name.toUpperCase()} // ${sp.callsign}`,
                text: line.speech,
                thought: line.thought,
                zone: a.zone,
              });
            }, idx * 2500);
          });

          for (const [id, delta] of Object.entries(res.data.cortisolDeltas)) {
            if (typeof delta === 'number') {
              usePrecinctStore.getState().applyAgentDeltas(id as AgentId, { cortisol: delta });
            }
          }
          if (res.data.affinityDelta !== 0) {
            usePrecinctStore.getState().shiftAffinity(idA, idB, res.data.affinityDelta, true);
          }
        } finally {
          this.banterPending = false;
        }
        return;
      }
    }

    // B) Periodic Autonomous HQ Intent Decision (LLM / Heuristic decides next zone & thought)
    if (!this.intentPending && now - this.lastIntentAt > 19_000) {
      this.intentPending = true;
      this.lastIntentAt = now;
      try {
        const chosenId = AGENT_IDS[Math.floor(Math.random() * AGENT_IDS.length)];
        const live = usePrecinctStore.getState();
        const res = await requestAgentIntent({
          byok: live.byok,
          agent: live.agents[chosenId],
          allAgents: live.agents,
          affinity: live.affinityMatrix,
          ledger: live.ledger,
          standingPosture: live.standingPosture,
        });
        live.applyAgentIntent(chosenId, res.data);
        if (res.data.targetZone) {
          kinematicsEngine.commandAgentToZone(chosenId, res.data.targetZone, res.data.speech);
        } else if (res.data.speech) {
          kinematicsEngine.showBubble(chosenId, res.data.speech);
        }
      } finally {
        this.intentPending = false;
      }
      return;
    }

    // C) Periodic Autonomous Night City Incident Spawn (~every 55s of calm HQ)
    if (now - this.lastAutoIncidentAt > 55_000) {
      const hottest = [...DISTRICT_IDS].sort(
        (a, b) => store.districts[b].threatIndex - store.districts[a].threatIndex,
      )[0];
      this.spawnCityIncident(hottest, Math.max(68, store.districts[hottest].threatIndex + 18));
    }
  }

  private findSameZonePair(): [AgentId, AgentId] | null {
    const store = usePrecinctStore.getState();
    for (let i = 0; i < AGENT_IDS.length; i++) {
      for (let j = i + 1; j < AGENT_IDS.length; j++) {
        const a = AGENT_IDS[i];
        const b = AGENT_IDS[j];
        if (
          store.agents[a].zone === store.agents[b].zone &&
          !kinematicsEngine.agents[a].isMoving &&
          !kinematicsEngine.agents[b].isMoving
        ) {
          return [a, b];
        }
      }
    }
    return null;
  }

  private enterMaxTacAuthorized(inc: ActiveIncident): void {
    const store = usePrecinctStore.getState();
    const district = store.districts[inc.districtId];
    this.stageElapsedSec = 0;
    this.briefingPending = true;

    store.setActiveIncident({
      ...inc,
      stage: 'MAXTAC_AUTHORIZED',
    });

    // Squad physically rushes to AV Hangar in 3D HQ
    kinematicsEngine.summonSquadToHangar();
    tacticalAudio.playDispatchChime(store.audioMuted, true);

    store.pushComms({
      tier: 'SYSTEM',
      speakerId: 'DISPATCH',
      speakerLabel: 'NCPD // MAXTAC AUTHORIZED',
      text: `CODE RED in ${district.name}. MaxTac deployment greenlit—squad boarding AV-01 for Tactical Briefing.`,
      districtId: inc.districtId,
    });

    void requestTacticalBriefing({
      byok: store.byok,
      district,
      seed: inc.seed,
      agents: store.agents,
      standingPosture: store.standingPosture,
      ledger: store.ledger,
    }).then((res) => {
      this.briefingPending = false;
      const live = usePrecinctStore.getState();
      if (!live.activeIncident || live.activeIncident.id !== inc.id) return;

      live.setActiveIncident({
        ...live.activeIncident,
        approach: res.data.approach,
      });

      res.data.dialogue.forEach((line, idx) => {
        window.setTimeout(() => {
          const s = usePrecinctStore.getState();
          const sp = s.agents[line.speakerId];
          kinematicsEngine.showBubble(line.speakerId, line.speech, 5000);
          s.pushComms({
            tier: 'TIER3_TACTICAL',
            speakerId: line.speakerId,
            speakerLabel: `${sp.name.toUpperCase()} // BRIEFING`,
            text: line.speech,
            districtId: inc.districtId,
          });
        }, idx * 1800);
      });
    });
  }

  private async stepIncidentPipeline(dtSec: number, now: number): Promise<void> {
    const store = usePrecinctStore.getState();
    const inc = store.activeIncident;
    if (!inc) return;

    const district = store.districts[inc.districtId];
    this.stageElapsedSec += dtSec;

    switch (inc.stage) {
      case 'SIGNAL_ANOMALY': {
        if (this.stageElapsedSec >= 5.5) {
          this.stageElapsedSec = 0;
          store.updateDistrict(inc.districtId, { threatIndex: district.threatIndex + 12 });
          store.setActiveIncident({ ...inc, stage: 'LOCAL_OVERWHELMED' });
          store.pushComms({
            tier: 'TIER3_TACTICAL',
            speakerId: 'DISPATCH',
            speakerLabel: 'NCPD // BACKUP REQUEST',
            text: `Local NCPD units overwhelmed in ${district.name}! ${inc.seed.initialIntel}`,
            districtId: inc.districtId,
          });
          kinematicsEngine.showBubble('vance', 'Helmets on. Stand by for MaxTac authorization.', 5500);
        }
        break;
      }

      case 'LOCAL_OVERWHELMED': {
        if (this.stageElapsedSec >= 5.5) {
          this.enterMaxTacAuthorized(inc);
        }
        break;
      }

      case 'MAXTAC_AUTHORIZED': {
        const allBoarded = kinematicsEngine.areAllAgentsBoarded();
        // Wait until all 4 operatives physically board Left/Right doors (or max 13s timeout), then close doors & liftoff!
        if (!this.briefingPending && ((allBoarded && this.stageElapsedSec >= 5.5) || this.stageElapsedSec >= 13.0)) {
          // Close sliding side doors before takeoff
          if (kinematicsEngine.av.doorTarget > 0) {
            kinematicsEngine.sealAvDoorsForTakeoff();
            store.pushComms({
              tier: 'SYSTEM',
              speakerId: 'DISPATCH',
              speakerLabel: 'AV-551 // CABIN SEALED',
              text: 'All 4 MaxTac operatives aboard. Sliding bay doors sealed — spooling quad VTOL thrusters.',
              districtId: inc.districtId,
            });
            break;
          }

          if (this.stageElapsedSec >= 6.8 || allBoarded) {
            this.stageElapsedSec = 0;
            kinematicsEngine.setAvIncidentState('LAUNCHING', inc.districtId, 0);
            store.setActiveIncident({
              ...inc,
              stage: 'AV_IN_TRANSIT',
              etaSeconds: 7,
            });
            store.pushComms({
              tier: 'SYSTEM',
              speakerId: 'DISPATCH',
              speakerLabel: 'AV-551 // LIFTOFF',
              text: `MaxTac Manticore AV airborne en route to ${district.name}. Approach: ${inc.approach ?? 'SURGICAL_BREACH'}.`,
              districtId: inc.districtId,
            });
          }
        }
        break;
      }

      case 'AV_IN_TRANSIT': {
        const progress = Math.min(1, this.stageElapsedSec / 7.0);
        const eta = Math.max(0, Math.ceil(7.0 - this.stageElapsedSec));
        kinematicsEngine.setAvIncidentState(
          progress < 0.2 ? 'LAUNCHING' : 'IN_TRANSIT',
          inc.districtId,
          progress,
        );

        if (eta !== inc.etaSeconds) {
          store.setActiveIncident({ ...inc, etaSeconds: eta });
        }

        if (progress >= 1 && !this.fieldCallPending) {
          this.fieldCallPending = true;
          this.stageElapsedSec = 0;
          this.phaseElapsedMs = 0;
          this.emittedPhaseCommsIndex = -1;
          kinematicsEngine.setAvIncidentState('ON_STATION', inc.districtId, 1);

          store.setActiveIncident({
            ...inc,
            stage: 'FIELD_ENGAGEMENT',
            etaSeconds: 0,
          });

          const res = await requestFieldDirector({
            byok: store.byok,
            district,
            seed: inc.seed,
            approach: inc.approach ?? 'SURGICAL_BREACH',
            agents: store.agents,
            standingPosture: store.standingPosture,
          });

          this.fieldCallPending = false;
          const liveInc = usePrecinctStore.getState().activeIncident;
          if (!liveInc || liveInc.id !== inc.id || liveInc.stage !== 'FIELD_ENGAGEMENT') return;

          usePrecinctStore.getState().setActiveIncident({
            ...liveInc,
            phases: res.data.phases,
            currentPhaseIndex: 0,
            awaitingOverwatch: false,
            overwatchPrompt: res.data.pauseForOverwatch
              ? res.data.overwatchPrompt
              : res.data.ledgerSummary,
            overwatchChoices: res.data.pauseForOverwatch ? res.data.overwatchChoices ?? [] : [],
            outcome: res.data.finalOutcome,
          });
        }
        break;
      }

      case 'FIELD_ENGAGEMENT': {
        if (this.fieldCallPending || inc.phases.length === 0) break;

        // Handle active Overwatch Intervention countdown
        if (inc.awaitingOverwatch) {
          if (inc.overwatchDeadlineAt && now >= inc.overwatchDeadlineAt) {
            const fallbackChoice =
              inc.overwatchChoices[0]?.label ?? 'Hold perimeter and contain non-lethally';
            void this.submitOverwatchDecision(fallbackChoice, false);
          }
          break;
        }

        const currentPhase: FieldPhase | undefined = inc.phases[inc.currentPhaseIndex];
        if (!currentPhase) break;

        // Emit radio comms, tactical SFX & stat deltas once when entering this phase
        if (this.emittedPhaseCommsIndex < inc.currentPhaseIndex) {
          this.emittedPhaseCommsIndex = inc.currentPhaseIndex;
          tacticalAudio.playTacticalFx(store.audioMuted, currentPhase.primitive);
          for (const comm of currentPhase.radioComms) {
            const sp = store.agents[comm.speakerId];
            store.pushComms({
              tier: 'TIER3_TACTICAL',
              speakerId: comm.speakerId,
              speakerLabel: `${sp.name.toUpperCase()} // FIELD`,
              text: comm.text,
              districtId: inc.districtId,
            });
          }
          if (currentPhase.cortisolDelta) {
            for (const [id, d] of Object.entries(currentPhase.cortisolDelta)) {
              if (typeof d === 'number') store.applyAgentDeltas(id as AgentId, { cortisol: d });
            }
          }
          if (currentPhase.chromeLoadDelta) {
            for (const [id, d] of Object.entries(currentPhase.chromeLoadDelta)) {
              if (typeof d === 'number') store.applyAgentDeltas(id as AgentId, { chromeLoad: d });
            }
          }
          if (currentPhase.injuryTarget) {
            store.applyAgentDeltas(currentPhase.injuryTarget, { injured: true, cortisol: 10 });
          }
        }

        this.phaseElapsedMs += dtSec * 1000;
        if (this.phaseElapsedMs >= currentPhase.durationMs) {
          this.phaseElapsedMs = 0;
          const nextIdx = inc.currentPhaseIndex + 1;

          if (nextIdx < inc.phases.length) {
            store.setActiveIncident({ ...inc, currentPhaseIndex: nextIdx });
          } else if (inc.overwatchChoices.length > 0 && !inc.outcome) {
            // Pause for contextual Overwatch Intervention (8s countdown)
            store.setActiveIncident({
              ...inc,
              awaitingOverwatch: true,
              overwatchDeadlineAt: Date.now() + 8500,
            });
          } else {
            // Op complete -> RTB & Debrief
            const finalOutcome: MissionOutcome = inc.outcome ?? 'CONTAINED_NONLETHAL';
            const summary =
              inc.overwatchPrompt ??
              `${district.name}: MaxTac resolved ${inc.seed.subjectLabel} (${finalOutcome}).`;
            this.concludeFieldEngagement(inc, finalOutcome, summary);
          }
        }
        break;
      }

      case 'RTB_AND_DEBRIEF': {
        const returnProgress = Math.max(0, 1 - this.stageElapsedSec / 5.5);
        kinematicsEngine.setAvIncidentState('RETURNING', inc.districtId, returnProgress);
        if (returnProgress <= 0) {
          kinematicsEngine.setAvIncidentState('DOCKED', null, 0);
          kinematicsEngine.disembarkSquadFromAv();
          const wasMessy =
            inc.outcome === 'SUBJECT_ESCAPED' ||
            inc.phases.some((p) => p.primitive === 'ROGUE_ACTION' || p.primitive === 'SQUAD_INJURY');

          store.setActiveIncident(null);
          this.lastAutoIncidentAt = Date.now();

          // Send injured/stressed agents to Medbay, others to Lounge/Holotable
          for (const id of AGENT_IDS) {
            const a = store.agents[id];
            const dest =
              a.injured || a.chromeLoad >= 75
                ? 'MEDBAY'
                : a.fatigue >= 55
                  ? 'LOUNGE'
                  : 'HOLOTABLE';
            kinematicsEngine.commandAgentToZone(id, dest);
            store.updateAgent(id, { targetZone: dest });
          }

          if (wasMessy) {
            this.triggerAutoPostOpDebrief(district.name, inc.outcome ?? 'NEUTRALIZED_LETHAL');
          }
        }
        break;
      }
    }
  }

  private concludeFieldEngagement(
    inc: ActiveIncident,
    outcome: MissionOutcome,
    ledgerSummary: string,
  ): void {
    const store = usePrecinctStore.getState();
    const d = store.districts[inc.districtId];
    this.stageElapsedSec = 0;

    // Apply district & squad fatigue consequences
    const threatDelta =
      outcome === 'SUBJECT_ESCAPED' || outcome === 'ABORTED' ? 8 : -28;
    const heatDelta =
      outcome === 'NEUTRALIZED_LETHAL' ? 12 : outcome === 'SURRENDERED' ? -8 : -2;

    store.updateDistrict(inc.districtId, {
      threatIndex: Math.max(15, d.threatIndex + threatDelta),
      corporateHeat: d.corporateHeat + heatDelta,
    });

    for (const id of AGENT_IDS) {
      store.applyAgentDeltas(id, {
        fatigue: 12,
        cortisol: outcome === 'SURRENDERED' || outcome === 'FALSE_ALARM' ? -4 : 5,
      });
    }

    store.addLedgerEntry({
      category: 'MISSION',
      summary: ledgerSummary,
      involvedAgents: ['vance', 'nyx', 'kael', 'sora'],
      districtId: inc.districtId,
      outcome,
    });

    store.pushComms({
      tier: 'SYSTEM',
      speakerId: 'DISPATCH',
      speakerLabel: `OP RESOLVED // ${outcome}`,
      text: `${ledgerSummary} AV-01 RTB to Precinct Hangar.`,
      districtId: inc.districtId,
    });

    store.setActiveIncident({
      ...inc,
      stage: 'RTB_AND_DEBRIEF',
      outcome,
      awaitingOverwatch: false,
      overwatchChoices: [],
    });
    kinematicsEngine.setAvIncidentState('RETURNING', inc.districtId, 1);
  }

  private triggerAutoPostOpDebrief(districtName: string, outcome: MissionOutcome): void {
    const store = usePrecinctStore.getState();
    const topic = `Post-Op Debrief: ${districtName} (${outcome})`;
    kinematicsEngine.summonSquadToHolotable();

    store.pushComms({
      tier: 'MEETING',
      speakerId: 'vance',
      speakerLabel: 'VANCE // POST-OP DEBRIEF',
      text: `Everyone to the Holotable. We are reviewing what just happened in ${districtName}.`,
      zone: 'HOLOTABLE',
    });

    void requestSquadMeeting({
      byok: store.byok,
      topic,
      initiatedBy: 'vance',
      agents: store.agents,
      affinity: store.affinityMatrix,
      ledger: store.ledger,
      standingPosture: store.standingPosture,
    }).then((res) => {
      res.data.lines.forEach((line, idx) => {
        window.setTimeout(() => {
          const live = usePrecinctStore.getState();
          const sp = live.agents[line.speakerId];
          kinematicsEngine.showBubble(line.speakerId, line.speech, 5400);
          live.pushComms({
            tier: 'MEETING',
            speakerId: line.speakerId,
            speakerLabel: `${sp.name.toUpperCase()} // DEBRIEF`,
            text: line.speech,
            zone: 'HOLOTABLE',
          });
        }, idx * 2300);
      });
    });
  }
}

export const cognitiveEngine = new CognitiveSimulationEngine();
