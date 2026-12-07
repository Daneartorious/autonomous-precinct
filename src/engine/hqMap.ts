import type { AgentId, ZoneId } from '../types/simulation';

// Expanded 28x16 Penthouse Precinct to house the full-scale Militech Manticore MaxTac AV
export const HQ_COLS = 28;
export const HQ_ROWS = 16;

export interface GridPoint {
  x: number;
  y: number;
}

export interface AabbCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  isAvHull?: boolean;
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

// AV centered in expanded Hangar Bay (tiles 19..24 x 9..13, oriented facing +X/-Z or +Z)
// AV parked facing +Z (nose South-East / South, doors on Left = -X side & Right = +X side!)
export const AV_CENTER_GRID = { x: 20.5, y: 11.2 };

// Boarding Staging Points: 2 agents enter LEFT side door (-X), 2 enter RIGHT side door (+X)
export const AV_BOARDING_ASSIGNMENT: Record<
  AgentId,
  { side: 'LEFT' | 'RIGHT'; approach: GridPoint; cabinSeat: GridPoint }
> = {
  // Left side door (-X, x ~ 17.4) -> Nyx & Sora
  nyx: {
    side: 'LEFT',
    approach: { x: 17, y: 10 },
    cabinSeat: { x: 19.7, y: 10.6 },
  },
  sora: {
    side: 'LEFT',
    approach: { x: 17, y: 12 },
    cabinSeat: { x: 19.7, y: 11.8 },
  },
  // Right side door (+X, x ~ 23.8) -> Vance & Kael
  vance: {
    side: 'RIGHT',
    approach: { x: 24, y: 10 },
    cabinSeat: { x: 21.3, y: 10.6 },
  },
  kael: {
    side: 'RIGHT',
    approach: { x: 24, y: 12 },
    cabinSeat: { x: 21.3, y: 11.8 },
  },
};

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
      { x: 2, y: 4, label: 'Mantis Calibration Bench' },
      { x: 4, y: 4, label: 'Weapon Rack Alpha' },
      { x: 6, y: 4, label: 'Neural Dampener Cradle' },
      { x: 3, y: 6, label: 'Armor Diagnostics' },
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
    w: 11,
    h: 6,
    accent: '#00FF9D',
    floorTint: 'rgba(0, 255, 157, 0.08)',
    waypoints: [
      { x: 18, y: 4, label: 'Psych-Eval Chair' },
      { x: 20, y: 4, label: 'Trauma Bio-Bed' },
      { x: 23, y: 4, label: 'ECG Telemetry Console' },
      { x: 22, y: 6, label: 'Sedative Locker' },
    ],
  },
  LOUNGE: {
    id: 'LOUNGE',
    label: 'DECOMPRESSION LOUNGE',
    sublabel: 'SYNTH-ESPRESSO / REST',
    x: 1,
    y: 8,
    w: 11,
    h: 7,
    accent: '#FCEE0A',
    floorTint: 'rgba(252, 238, 10, 0.06)',
    waypoints: [
      { x: 4, y: 10, label: 'Synth-Espresso Machine' },
      { x: 9, y: 10, label: 'Lounge Coffee Table' },
      { x: 9, y: 13, label: 'Lounge Couch East' },
      { x: 4, y: 13, label: 'Vending Terminal' },
    ],
  },
  AV_HANGAR: {
    id: 'AV_HANGAR',
    label: 'AV HANGAR BAY',
    sublabel: 'MANTICORE MAXTAC FLIGHT DECK',
    x: 13,
    y: 8,
    w: 14,
    h: 7,
    accent: '#FF003C',
    floorTint: 'rgba(255, 0, 60, 0.07)',
    waypoints: [
      { x: 16, y: 10, label: 'Left Boarding Lane North' },
      { x: 16, y: 12, label: 'Left Boarding Lane South' },
      { x: 25, y: 10, label: 'Right Boarding Lane North' },
      { x: 25, y: 12, label: 'Right Boarding Lane South' },
    ],
  },
};

export const HOLOTABLE_SEATS: Record<AgentId, GridPoint> = {
  vance: { x: 11, y: 2 },
  nyx: { x: 14, y: 4 },
  kael: { x: 11, y: 6 },
  sora: { x: 9, y: 4 },
};

export const INITIAL_AGENT_POSITIONS: Record<AgentId, GridPoint> = {
  vance: { x: 11, y: 2 },
  nyx: { x: 14, y: 4 },
  kael: { x: 4, y: 4 },
  sora: { x: 20, y: 4 },
};

