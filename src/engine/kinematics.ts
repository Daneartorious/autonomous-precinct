import { usePrecinctStore } from '../store/usePrecinctStore';
import type { AgentAction, AgentId, DistrictId, ZoneId } from '../types/simulation';
import {
  AV_BOARDING_ASSIGNMENT,
  INITIAL_AGENT_POSITIONS,
  isTileWalkable,
  pickZoneWaypoint,
  resolveStaticWallAndPropCollisions,
  type GridPoint,
} from './hqMap';
import { findHqPath } from './pathfinding';

export interface AgentKinematics {
  id: AgentId;
  gridX: number;
  gridY: number;
  path: GridPoint[];
  assignedZone: ZoneId;
  spotLabel: string;
  walkPhase: number;
  isMoving: boolean;
  facingX: number;
  facingY: number;
  boardingPhase: 'NONE' | 'APPROACHING' | 'ENTERING' | 'BOARDED';
  activityProgress: number; // 0..100
  nextRoamAt: number;
  nextBarkAt: number;
  bubbleText: string;
  bubbleExpiresAt: number;
  // Updated each render frame for click hit-testing
  screenX: number;
  screenY: number;
}

export interface AvFlightKinematics {
  state: 'DOCKED' | 'LAUNCHING' | 'IN_TRANSIT' | 'ON_STATION' | 'RETURNING';
  targetDistrictId: DistrictId | null;
  progress: number; // 0..1 along city trajectory
  hangarAltitude: number; // 0..1 vertical takeoff in HQ
  thrusterGlow: number;
  doorTarget: number; // 0 = closed, 1 = slid open rearward
  stationTimer: number;
}

const AGENT_IDS: AgentId[] = ['vance', 'nyx', 'kael', 'sora'];

const AMBIENT_BARKS: Record<AgentId, Record<ZoneId, string[]>> = {
  vance: {
    HOLOTABLE: [
      'Cross-referencing NCPD threat spikes.',
      'Hold line on Watson telemetry. Stay sharp.',
      'Protocol review complete. Keep collateral zero.',
    ],
    ARMORY: ['Inspecting tactical sidearm optics.', 'Ballistic link calibrated.'],
    MEDBAY: ['Checking squad fitness clearance.', 'Cortisol readouts logged.'],
    LOUNGE: ['Two minutes off-deck. Stay on comms.', 'Synth-coffee is cold again.'],
    AV_HANGAR: ['Pre-flight AV telemetry green.', 'Interceptor ramp clear.'],
  },
  nyx: {
    HOLOTABLE: [
      'Scrubbing encrypted Militech chatter.',
      'Someone is spoofing Kabuki subnet nodes.',
      'Daemon handshake clean. 14ms ping.',
    ],
    ARMORY: ['Flashing Netdriver Mk.5 firmware.', 'ICE-breaker slots cool.'],
    MEDBAY: ['Optic nerve burn is fine, Sora.', 'Neural dampener sync at 97%.'],
    LOUNGE: [
      'Synth-espresso tastes like burnt copper.',
      'Running on caffeine and spite.',
      'Corpo newsfeed is pure propaganda.',
    ],
    AV_HANGAR: ['AV uplink encrypted. Ready to jack in.', 'Sat-link bandwidth nominal.'],
  },
  kael: {
    HOLOTABLE: ['Wake me when something actually explodes.', 'Too much talking, not enough breaching.'],
    ARMORY: [
      'Mantis servo sync at 98%.',
      'Subdermal plating still scratched from Kabuki.',
      'Thermal edge calibration nominal.',
    ],
    MEDBAY: [
      'Keep the sedative hypo holstered, doc.',
      'Neural static is just background noise.',
    ],
    LOUNGE: [
      'Waiting around makes my chrome itch.',
      'Grabbing a synth-stim before dispatch pings.',
    ],
    AV_HANGAR: ['Interceptor bay looks ready to drop.', 'Checking drop-harness locks.'],
  },
  sora: {
    HOLOTABLE: ['Monitoring squad bio-telemetry live.', 'Kael’s heart rate is elevated again.'],
    ARMORY: ['Restocking trauma stabilizer injectors.', 'Sedative ampoules verified.'],
    MEDBAY: [
      'Neural dampener cradle calibrated.',
      'Running synaptic drift diagnostics.',
      'ECG monitor nominal. Quiet shift so far.',
    ],
    LOUNGE: ['Hydrating between rotations.', 'Everyone needs five minutes off-chrome.'],
    AV_HANGAR: ['Field trauma kit secured in AV bay.', 'Extraction stretcher locked.'],
  },
};

