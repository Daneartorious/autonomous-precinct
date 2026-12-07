import type { AgentId, ZoneId } from '../types/simulation';

export const HQ_COLS = 24;
export const HQ_ROWS = 16;

export interface GridPoint {
  x: number;
  y: number;
}

export interface ZoneRect {
  id: ZoneId;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  w: number;
  h: number;
  accent: string;
  floorTint: string;
  waypoints: Array<{ x: number; y: number; label: string }>;
}

export const HQ_ZONES: Record<ZoneId, ZoneRect> = {
  ARMORY: {
    id: 'ARMORY',
    label: 'ARMORY & CYBER-RIG',
    sublabel: 'WEAPONS / DAMPENERS',
    x: 1,
    y: 1,
    w: 7,
    h: 6,
    accent: '#FF9E00',
    floorTint: 'rgba(255, 158, 0, 0.08)',
    waypoints: [
      { x: 3, y: 3, label: 'Mantis Calibration Bench' },
      { x: 5, y: 3, label: 'Weapon Rack Alpha' },
      { x: 3, y: 5, label: 'Neural Dampener Cradle' },
      { x: 6, y: 5, label: 'Armor Diagnostics' },
    ],
  },
  HOLOTABLE: {
    id: 'HOLOTABLE',
    label: 'HOLOTABLE & DISPATCH',
    sublabel: 'CITY TELEMETRY DECK',
    x: 8,
    y: 1,
    w: 8,
    h: 7,
    accent: '#00F0FF',
    floorTint: 'rgba(0, 240, 255, 0.09)',
    waypoints: [
      { x: 11, y: 2, label: 'Holotable North (Lead)' },
      { x: 14, y: 4, label: 'Holotable East (Netrun)' },
      { x: 11, y: 6, label: 'Holotable South (Breach)' },
      { x: 9, y: 4, label: 'Holotable West (Med)' },
    ],
  },
  MEDBAY: {
    id: 'MEDBAY',
    label: 'MEDBAY & PSYCH-EVAL',
    sublabel: 'NEURAL SUPPRESSION',
    x: 16,
    y: 1,
    w: 7,
    h: 6,
    accent: '#00FF9D',
    floorTint: 'rgba(0, 255, 157, 0.08)',
    waypoints: [
      { x: 18, y: 3, label: 'Psych-Eval Chair' },
      { x: 20, y: 3, label: 'Trauma Bio-Bed' },
      { x: 18, y: 5, label: 'ECG Telemetry Console' },
      { x: 21, y: 5, label: 'Sedative Locker' },
    ],
  },
  LOUNGE: {
    id: 'LOUNGE',
    label: 'DECOMPRESSION LOUNGE',
    sublabel: 'SYNTH-ESPRESSO / REST',
    x: 1,
    y: 8,
    w: 10,
    h: 7,
    accent: '#FCEE0A',
    floorTint: 'rgba(252, 238, 10, 0.06)',
    waypoints: [
      { x: 3, y: 10, label: 'Synth-Espresso Machine' },
      { x: 6, y: 11, label: 'Lounge Couch North' },
      { x: 8, y: 13, label: 'Lounge Couch South' },
      { x: 4, y: 13, label: 'Vending Terminal' },
    ],
  },
  AV_HANGAR: {
    id: 'AV_HANGAR',
    label: 'AV HANGAR BAY',
    sublabel: 'MAXTAC INTERCEPTOR PAD',
    x: 12,
    y: 8,
    w: 11,
    h: 7,
    accent: '#FF003C',
    floorTint: 'rgba(255, 0, 60, 0.07)',
    waypoints: [
      { x: 14, y: 10, label: 'AV Boarding Ramp West' },
      { x: 14, y: 12, label: 'AV Boarding Ramp South' },
      { x: 15, y: 9, label: 'Flight Deck Ready Line' },
      { x: 16, y: 13, label: 'Extraction Staging' },
    ],
  },
};

// Fixed Holotable meeting positions around the center hologram (tiles 11..12, 3..4)
export const HOLOTABLE_SEATS: Record<AgentId, GridPoint> = {
  vance: { x: 11, y: 2 },
  nyx: { x: 14, y: 4 },
  kael: { x: 11, y: 6 },
  sora: { x: 9, y: 4 },
};

export const INITIAL_AGENT_POSITIONS: Record<AgentId, GridPoint> = {
  vance: { x: 11, y: 2 },
  nyx: { x: 14, y: 4 },
  kael: { x: 3, y: 3 },
  sora: { x: 18, y: 3 },
};