export interface PropObstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind:
    | 'HOLOTABLE_CORE'
    | 'DISPATCH_DESK'
    | 'WEAPON_RACK'
    | 'WORKBENCH'
    | 'BIO_BED'
    | 'PSYCH_CHAIR'
    | 'COFFEE_BAR'
    | 'COUCH'
    | 'COFFEE_TABLE'
    | 'AV_HULL';
}

// Synchronized 1:1 with PrecinctHqScene furniture & Manticore AV footprint!
export const HQ_PROPS: PropObstacle[] = [
  { x: 11, y: 3, w: 2, h: 2, kind: 'HOLOTABLE_CORE' },
  { x: 9, y: 1, w: 2, h: 1, kind: 'DISPATCH_DESK' },
  { x: 13, y: 1, w: 2, h: 1, kind: 'DISPATCH_DESK' },
  { x: 1, y: 1, w: 3, h: 2, kind: 'WEAPON_RACK' },
  { x: 5, y: 1, w: 2, h: 2, kind: 'WORKBENCH' },
  { x: 17, y: 1, w: 2, h: 2, kind: 'PSYCH_CHAIR' },
  { x: 20, y: 1, w: 3, h: 2, kind: 'BIO_BED' },
  { x: 1, y: 8, w: 4, h: 2, kind: 'COFFEE_BAR' },
  { x: 5, y: 11, w: 3, h: 2, kind: 'COUCH' },
  { x: 6, y: 13, w: 2, h: 1, kind: 'COFFEE_TABLE' },
  // Massive Militech Manticore AV Footprint (tiles 18..23 x 9..13)
  { x: 18, y: 9, w: 5, h: 5, kind: 'AV_HULL' },
];

export function buildWalkabilityGridAndColliders(): {
  grid: Uint8Array;
  colliders: AabbCollider[];
} {
  const grid = new Uint8Array(HQ_COLS * HQ_ROWS);
  const colliders: AabbCollider[] = [];

  const blockTile = (x: number, y: number) => {
    if (x >= 0 && x < HQ_COLS && y >= 0 && y < HQ_ROWS) {
      grid[y * HQ_COLS + x] = 1;
    }
  };

  // Outer perimeter walls (tiles 0 and max)
  for (let x = 0; x < HQ_COLS; x++) {
    blockTile(x, 0);
    blockTile(x, HQ_ROWS - 1);
  }
  for (let y = 0; y < HQ_ROWS; y++) {
    blockTile(0, y);
    blockTile(HQ_COLS - 1, y);
  }

  // Outer perimeter solid AABB bounds
  colliders.push(
    { id: 'wall-north', minX: 0, maxX: HQ_COLS, minY: 0, maxY: 0.9 },
    { id: 'wall-south', minX: 0, maxX: HQ_COLS, minY: HQ_ROWS - 0.9, maxY: HQ_ROWS },
    { id: 'wall-west', minX: 0, maxX: 0.9, minY: 0, maxY: HQ_ROWS },
    { id: 'wall-east', minX: HQ_COLS - 0.9, maxX: HQ_COLS, minY: 0, maxY: HQ_ROWS },
  );

  // Internal glass partitions matching PrecinctHqScene doorways!
  // 1) Armory | Holotable divider (x = 8, solid at y = 1..3, doorway at y = 4..6)
  for (let y = 1; y <= 3; y++) blockTile(8, y);
  colliders.push({ id: 'part-armory-holo', minX: 7.75, maxX: 8.25, minY: 0.8, maxY: 3.9 });

  // 2) Holotable | Medbay divider (x = 16, solid at y = 1..3, doorway at y = 4..6)
  for (let y = 1; y <= 3; y++) blockTile(16, y);
  colliders.push({ id: 'part-holo-med', minX: 15.75, maxX: 16.25, minY: 0.8, maxY: 3.9 });

  // 3) North | South corridor wall (y = 7, wide doors at x = 5..7, 10..12, 15..17, 23..25)
  for (let x = 1; x < HQ_COLS - 1; x++) {
    const isDoor =
      (x >= 5 && x <= 7) ||
      (x >= 10 && x <= 12) ||
      (x >= 15 && x <= 17) ||
      (x >= 23 && x <= 25);
    if (!isDoor) blockTile(x, 7);
  }
  colliders.push(
    { id: 'part-ns-1', minX: 0.8, maxX: 4.85, minY: 6.75, maxY: 7.25 },
    { id: 'part-ns-2', minX: 8.15, maxX: 9.85, minY: 6.75, maxY: 7.25 },
    { id: 'part-ns-3', minX: 13.15, maxX: 14.85, minY: 6.75, maxY: 7.25 },
    { id: 'part-ns-4', minX: 18.15, maxX: 22.85, minY: 6.75, maxY: 7.25 },
    { id: 'part-ns-5', minX: 26.15, maxX: HQ_COLS - 0.8, minY: 6.75, maxY: 7.25 },
  );

  // 4) Lounge | AV Hangar divider (x = 12, solid at y = 11..14, wide door at y = 8..10)
  for (let y = 11; y <= 14; y++) blockTile(12, y);
  colliders.push({ id: 'part-lounge-hangar', minX: 11.75, maxX: 12.25, minY: 10.9, maxY: HQ_ROWS - 0.8 });

  // 5) Solid Furniture Props & Manticore AV Hull
  HQ_PROPS.forEach((prop, idx) => {
    for (let dy = 0; dy < prop.h; dy++) {
      for (let dx = 0; dx < prop.w; dx++) {
        blockTile(prop.x + dx, prop.y + dy);
      }
    }
    colliders.push({
      id: `prop-${prop.kind}-${idx}`,
      minX: prop.x - 0.12,
      maxX: prop.x + prop.w - 0.88,
      minY: prop.y - 0.12,
      maxY: prop.y + prop.h - 0.88,
      isAvHull: prop.kind === 'AV_HULL',
    });
  });

  return { grid, colliders };
}