const LORE_IDLE_PREFERENCES: Record<AgentId, ZoneId[]> = {
  vance: ['HOLOTABLE', 'HOLOTABLE', 'ARMORY', 'LOUNGE', 'AV_HANGAR'],
  nyx: ['HOLOTABLE', 'LOUNGE', 'LOUNGE', 'HOLOTABLE', 'ARMORY'],
  kael: ['ARMORY', 'ARMORY', 'LOUNGE', 'AV_HANGAR', 'MEDBAY'],
  sora: ['MEDBAY', 'MEDBAY', 'HOLOTABLE', 'LOUNGE', 'MEDBAY'],
};

function createInitialKinematics(): Record<AgentId, AgentKinematics> {
  const now = performance.now();
  const result = {} as Record<AgentId, AgentKinematics>;
  const agents = usePrecinctStore.getState().agents;

  for (const id of AGENT_IDS) {
    const pos = INITIAL_AGENT_POSITIONS[id];
    const zone = agents[id].zone;
    result[id] = {
      id,
      gridX: pos.x,
      gridY: pos.y,
      path: [],
      assignedZone: zone,
      spotLabel: 'Station Ready',
      walkPhase: 0,
      isMoving: false,
      facingX: 1,
      facingY: 1,
      boardingPhase: 'NONE',
      activityProgress: agents[id].activityProgress,
      nextRoamAt: now + 6000 + Math.random() * 8000,
      nextBarkAt: now + 3500 + Math.random() * 5000,
      bubbleText: agents[id].lastSpeech,
      bubbleExpiresAt: now + 6500,
      screenX: 0,
      screenY: 0,
    };
  }
  return result;
}

class PrecinctKinematicsEngine {
  agents: Record<AgentId, AgentKinematics> = createInitialKinematics();
  av: AvFlightKinematics = {
    state: 'DOCKED',
    targetDistrictId: null,
    progress: 0,
    hangarAltitude: 0,
    thrusterGlow: 0.25,
    doorTarget: 0,
    stationTimer: 0,
  };
  private statTickAccum = 0;
  private roamVariant = 0;

  reset(): void {
    this.agents = createInitialKinematics();
    this.av = {
      state: 'DOCKED',
      targetDistrictId: null,
      progress: 0,
      hangarAltitude: 0,
      thrusterGlow: 0.25,
      doorTarget: 0,
      stationTimer: 0,
    };
    this.statTickAccum = 0;
  }

  commandAgentToZone(id: AgentId, zone: ZoneId, bubbleText?: string): void {
    const k = this.agents[id];
    this.roamVariant += 1;
    const otherTargets: GridPoint[] = AGENT_IDS.filter((other) => other !== id).map((other) => {
      const ok = this.agents[other];
      const end = ok.path.length > 0 ? ok.path[ok.path.length - 1] : { x: ok.gridX, y: ok.gridY };
      return end;
    });
    const wp = pickZoneWaypoint(zone, id, this.roamVariant, otherTargets);
    k.assignedZone = zone;
    k.spotLabel = wp.label;
    k.path = findHqPath({ x: k.gridX, y: k.gridY }, wp);
    k.activityProgress = 0;
    k.nextRoamAt = performance.now() + 12_000 + Math.random() * 8000;
    if (bubbleText) {
      k.bubbleText = bubbleText;
      k.bubbleExpiresAt = performance.now() + 6500;
    }
  }

  summonSquadToHolotable(): void {
    for (const id of AGENT_IDS) {
      this.commandAgentToZone(id, 'HOLOTABLE');
      usePrecinctStore.getState().updateAgent(id, {
        targetZone: 'HOLOTABLE',
        action: 'ATTEND_MEETING',
      });
    }
  }

  summonSquadToHangar(): void {
    // Open Left & Right AV side doors rearward and route 2 agents to Left door + 2 to Right door!
    this.av.doorTarget = 1;
    for (const id of AGENT_IDS) {
      const k = this.agents[id];
      const assign = AV_BOARDING_ASSIGNMENT[id];
      k.assignedZone = 'AV_HANGAR';
      k.boardingPhase = 'APPROACHING';
      k.spotLabel = `${assign.side} AV Door`;
      k.path = findHqPath({ x: k.gridX, y: k.gridY }, assign.approach);
      k.nextRoamAt = performance.now() + 60_000;
      usePrecinctStore.getState().updateAgent(id, {
        targetZone: 'AV_HANGAR',
        action: 'BOARD_AV',
      });
    }
  }