export interface PropObstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind:
    | 'HOLOTABLE_CORE'
    | 'WEAPON_RACK'
    | 'BIO_BED'
    | 'COFFEE_BAR'
    | 'COUCH'
    | 'AV_PAD';
}

export const HQ_PROPS: PropObstacle[] = [
  { x: 11, y: 3, w: 2, h: 2, kind: 'HOLOTABLE_CORE' },
  { x: 2, y: 2, w: 2, h: 1, kind: 'WEAPON_RACK' },
  { x: 20, y: 2, w: 2, h: 1, kind: 'BIO_BED' },
  { x: 2, y: 9, w: 2, h: 1, kind: 'COFFEE_BAR' },
  { x: 6, y: 12, w: 2, h: 1, kind: 'COUCH' },
  { x: 17, y: 10, w: 4, h: 3, kind: 'AV_PAD' },
];

/**
 * 0 = walkable floor, 1 = solid wall/prop obstacle
 */
export function buildWalkabilityGrid(): Uint8Array {
  const grid = new Uint8Array(HQ_COLS * HQ_ROWS);
  const block = (x: number, y: number) => {
    if (x >= 0 && x < HQ_COLS && y >= 0 && y < HQ_ROWS) {
      grid[y * HQ_COLS + x] = 1;
    }
  };

  // Outer perimeter walls
  for (let x = 0; x < HQ_COLS; x++) {
    block(x, 0);
    block(x, HQ_ROWS - 1);
  }
  for (let y = 0; y < HQ_ROWS; y++) {
    block(0, y);
    block(HQ_COLS - 1, y);
  }

  // Internal glass partitions with wide doorways (2-tile gaps)
  // Armory | Holotable divider (x = 8, y = 1..6, door at y = 4..5)
  for (let y = 1; y <= 6; y++) {
    if (y !== 4 && y !== 5) block(8, y);
  }

  // Holotable | Medbay divider (x = 16, y = 1..6, door at y = 4..5)
  for (let y = 1; y <= 6; y++) {
    if (y !== 4 && y !== 5) block(16, y);
  }

  // North | South corridor wall (y = 7, wide doors into Lounge x=5..6, Center x=11..12, Hangar x=14..15)
  for (let x = 1; x < HQ_COLS - 1; x++) {
    const isDoor =
      (x >= 5 && x <= 6) || (x >= 10 && x <= 12) || (x >= 14 && x <= 15) || (x >= 18 && x <= 19);
    if (!isDoor) block(x, 7);
  }

  // Lounge | AV Hangar divider (x = 11, y = 8..14, door at y = 10..11)
  for (let y = 8; y <= 14; y++) {
    if (y !== 10 && y !== 11) block(11, y);
  }

  // Solid furniture props
  for (const prop of HQ_PROPS) {
    for (let dy = 0; dy < prop.h; dy++) {
      for (let dx = 0; dx < prop.w; dx++) {
        block(prop.x + dx, prop.y + dy);
      }
    }
  }

  return grid;
}

export const HQ_WALK_GRID = buildWalkabilityGrid();

export function isTileWalkable(x: number, y: number): boolean {
  if (x < 0 || x >= HQ_COLS || y < 0 || y >= HQ_ROWS) return false;
  return HQ_WALK_GRID[y * HQ_COLS + x] === 0;
}

export function pickZoneWaypoint(
  zone: ZoneId,
  agentId: AgentId,
  variantIndex = 0,
  occupiedPositions: GridPoint[] = [],
): { x: number; y: number; label: string } {
  if (zone === 'HOLOTABLE') {
    const seat = HOLOTABLE_SEATS[agentId];
    return { x: seat.x, y: seat.y, label: 'Holotable Station' };
  }
  const list = HQ_ZONES[zone].waypoints;
  const agentOffset = { vance: 0, nyx: 1, kael: 2, sora: 3 }[agentId];

  // Prefer a waypoint that is at least 1.25 tiles away from all other agents
  for (let i = 0; i < list.length; i++) {
    const candidate = list[(agentOffset + variantIndex + i) % list.length];
    const clash = occupiedPositions.some(
      (p) => Math.hypot(p.x - candidate.x, p.y - candidate.y) < 1.25,
    );
    if (!clash) return candidate;
  }

  return list[(agentOffset + variantIndex) % list.length];
}
