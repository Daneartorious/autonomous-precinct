import type { SeededArenaData } from '../scene/arenaGenerator';
import type { AgentId, ChoreographyPrimitive } from '../types/simulation';

export interface RtsOperativeState {
  id: AgentId;
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetZ: number;
  yaw: number;
  speed: number;
  walkPhase: number;
  isMoving: boolean;
  isLunging: boolean;
  lungeTimer: number;
  slashActive: boolean;
  recoil: number;
  muzzleFlash: number;
  fireCooldown: number;
  coverShiftCooldown: number;
  hackingActive: boolean;
  deescalatingActive: boolean;
  healingActive: boolean;
}

export interface SandevistanGhost {
  x: number;
  z: number;
  yaw: number;
  life: number; // 0..1
}

export interface RtsHostileState {
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetZ: number;
  yaw: number;
  hitFlash: number;
  dashCooldown: number;
  fireCooldown: number;
  surrendered: boolean;
  escaped: boolean;
  empStunned: number;
  ghosts: SandevistanGhost[];
}

export interface RtsTurretState {
  x: number;
  z: number;
  yaw: number;
  hacked: boolean;
  fireCooldown: number;
}

export interface RtsProjectile {
  active: boolean;
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  x: number;
  y: number;
  z: number;
  progress: number;
  speed: number;
  curveArc: number;
  color: string;
  size: number;
  isHostile: boolean;
}

export interface RtsSpark {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  color: string;
}

export interface TacticalCallout {
  id: number;
  label: string;
  accent: string;
  createdAt: number;
}

const AGENT_IDS: AgentId[] = ['vance', 'nyx', 'kael', 'sora'];

/**
 * 60 FPS Continuous Real-Time RTS Tactical Combat Simulation Engine.
 * Runs completely outside React state so all 4 operatives, Cyberpsycho counter-attacks,
 * projectiles, sparks, Sandevistan afterimages, and AV drop-in glide smoothly at 60 FPS.
 */
export class RtsCombatSimulation {
  arena: SeededArenaData | null = null;
  archetype = 'SANDEVISTAN_VET';
  elapsed = 0;

  // Live AV Drop-in (0..2.2s swoop & rappel)
  avY = 8.5;
  avZ = 2.6;
  avDoorOpen = 1;
  dropTethersAlpha = 1;

  // Dynamic Target Telemetry Bars
  hostility = 78; // 0..100
  compliance = 18; // 0..100

  // Auto-cinematic camera focus centroid & micro-shake
  cameraFocusX = 0;
  cameraFocusZ = -0.8;
  cameraShake = 0;

  operatives: Record<AgentId, RtsOperativeState>;
  hostile: RtsHostileState;
  turrets: RtsTurretState[] = [];
  projectiles: RtsProjectile[] = [];
  sparks: RtsSpark[] = [];
  callouts: TacticalCallout[] = [];
  private nextCalloutId = 1;
  private lastCalloutAt = 0;
  private lastPrimitive: ChoreographyPrimitive | null = null;