  areAllAgentsBoarded(): boolean {
    return AGENT_IDS.every((id) => this.agents[id].boardingPhase === 'BOARDED');
  }

  sealAvDoorsForTakeoff(): void {
    // Ensure any straggler snaps cleanly inside cabin before doors seal
    for (const id of AGENT_IDS) {
      const k = this.agents[id];
      const seat = AV_BOARDING_ASSIGNMENT[id].cabinSeat;
      k.gridX = seat.x;
      k.gridY = seat.y;
      k.path = [];
      k.isMoving = false;
      k.boardingPhase = 'BOARDED';
    }
    this.av.doorTarget = 0;
  }

  disembarkSquadFromAv(): void {
    // Slide doors open and step 2 operatives out Left door + 2 out Right door!
    this.av.doorTarget = 1;
    for (const id of AGENT_IDS) {
      const k = this.agents[id];
      const approach = AV_BOARDING_ASSIGNMENT[id].approach;
      k.boardingPhase = 'NONE';
      k.gridX = approach.x;
      k.gridY = approach.y;
      k.path = [];
    }
    window.setTimeout(() => {
      if (this.av.state === 'DOCKED') {
        this.av.doorTarget = 0;
      }
    }, 2600);
  }

  setAvIncidentState(
    state: AvFlightKinematics['state'],
    districtId: DistrictId | null,
    progress?: number,
  ): void {
    this.av.state = state;
    this.av.targetDistrictId = districtId;
    if (typeof progress === 'number') {
      this.av.progress = progress;
    }
    if (state === 'DOCKED') {
      this.av.hangarAltitude = 0;
    } else if (state === 'LAUNCHING') {
      this.av.doorTarget = 0;
      this.av.hangarAltitude = 0.05;
      this.av.thrusterGlow = 1;
    } else if (state === 'IN_TRANSIT' || state === 'ON_STATION') {
      this.av.doorTarget = 0;
      this.av.hangarAltitude = 1;
      this.av.thrusterGlow = 1;
    }
  }

  showBubble(id: AgentId, text: string, durationMs = 6200): void {
    const k = this.agents[id];
    k.bubbleText = text;
    k.bubbleExpiresAt = performance.now() + durationMs;
  }

  launchTestAvSortie(districtId: DistrictId): void {
    if (this.av.state !== 'DOCKED') return;
    this.av = {
      state: 'LAUNCHING',
      targetDistrictId: districtId,
      progress: 0,
      hangarAltitude: 0,
      thrusterGlow: 1,
      doorTarget: 0,
      stationTimer: 0,
    };
    const store = usePrecinctStore.getState();
    const d = store.districts[districtId];
    store.pushComms({
      tier: 'SYSTEM',
      speakerId: 'DISPATCH',
      speakerLabel: 'AV HANGAR // FLIGHT DECK',
      text: `MaxTac Interceptor launching on reconnaissance vector -> ${d.name} (${d.code}).`,
      districtId,
    });
  }