const BUILT = buildWalkabilityGridAndColliders();
export const HQ_WALK_GRID = BUILT.grid;
export const HQ_COLLIDERS = BUILT.colliders;

export function isTileWalkable(x: number, y: number): boolean {
  if (x < 0 || x >= HQ_COLS || y < 0 || y >= HQ_ROWS) return false;
  return HQ_WALK_GRID[y * HQ_COLS + x] === 0;
}

/**
 * Push a character circle (radius = 0.36 tiles) strictly outside all walls, partitions & furniture AABBs
 * so characters can NEVER walk through or clip inside walls/objects!
 */
export function resolveStaticWallAndPropCollisions(
  x: number,
  y: number,
  ignoreAvHull = false,
): { x: number; y: number } {
  const radius = 0.38;
  let cx = Math.max(1.0, Math.min(HQ_COLS - 2.0, x));
  let cy = Math.max(1.0, Math.min(HQ_ROWS - 2.0, y));

  for (let pass = 0; pass < 2; pass++) {
    for (const box of HQ_COLLIDERS) {
      if (ignoreAvHull && box.isAvHull) continue;

      const closestX = Math.max(box.minX, Math.min(cx, box.maxX));
      const closestY = Math.max(box.minY, Math.min(cy, box.maxY));
      const dx = cx - closestX;
      const dy = cy - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          cx += (dx / dist) * push;
          cy += (dy / dist) * push;
        } else {
          // Center is deep inside AABB — eject along shallowest axis
          const penLeft = Math.abs(cx - box.minX);
          const penRight = Math.abs(box.maxX - cx);
          const penTop = Math.abs(cy - box.minY);
          const penBottom = Math.abs(box.maxY - cy);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) cx = box.minX - radius;
          else if (minPen === penRight) cx = box.maxX + radius;
          else if (minPen === penTop) cy = box.minY - radius;
          else cy = box.maxY + radius;
        }
      }
    }
  }

  return { x: cx, y: cy };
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
  if (zone === 'AV_HANGAR') {
    const assign = AV_BOARDING_ASSIGNMENT[agentId];
    return {
      x: assign.approach.x,
      y: assign.approach.y,
      label: `${assign.side} AV Door`,
    };
  }
  const list = HQ_ZONES[zone].waypoints;
  const agentOffset = { vance: 0, nyx: 1, kael: 2, sora: 3 }[agentId];

  for (let i = 0; i < list.length; i++) {
    const candidate = list[(agentOffset + variantIndex + i) % list.length];
    const clash = occupiedPositions.some(
      (p) => Math.hypot(p.x - candidate.x, p.y - candidate.y) < 1.25,
    );
    if (!clash) return candidate;
  }

  return list[(agentOffset + variantIndex) % list.length];
}