  constructor() {
    this.operatives = this.makeDefaultOperatives();
    this.hostile = this.makeDefaultHostile();
    for (let i = 0; i < 40; i++) {
      this.projectiles.push({
        active: false,
        fromX: 0,
        fromY: 1,
        fromZ: 0,
        toX: 0,
        toY: 1,
        toZ: 0,
        x: 0,
        y: 1,
        z: 0,
        progress: 0,
        speed: 3,
        curveArc: 0,
        color: '#FCEE0A',
        size: 0.07,
        isHostile: false,
      });
    }
    for (let i = 0; i < 48; i++) {
      this.sparks.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        color: '#FF9E00',
      });
    }
  }

  private makeDefaultOperatives(): Record<AgentId, RtsOperativeState> {
    const out = {} as Record<AgentId, RtsOperativeState>;
    AGENT_IDS.forEach((id, i) => {
      out[id] = {
        id,
        x: -2.4 + i * 1.6,
        y: 3.6,
        z: 2.6,
        targetX: -2.4 + i * 1.6,
        targetZ: 2.6,
        yaw: Math.PI,
        speed: id === 'kael' ? 4.4 : 3.2,
        walkPhase: 0,
        isMoving: false,
        isLunging: false,
        lungeTimer: 0,
        slashActive: false,
        recoil: 0,
        muzzleFlash: 0,
        fireCooldown: 0.6 + i * 0.35,
        coverShiftCooldown: 3.5 + i * 1.4,
        hackingActive: false,
        deescalatingActive: false,
        healingActive: false,
      };
    });
    return out;
  }

  private makeDefaultHostile(): RtsHostileState {
    return {
      x: 0,
      y: 0,
      z: -4.2,
      targetX: 0,
      targetZ: -4.2,
      yaw: 0,
      hitFlash: 0,
      dashCooldown: 2.6,
      fireCooldown: 1.4,
      surrendered: false,
      escaped: false,
      empStunned: 0,
      ghosts: [],
    };
  }

  initEncounter(arena: SeededArenaData, archetype: string, complianceHint: 'HIGH' | 'MEDIUM' | 'LOW'): void {
    this.arena = arena;
    this.archetype = archetype;
    this.elapsed = 0;
    this.avY = 8.4;
    this.avZ = 2.6;
    this.avDoorOpen = 1;
    this.dropTethersAlpha = 1;
    this.cameraShake = 0.08;
    this.lastPrimitive = null;
    this.callouts = [];

    this.hostility = complianceHint === 'HIGH' ? 48 : complianceHint === 'MEDIUM' ? 74 : 92;
    this.compliance = complianceHint === 'HIGH' ? 46 : complianceHint === 'MEDIUM' ? 22 : 8;

    this.operatives = this.makeDefaultOperatives();
    AGENT_IDS.forEach((id, idx) => {
      const spot = arena.squadCoverSpots[idx % arena.squadCoverSpots.length];
      const op = this.operatives[id];
      // Start airborne inside Manticore AV side bay doors for physical drop-in!
      op.x = (idx % 2 === 0 ? -1.1 : 1.1) + (idx < 2 ? -0.35 : 0.35);
      op.z = 2.4 + (idx % 2) * 0.4;
      op.y = 3.9;
      op.targetX = spot.x;
      op.targetZ = spot.z;
    });

    this.hostile = this.makeDefaultHostile();
    this.hostile.x = arena.hostileAnchor.x;
    this.hostile.z = arena.hostileAnchor.z;
    this.hostile.targetX = arena.hostileAnchor.x;
    this.hostile.targetZ = arena.hostileAnchor.z;

    this.turrets =
      archetype === 'BLACKWALL_NETRUNNER'
        ? arena.turretSpots.map((s) => ({
            x: s.x,
            z: s.z,
            yaw: 0,
            hacked: false,
            fireCooldown: 1.5,
          }))
        : [];

    for (const p of this.projectiles) p.active = false;
    for (const s of this.sparks) s.active = false;

    this.pushCallout(`AV DROP-IN // ${arena.biome.label}`, '#00F0FF');
  }

  pushCallout(label: string, accent: string): void {
    const now = performance.now();
    if (now - this.lastCalloutAt < 900 && this.callouts.length >= 3) return;
    this.lastCalloutAt = now;
    this.callouts = [
      { id: this.nextCalloutId++, label, accent, createdAt: now },
      ...this.callouts,
    ].slice(0, 4);
  }

  private spawnProjectile(params: {
    fromX: number;
    fromY: number;
    fromZ: number;
    toX: number;
    toY: number;
    toZ: number;
    speed: number;
    curveArc: number;
    color: string;
    size?: number;
    isHostile?: boolean;
  }): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.fromX = params.fromX;
    slot.fromY = params.fromY;
    slot.fromZ = params.fromZ;
    slot.toX = params.toX;
    slot.toY = params.toY;
    slot.toZ = params.toZ;
    slot.x = params.fromX;
    slot.y = params.fromY;
    slot.z = params.fromZ;
    slot.progress = 0;
    slot.speed = params.speed;
    slot.curveArc = params.curveArc;
    slot.color = params.color;
    slot.size = params.size ?? 0.075;
    slot.isHostile = Boolean(params.isHostile);
  }

  private spawnSparks(x: number, y: number, z: number, color: string, count = 6): void {
    let spawned = 0;
    for (const sp of this.sparks) {
      if (sp.active) continue;
      sp.active = true;
      sp.x = x;
      sp.y = y;
      sp.z = z;
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 2.8;
      sp.vx = Math.cos(angle) * spd;
      sp.vy = 1.4 + Math.random() * 2.4;
      sp.vz = Math.sin(angle) * spd;
      sp.life = 1;
      sp.color = color;
      spawned += 1;
      if (spawned >= count) break;
    }
  }

  step(dtRaw: number, primitive: ChoreographyPrimitive, actorId: AgentId): void {
    if (!this.arena) return;
    const dt = Math.min(dtRaw, 0.06);
    this.elapsed += dt;
    this.cameraShake = Math.max(0, this.cameraShake - dt * 0.9);

    // Emit clean contextual callout on primitive shift
    if (primitive !== this.lastPrimitive) {
      this.lastPrimitive = primitive;
      this.onPrimitiveTransition(primitive);
    }

    // 1. Live AV Drop-In Animation (0..2.2s) -> Smooth Hover Overwatch
    if (this.elapsed < 1.1) {
      const p = this.elapsed / 1.1;
      this.avY = 8.4 - p * 4.5; // swoop low to y=3.9
      this.avDoorOpen = 1;
      this.dropTethersAlpha = p;
    } else if (this.elapsed < 2.3) {
      const p = (this.elapsed - 1.1) / 1.2;
      this.avY = 3.9 + p * 2.2; // climb smoothly to overwatch altitude y=6.1
      this.avDoorOpen = 1;
      this.dropTethersAlpha = Math.max(0, 1 - p * 1.4);
    } else {
      this.avY = 6.1 + Math.sin(this.elapsed * 1.8) * 0.16;
      this.avDoorOpen = 1;
      this.dropTethersAlpha = 0;
    }

    // 2. Drop-in vertical descent for operatives during first 1.8s
    const inDropPhase = this.elapsed < 1.8;

    // 3. Step Hostile Cyberpsycho & Turrets
    this.stepHostile(dt, primitive);
    this.stepTurrets(dt, primitive);

    // 4. Step All 4 MaxTac Operatives Simultaneously (Continuous RTS Flow!)
    for (const id of AGENT_IDS) {
      this.stepOperative(id, dt, primitive, actorId, inDropPhase);
    }

    // 5. Step Projectiles & Impact Sparks
    this.stepProjectiles(dt);
    this.stepSparks(dt);

    // 6. Smooth Auto-Cinematic Camera Focus Centroid (tracks active operative + hostile)
    const activeOp = this.operatives[actorId];
    const desiredFocusX = activeOp.x * 0.45 + this.hostile.x * 0.55;
    const desiredFocusZ = activeOp.z * 0.45 + this.hostile.z * 0.55;
    const camLerp = 1 - Math.exp(-2.6 * dt);
    this.cameraFocusX += (desiredFocusX - this.cameraFocusX) * camLerp;
    this.cameraFocusZ += (desiredFocusZ - this.cameraFocusZ) * camLerp;

    // Expire old callouts gently
    const now = performance.now();
    if (this.callouts.length > 0 && now - this.callouts[this.callouts.length - 1].createdAt > 4200) {
      this.callouts = this.callouts.filter((c) => now - c.createdAt <= 4200);
    }
  }

  private onPrimitiveTransition(primitive: ChoreographyPrimitive): void {
    switch (primitive) {
      case 'PERIMETER_LOCK':
        this.pushCallout('PERIMETER LOCKED // SUPPRESSING', '#FCEE0A');
        break;
      case 'QUICKHACK_BREACH':
        this.pushCallout('NYX // ICE BREACH ACTIVE', '#00F0FF');
        this.hostile.empStunned = 2.6;
        this.hostility = Math.max(15, this.hostility - 16);
        this.compliance = Math.min(95, this.compliance + 14);
        for (const t of this.turrets) {
          if (!t.hacked) {
            t.hacked = true;
            this.pushCallout('TURRET SUBNET HIJACKED', '#00F0FF');
          }
        }
        break;
      case 'CYBERWARE_MELTDOWN':
        this.pushCallout('EMP MELTDOWN // IMPLANTS FRIED', '#00F0FF');
        this.cameraShake = 0.32;
        this.hostile.empStunned = 4.0;
        this.hostility = Math.max(8, this.hostility - 35);
        this.compliance = Math.min(100, this.compliance + 32);
        this.spawnSparks(this.hostile.x, 1.2, this.hostile.z, '#00F0FF', 14);
        break;
      case 'HEAVY_BREACH':
      case 'ROGUE_ACTION':
        this.pushCallout(
          primitive === 'ROGUE_ACTION' ? 'KAEL // ROGUE MANTIS BREACH!' : 'KAEL // MANTIS LUNGE!',
          '#FF003C',
        );
        this.cameraShake = 0.24;
        break;
      case 'DE_ESCALATION_TALK':
        this.pushCallout('SORA // SYNAPTIC DE-ESCALATION', '#00FF9D');
        break;
      case 'SUBJECT_SURRENDER':
        this.pushCallout('SUBJECT SURRENDERED // SEDATIVE HIT', '#00FF9D');
        this.hostile.surrendered = true;
        this.hostility = 6;
        this.compliance = 100;
        break;
      case 'HOSTAGE_STANDOFF':
        this.pushCallout('HOSTAGE STANDOFF // HOLD FIRE', '#FF9E00');
        this.hostility = Math.min(100, this.hostility + 15);
        break;
      case 'SQUAD_INJURY':
        this.pushCallout('TRAUMA ALERT // SORA STABILIZING', '#FF003C');
        this.cameraShake = 0.22;
        break;
      case 'SUBJECT_ESCAPE':
        this.pushCallout('TARGET BREAKING PERIMETER!', '#FF003C');
        this.hostile.escaped = true;
        break;
      default:
        break;
    }
  }

  private stepHostile(dt: number, primitive: ChoreographyPrimitive): void {
    const h = this.hostile;
    h.hitFlash = Math.max(0, h.hitFlash - dt * 4);
    h.empStunned = Math.max(0, h.empStunned - dt);

    // Decay Sandevistan ghost trails
    for (const g of h.ghosts) g.life -= dt * 1.8;
    h.ghosts = h.ghosts.filter((g) => g.life > 0);

    if (primitive === 'SUBJECT_SURRENDER' || h.surrendered) {
      h.surrendered = true;
      h.y += (-0.36 - h.y) * Math.min(1, dt * 6);
      this.hostility = Math.max(5, this.hostility - dt * 14);
      this.compliance = Math.min(100, this.compliance + dt * 20);
      return;
    }

    if (primitive === 'SUBJECT_ESCAPE' || h.escaped) {
      h.escaped = true;
      h.x += dt * 4.5;
      h.z -= dt * 2.8;
      h.yaw = Math.atan2(4.5, -2.8);
      return;
    }

    // De-escalation gently lowers hostility & raises compliance in real time
    if (primitive === 'DE_ESCALATION_TALK') {
      this.hostility = Math.max(15, this.hostility - dt * 8.5);
      this.compliance = Math.min(95, this.compliance + dt * 11.5);
    }

    // Sandevistan Vet lateral high-speed dash leaving glowing ghost afterimages!
    h.dashCooldown -= dt;
    if (h.empStunned <= 0 && h.dashCooldown <= 0 && primitive !== 'HOSTAGE_STANDOFF') {
      const isSandy = this.archetype === 'SANDEVISTAN_VET';
      h.dashCooldown = isSandy ? 2.8 : 4.2;
      const nextX = (Math.random() - 0.5) * (isSandy ? 7.2 : 4.6);
      const nextZ = -4.8 + Math.random() * 1.8;
      if (isSandy) {
        // Spawn 4 Sandevistan afterimage ghosts along dash path
        for (let i = 0; i < 4; i++) {
          const frac = i / 4;
          h.ghosts.push({
            x: h.x + (nextX - h.x) * frac,
            z: h.z + (nextZ - h.z) * frac,
            yaw: h.yaw,
            life: 0.95 - frac * 0.2,
          });
        }
        this.pushCallout('SANDEVISTAN DASH // EVADED', '#FF9E00');
      }
      h.targetX = nextX;
      h.targetZ = nextZ;
    }

    // Smooth hostile steering
    const moveSpeed = this.archetype === 'SANDEVISTAN_VET' ? 7.5 : 2.6;
    const dx = h.targetX - h.x;
    const dz = h.targetZ - h.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.08 && h.empStunned <= 0) {
      const step = Math.min(dist, moveSpeed * dt);
      h.x += (dx / dist) * step;
      h.z += (dz / dist) * step;
    }

    // Face nearest frontline MaxTac operative (Vance or Kael)
    const vance = this.operatives.vance;
    h.yaw = Math.atan2(vance.x - h.x, vance.z - h.z);

    // Active Hostile Counter-Fire during aggressive engagements!
    const aggressive =
      primitive === 'FIREFIGHT_EXCHANGE' ||
      primitive === 'HEAVY_BREACH' ||
      primitive === 'ROGUE_ACTION' ||
      primitive === 'PERIMETER_LOCK';

    h.fireCooldown -= dt;
    if (aggressive && h.empStunned <= 0 && h.fireCooldown <= 0) {
      const isHeavy = this.archetype === 'CHROME_BERSERKER';
      h.fireCooldown = isHeavy ? 0.55 : 0.95;
      const targetId: AgentId = Math.random() > 0.45 ? 'vance' : 'kael';
      const targetOp = this.operatives[targetId];
      this.spawnProjectile({
        fromX: h.x,
        fromY: 1.1,
        fromZ: h.z,
        toX: targetOp.x + (Math.random() - 0.5) * 0.7,
        toY: 0.95,
        toZ: targetOp.z + (Math.random() - 0.5) * 0.4,
        speed: 3.8,
        curveArc: 0,
        color: '#FF003C',
        size: isHeavy ? 0.095 : 0.075,
        isHostile: true,
      });
    }
  }

  private stepTurrets(dt: number, primitive: ChoreographyPrimitive): void {
    for (const turret of this.turrets) {
      if (turret.hacked || primitive === 'SUBJECT_SURRENDER') continue;
      const nyx = this.operatives.nyx;
      turret.yaw = Math.atan2(nyx.x - turret.x, nyx.z - turret.z);
      turret.fireCooldown -= dt;
      if (turret.fireCooldown <= 0) {
        turret.fireCooldown = 1.4;
        this.spawnProjectile({
          fromX: turret.x,
          fromY: 0.9,
          fromZ: turret.z,
          toX: nyx.x + (Math.random() - 0.5) * 0.6,
          toY: 0.9,
          toZ: nyx.z,
          speed: 3.4,
          curveArc: 0,
          color: '#FF003C',
          size: 0.065,
          isHostile: true,
        });
      }
    }
  }

  private stepOperative(
    id: AgentId,
    dt: number,
    primitive: ChoreographyPrimitive,
    _actorId: AgentId,
    inDropPhase: boolean,
  ): void {
    const op = this.operatives[id];
    const arena = this.arena!;
    op.recoil = Math.max(0, op.recoil - dt * 5);
    op.muzzleFlash = Math.max(0, op.muzzleFlash - dt * 8);
    op.hackingActive = false;
    op.deescalatingActive = false;
    op.healingActive = false;
    op.slashActive = false;

    // 1. Live Drop-In Descent from Hovering Manticore AV
    if (inDropPhase) {
      const p = Math.min(1, Math.max(0, (this.elapsed - 0.4) / 1.3));
      op.y = 3.9 * (1 - p);
      op.x += (op.targetX - op.x) * Math.min(1, dt * 2.8);
      op.z += (op.targetZ - op.z) * Math.min(1, dt * 2.8);
      op.yaw = Math.atan2(this.hostile.x - op.x, this.hostile.z - op.z);
      return;
    }
    op.y = 0;

    // 2. Role-Specific Continuous Real-Time RTS Choreography!
    if (id === 'kael') {
      const wantsLunge =
        !this.hostile.surrendered &&
        !this.hostile.escaped &&
        (primitive === 'HEAVY_BREACH' ||
          primitive === 'ROGUE_ACTION' ||
          primitive === 'FIREFIGHT_EXCHANGE');

      if (op.isLunging) {
        op.lungeTimer += dt;
        // High-speed dash -> slash -> agile retreat
        if (op.lungeTimer < 0.45) {
          op.targetX = this.hostile.x - 0.65;
          op.targetZ = this.hostile.z + 0.78;
          op.speed = 11.5;
        } else if (op.lungeTimer < 0.85) {
          op.slashActive = true;
          op.speed = 2.0;
          if (op.lungeTimer < 0.52) {
            this.hostile.hitFlash = 1;
            this.hostility = Math.max(10, this.hostility - 12 * dt);
            this.spawnSparks(this.hostile.x, 1.0, this.hostile.z, '#FF5500', 5);
          }
        } else {
          op.isLunging = false;
          op.lungeTimer = 0;
          op.speed = 4.6;
          const flank = arena.flankWaypoints[Math.floor(Math.random() * arena.flankWaypoints.length)];
          op.targetX = flank.x;
          op.targetZ = flank.z;
          op.fireCooldown = primitive === 'HEAVY_BREACH' || primitive === 'ROGUE_ACTION' ? 1.8 : 3.2;
        }
      } else {
        op.fireCooldown -= dt;
        if (wantsLunge && op.fireCooldown <= 0) {
          op.isLunging = true;
          op.lungeTimer = 0;
          this.cameraShake = Math.max(this.cameraShake, 0.16);
        }
      }
    } else if (id === 'vance') {
      // Vance shifts smoothly between cover spots & lays rhythmic two-handed suppressing fire!
      op.coverShiftCooldown -= dt;
      if (op.coverShiftCooldown <= 0) {
        op.coverShiftCooldown = 4.6;
        const spot = arena.squadCoverSpots[Math.random() > 0.5 ? 0 : 1];
        op.targetX = spot.x + (Math.random() - 0.5) * 0.5;
        op.targetZ = spot.z;
      }

      const canFire =
        !this.hostile.surrendered &&
        primitive !== 'DE_ESCALATION_TALK' &&
        primitive !== 'HOSTAGE_STANDOFF';
      op.fireCooldown -= dt;
      if (canFire && op.fireCooldown <= 0) {
        op.fireCooldown = primitive === 'FIREFIGHT_EXCHANGE' ? 0.34 : 0.72;
        op.muzzleFlash = 1;
        op.recoil = 1;
        this.spawnProjectile({
          fromX: op.x + 0.14,
          fromY: 1.04,
          fromZ: op.z - 0.2,
          toX: this.hostile.x + (Math.random() - 0.5) * 0.35,
          toY: 1.02,
          toZ: this.hostile.z,
          speed: 5.2,
          curveArc: 0,
          color: '#FCEE0A',
          size: 0.072,
        });
      }
    } else if (id === 'nyx') {
      // Nyx projects live Quickhack Data-Tether & fires curving cyan Smart-SMG bursts!
      op.hackingActive =
        primitive === 'QUICKHACK_BREACH' ||
        primitive === 'CYBERWARE_MELTDOWN' ||
        this.turrets.some((t) => !t.hacked);

      op.coverShiftCooldown -= dt;
      if (op.coverShiftCooldown <= 0) {
        op.coverShiftCooldown = 5.4;
        const spot = arena.squadCoverSpots[Math.random() > 0.5 ? 2 : 3];
        op.targetX = spot.x;
        op.targetZ = spot.z;
      }

      const canShootSmg =
        !this.hostile.surrendered &&
        primitive !== 'DE_ESCALATION_TALK' &&
        primitive !== 'HOSTAGE_STANDOFF';
      op.fireCooldown -= dt;
      if (canShootSmg && op.fireCooldown <= 0) {
        op.fireCooldown = 0.65;
        op.muzzleFlash = 1;
        this.spawnProjectile({
          fromX: op.x + 0.2,
          fromY: 1.0,
          fromZ: op.z - 0.15,
          toX: this.hostile.x,
          toY: 1.05,
          toZ: this.hostile.z,
          speed: 3.6,
          curveArc: 0.95, // iconic curving Cyberpunk Smart-SMG rounds!
          color: '#00F0FF',
          size: 0.068,
        });
      }
    } else if (id === 'sora') {
      if (primitive === 'SQUAD_INJURY') {
        // Sora sprints right over to Kael to stabilize with glowing Bio-Scanner!
        op.healingActive = true;
        op.targetX = this.operatives.kael.x + 0.85;
        op.targetZ = this.operatives.kael.z + 0.35;
      } else if (primitive === 'DE_ESCALATION_TALK' || primitive === 'SUBJECT_SURRENDER') {
        op.deescalatingActive = true;
        op.targetX = this.hostile.x + 0.4;
        op.targetZ = this.hostile.z + 2.9;

        op.fireCooldown -= dt;
        if (primitive === 'SUBJECT_SURRENDER' && op.fireCooldown <= 0) {
          op.fireCooldown = 1.6;
          op.muzzleFlash = 1;
          this.spawnProjectile({
            fromX: op.x + 0.16,
            fromY: 0.98,
            fromZ: op.z - 0.1,
            toX: this.hostile.x,
            toY: 0.85,
            toZ: this.hostile.z,
            speed: 3.2,
            curveArc: 0,
            color: '#00FF9D',
            size: 0.075,
          });
        }
      } else {
        const spot = arena.squadCoverSpots[3];
        op.targetX = spot.x;
        op.targetZ = spot.z + 0.5;
      }
    }

    // 3. Smooth Continuous Steering + Articulated Walk Stride
    const dx = op.targetX - op.x;
    const dz = op.targetZ - op.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.12) {
      const step = Math.min(dist, op.speed * dt);
      op.x += (dx / dist) * step;
      op.z += (dz / dist) * step;
      op.isMoving = true;
      op.walkPhase += dt * (op.isLunging ? 18 : 10);
    } else {
      op.isMoving = false;
    }

    // Smoothly track hostile target (or injured teammate when Sora heals)
    const lookX = op.healingActive ? this.operatives.kael.x : this.hostile.x;
    const lookZ = op.healingActive ? this.operatives.kael.z : this.hostile.z;
    const targetYaw = Math.atan2(lookX - op.x, lookZ - op.z);
    let diff = ((targetYaw - op.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    op.yaw += diff * (1 - Math.exp(-10 * dt));
  }

  private stepProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.progress += dt * p.speed;
      if (p.progress >= 1) {
        p.active = false;
        this.spawnSparks(p.toX, p.toY, p.toZ, p.color, 5);
        if (!p.isHostile) {
          this.hostile.hitFlash = 0.85;
          this.hostility = Math.max(8, this.hostility - 1.6);
        }
        continue;
      }
      const t = p.progress;
      p.x = p.fromX + (p.toX - p.fromX) * t + Math.sin(t * Math.PI) * p.curveArc;
      p.y = p.fromY + (p.toY - p.fromY) * t + Math.sin(t * Math.PI) * Math.abs(p.curveArc) * 0.45;
      p.z = p.fromZ + (p.toZ - p.fromZ) * t;
    }
  }

  private stepSparks(dt: number): void {
    for (const s of this.sparks) {
      if (!s.active) continue;
      s.life -= dt * 2.4;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vy -= 6.5 * dt;
      if (s.y < 0.05) s.y = 0.05;
    }
  }
}

export const rtsCombatSim = new RtsCombatSimulation();