  step(dtSec: number, nowMs: number): void {
    const store = usePrecinctStore.getState();
    if (store.simSpeed === 0) return;

    const scaledDt = Math.min(dtSec, 0.08) * store.simSpeed;

    // 1. Advance AV kinematics
    this.stepAv(scaledDt);

    // 2. Sync & step each operative
    for (const id of AGENT_IDS) {
      const k = this.agents[id];
      const agent = store.agents[id];

      // Sync if store requested a different zone (only when not mid-boarding into AV!)
      if (k.boardingPhase === 'NONE' && agent.targetZone !== k.assignedZone) {
        this.commandAgentToZone(id, agent.targetZone);
      }

      // Sync fresh speech from store (LLM replies / banter / meeting lines)
      if (
        agent.lastSpeech &&
        agent.lastSpeechAt > 0 &&
        agent.lastSpeech !== k.bubbleText &&
        Date.now() - agent.lastSpeechAt < 4500
      ) {
        k.bubbleText = agent.lastSpeech;
        k.bubbleExpiresAt = nowMs + 6800;
      }

      // Handle 2+2 Side-Door Physical Boarding into Hollow AV Cabin
      if (k.boardingPhase === 'BOARDED') {
        k.isMoving = false;
        k.walkPhase = 0;
        continue;
      }

      if (k.boardingPhase === 'ENTERING') {
        const seat = AV_BOARDING_ASSIGNMENT[id].cabinSeat;
        const dx = seat.x - k.gridX;
        const dy = seat.y - k.gridY;
        const dist = Math.hypot(dx, dy);
        const enterStep = 3.2 * scaledDt;
        k.isMoving = true;
        k.walkPhase += scaledDt * 9.5;
        k.facingX = dx;
        k.facingY = dy;
        if (dist <= enterStep) {
          k.gridX = seat.x;
          k.gridY = seat.y;
          k.isMoving = false;
          k.boardingPhase = 'BOARDED';
          // Face outward toward open side door while seated
          k.facingX = AV_BOARDING_ASSIGNMENT[id].side === 'LEFT' ? -1 : 1;
          k.facingY = 0;
        } else {
          k.gridX += (dx / dist) * enterStep;
          k.gridY += (dy / dist) * enterStep;
        }
        continue;
      }

      // Move along A* path
      if (k.path.length > 0) {
        const next = k.path[0];
        const dx = next.x - k.gridX;
        const dy = next.y - k.gridY;
        const dist = Math.hypot(dx, dy);
        const speedTilesPerSec = k.boardingPhase === 'APPROACHING' ? 4.1 : 3.1;
        const stepDist = speedTilesPerSec * scaledDt;

        k.isMoving = true;
        k.walkPhase += scaledDt * 9.5;
        if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
          k.facingX = dx;
          k.facingY = dy;
        }

        if (dist <= stepDist) {
          k.gridX = next.x;
          k.gridY = next.y;
          k.path.shift();
          if (k.path.length === 0) {
            k.isMoving = false;
            if (agent.zone !== k.assignedZone) {
              store.updateAgent(id, { zone: k.assignedZone });
            }
            if (k.boardingPhase === 'APPROACHING') {
              k.boardingPhase = 'ENTERING';
            }
          }
        } else {
          k.gridX += (dx / dist) * stepDist;
          k.gridY += (dy / dist) * stepDist;
        }
      } else {
        k.isMoving = false;
        k.walkPhase = 0;
        k.activityProgress = (k.activityProgress + scaledDt * 11) % 100;

        if (k.boardingPhase === 'APPROACHING') {
          k.boardingPhase = 'ENTERING';
          continue;
        }

        // Tier 1 Ambient Barks (0 tokens)
        if (nowMs >= k.nextBarkAt && nowMs >= k.bubbleExpiresAt) {
          const barks = AMBIENT_BARKS[id][k.assignedZone];
          const chosen = barks[Math.floor(Math.random() * barks.length)];
          k.bubbleText = chosen;
          k.bubbleExpiresAt = nowMs + 5400;
          k.nextBarkAt = nowMs + 9500 + Math.random() * 9000;
        }

        // Autonomous lore-accurate HQ rotation (paused during active deployment!)
        if (!store.activeIncident && nowMs >= k.nextRoamAt) {
          const nextZone = this.pickNextIdleZone(id, agent);
          const nextAction = this.actionForZone(nextZone);
          this.commandAgentToZone(id, nextZone);
          store.updateAgent(id, {
            targetZone: nextZone,
            action: nextAction,
          });
        }
      }

      // Enforce strict static Wall & Furniture/AV AABB collision clamping
      const clamped = resolveStaticWallAndPropCollisions(k.gridX, k.gridY, false);
      k.gridX = clamped.x;
      k.gridY = clamped.y;
    }

    // 2.5. Pairwise Body Collider Separation (agents never overlap or clip through each other)
    this.resolveAgentBodyCollisions(scaledDt);

    // 3. Periodic deterministic stat & clock tick (~every 2.5s sim time)
    this.statTickAccum += scaledDt;
    if (this.statTickAccum >= 2.5) {
      this.statTickAccum = 0;
      store.advanceSimMinutes(1);

      for (const id of AGENT_IDS) {
        const k = this.agents[id];
        if (k.isMoving) continue;

        switch (k.assignedZone) {
          case 'LOUNGE':
            store.applyAgentDeltas(id, { fatigue: -3, cortisol: -2 });
            break;
          case 'MEDBAY':
            store.applyAgentDeltas(id, { cortisol: -4, chromeLoad: -3, injured: false });
            break;
          case 'ARMORY':
            store.applyAgentDeltas(id, { gearCalibration: 4, fatigue: 1 });
            break;
          case 'HOLOTABLE':
            store.applyAgentDeltas(id, { fatigue: 1, cortisol: 1 });
            break;
          case 'AV_HANGAR':
            store.applyAgentDeltas(id, { gearCalibration: 1 });
            break;
        }
      }
    }
  }

  private resolveAgentBodyCollisions(dt: number): void {
    const MIN_SEP = 1.08;
    const pushStrength = Math.min(1, dt * 10);

    for (let i = 0; i < AGENT_IDS.length; i++) {
      for (let j = i + 1; j < AGENT_IDS.length; j++) {
        const a = this.agents[AGENT_IDS[i]];
        const b = this.agents[AGENT_IDS[j]];
        // Skip separation while actively entering/seated inside AV cabin
        if (a.boardingPhase === 'ENTERING' || a.boardingPhase === 'BOARDED') continue;
        if (b.boardingPhase === 'ENTERING' || b.boardingPhase === 'BOARDED') continue;

        let dx = b.gridX - a.gridX;
        let dy = b.gridY - a.gridY;
        let dist = Math.hypot(dx, dy);

        if (dist >= MIN_SEP) continue;

        if (dist < 0.001) {
          dx = i % 2 === 0 ? 1 : -1;
          dy = j % 2 === 0 ? 0.5 : -0.5;
          dist = Math.hypot(dx, dy);
        }

        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (MIN_SEP - dist) * 0.52 * pushStrength;

        const nextA = resolveStaticWallAndPropCollisions(
          a.gridX - nx * overlap,
          a.gridY - ny * overlap,
          false,
        );
        const nextB = resolveStaticWallAndPropCollisions(
          b.gridX + nx * overlap,
          b.gridY + ny * overlap,
          false,
        );

        if (isTileWalkable(Math.round(nextA.x), Math.round(nextA.y))) {
          a.gridX = nextA.x;
          a.gridY = nextA.y;
        }
        if (isTileWalkable(Math.round(nextB.x), Math.round(nextB.y))) {
          b.gridX = nextB.x;
          b.gridY = nextB.y;
        }
      }
    }
  }

  private pickNextIdleZone(
    id: AgentId,
    agent: { fatigue: number; chromeLoad: number; cortisol: number; gearCalibration: number },
  ): ZoneId {
    if (agent.chromeLoad >= 82 || agent.cortisol >= 78) {
      return id === 'kael' && agent.chromeLoad < 90 && Math.random() < 0.45 ? 'ARMORY' : 'MEDBAY';
    }
    if (agent.fatigue >= 64) return 'LOUNGE';
    if (agent.gearCalibration < 78) return 'ARMORY';

    const prefs = LORE_IDLE_PREFERENCES[id];
    return prefs[Math.floor(Math.random() * prefs.length)];
  }

  private actionForZone(zone: ZoneId): AgentAction {
    switch (zone) {
      case 'HOLOTABLE':
        return 'MONITOR_DECK';
      case 'ARMORY':
        return 'CALIBRATE_GEAR';
      case 'MEDBAY':
        return 'PSY_EVAL';
      case 'LOUNGE':
        return 'REST_LOUNGE';
      case 'AV_HANGAR':
        return 'BOARD_AV';
    }
  }

  private stepAv(dt: number): void {
    if (this.av.state === 'DOCKED') {
      this.av.hangarAltitude = 0;
      this.av.thrusterGlow = 0.2 + 0.1 * Math.sin(performance.now() * 0.004);
      return;
    }

    if (this.av.state === 'LAUNCHING') {
      this.av.hangarAltitude = Math.min(1, this.av.hangarAltitude + dt * 0.45);
      this.av.thrusterGlow = 1;
      if (this.av.hangarAltitude >= 1) {
        this.av.state = 'IN_TRANSIT';
        this.av.progress = 0;
      }
      return;
    }

    if (this.av.state === 'IN_TRANSIT') {
      this.av.progress = Math.min(1, this.av.progress + dt * 0.14);
      if (this.av.progress >= 1) {
        this.av.state = 'ON_STATION';
        this.av.stationTimer = 4.5;
      }
      return;
    }

    if (this.av.state === 'ON_STATION') {
      this.av.stationTimer -= dt;
      if (this.av.stationTimer <= 0) {
        this.av.state = 'RETURNING';
        this.av.progress = 1;
      }
      return;
    }

    if (this.av.state === 'RETURNING') {
      this.av.progress = Math.max(0, this.av.progress - dt * 0.16);
      if (this.av.progress <= 0) {
        this.av.hangarAltitude = Math.max(0, this.av.hangarAltitude - dt * 0.5);
        if (this.av.hangarAltitude <= 0) {
          this.av.state = 'DOCKED';
          this.av.targetDistrictId = null;
        }
      }
    }
  }
}

export const kinematicsEngine = new PrecinctKinematicsEngine();
