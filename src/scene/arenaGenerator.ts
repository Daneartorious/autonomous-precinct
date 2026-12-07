import type { DistrictId } from '../types/simulation';

export type CoverKind =
  | 'CRATE'
  | 'BARRIER'
  | 'CONTAINER'
  | 'STALL'
  | 'GLASS_DIVIDER'
  | 'PILLAR';

export interface ArenaCoverProp {
  id: string;
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  kind: CoverKind;
  color: string;
  accent: string;
  // Precomputed safe tactical cover anchor on the squad (+Z) side of this prop
  coverSpot: { x: number; z: number };
}

export interface ArenaPerimeterBuilding {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  neonColor: string;
  hasBillboard: boolean;
  billboardColor: string;
}

export interface ArenaNeonSign {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  rotY: number;
  color: string;
}

export interface DistrictBiomeConfig {
  id: DistrictId;
  label: string;
  groundTint: string;
  gridColor: string;
  fogColor: string;
  ambientColor: string;
  primaryNeon: string;
  secondaryNeon: string;
  rainEnabled: boolean;
  coverKinds: CoverKind[];
}

export interface SeededArenaData {
  seedCode: string;
  biome: DistrictBiomeConfig;
  covers: ArenaCoverProp[];
  perimeterBuildings: ArenaPerimeterBuilding[];
  neonSigns: ArenaNeonSign[];
  squadCoverSpots: Array<{ x: number; z: number }>;
  flankWaypoints: Array<{ x: number; z: number }>;
  hostileAnchor: { x: number; z: number };
  turretSpots: Array<{ x: number; z: number }>;
}

const DISTRICT_BIOMES: Record<DistrictId, DistrictBiomeConfig> = {
  kabuki_market: {
    id: 'kabuki_market',
    label: 'KABUKI NEON ALLEY',
    groundTint: '#111626',
    gridColor: '#FF2A85',
    fogColor: '#0c0d1f',
    ambientColor: '#91a5d9',
    primaryNeon: '#FF2A85',
    secondaryNeon: '#00F0FF',
    rainEnabled: true,
    coverKinds: ['STALL', 'CRATE', 'BARRIER'],
  },
  corpo_plaza: {
    id: 'corpo_plaza',
    label: 'CORPO PLAZA SKYBRIDGE',
    groundTint: '#142033',
    gridColor: '#00F0FF',
    fogColor: '#081224',
    ambientColor: '#a8cdf2',
    primaryNeon: '#00F0FF',
    secondaryNeon: '#FCEE0A',
    rainEnabled: false,
    coverKinds: ['GLASS_DIVIDER', 'PILLAR', 'BARRIER'],
  },
  watson_industrial: {
    id: 'watson_industrial',
    label: 'WATSON CARGO YARD',
    groundTint: '#191a24',
    gridColor: '#FF9E00',
    fogColor: '#12111d',
    ambientColor: '#b8a99e',
    primaryNeon: '#FF9E00',
    secondaryNeon: '#FCEE0A',
    rainEnabled: true,
    coverKinds: ['CONTAINER', 'CRATE', 'BARRIER'],
  },
  pacifica_edge: {
    id: 'pacifica_edge',
    label: 'PACIFICA COMBAT ZONE',
    groundTint: '#1a151c',
    gridColor: '#FF003C',
    fogColor: '#140b16',
    ambientColor: '#b591a8',
    primaryNeon: '#FF003C',
    secondaryNeon: '#9D4EDD',
    rainEnabled: true,
    coverKinds: ['PILLAR', 'BARRIER', 'CRATE'],
  },
  heywood_glen: {
    id: 'heywood_glen',
    label: 'HEYWOOD COURTYARD',
    groundTint: '#181c29',
    gridColor: '#FCEE0A',
    fogColor: '#101222',
    ambientColor: '#b4c2d9',
    primaryNeon: '#FCEE0A',
    secondaryNeon: '#00FF9D',
    rainEnabled: false,
    coverKinds: ['BARRIER', 'STALL', 'PILLAR'],
  },
  westbrook: {
    id: 'westbrook',
    label: 'WESTBROOK NEON PLAZA',
    groundTint: '#17152b',
    gridColor: '#9D4EDD',
    fogColor: '#0e0b21',
    ambientColor: '#b3a3e0',
    primaryNeon: '#FF2A85',
    secondaryNeon: '#9D4EDD',
    rainEnabled: true,
    coverKinds: ['GLASS_DIVIDER', 'STALL', 'BARRIER'],
  },
};

function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a deterministic, playable Night City combat sector from (districtId + incidentId seed).
 * Guarantees open central drop-lane & computes valid tactical cover spots for RTS squad AI.
 */
export function generateSeededArena(
  districtId: DistrictId,
  seedString: string,
): SeededArenaData {
  const hash = hashString(`${districtId}:${seedString}`);
  const rng = mulberry32(hash);
  const biome = DISTRICT_BIOMES[districtId];
  const seedCode = `NC-${(hash % 9000 + 1000).toString(16).toUpperCase()}`;

  const covers: ArenaCoverProp[] = [];
  const candidateSlots: Array<[number, number]> = [
    [-3.6, 1.4],
    [-1.4, 2.2],
    [1.6, 2.1],
    [3.8, 1.2],
    [-4.6, -1.4],
    [4.6, -1.6],
    [-2.4, -1.9],
    [2.5, -1.8],
    [-3.2, 4.2],
    [3.1, 4.1],
  ];

  // Pick 7-8 varied tactical cover props with slight seeded jitter
  const count = 7 + Math.floor(rng() * 2);
  for (let i = 0; i < count && i < candidateSlots.length; i++) {
    const [bx, bz] = candidateSlots[i];
    const x = bx + (rng() - 0.5) * 0.65;
    const z = bz + (rng() - 0.5) * 0.55;
    const kind = biome.coverKinds[Math.floor(rng() * biome.coverKinds.length)];

    let w = 1.4;
    let h = 0.95;
    let d = 0.68;
    let color = '#1e283d';

    if (kind === 'CONTAINER') {
      w = 2.1;
      h = 1.35;
      d = 0.95;
      color = rng() > 0.5 ? '#2d2633' : '#213042';
    } else if (kind === 'STALL') {
      w = 1.85;
      h = 1.15;
      d = 0.85;
      color = '#241c38';
    } else if (kind === 'GLASS_DIVIDER') {
      w = 2.0;
      h = 1.05;
      d = 0.24;
      color = '#12334a';
    } else if (kind === 'PILLAR') {
      w = 0.95;
      h = 2.1;
      d = 0.95;
      color = '#262b38';
    } else if (kind === 'BARRIER') {
      w = 1.75;
      h = 0.85;
      d = 0.45;
      color = '#20293b';
    }

    const accent = rng() > 0.45 ? biome.primaryNeon : biome.secondaryNeon;
    covers.push({
      id: `cov-${i}`,
      x,
      z,
      w,
      h,
      d,
      rotY: (rng() - 0.5) * 0.22,
      kind,
      color,
      accent,
      // Squad takes cover cleanly behind (+Z side) of each cover prop
      coverSpot: { x, z: z + d * 0.5 + 0.78 },
    });
  }

  // Extract 4 prime cover spots for the 4 MaxTac operatives
  const squadCoverSpots = covers.slice(0, 4).map((c) => c.coverSpot);
  while (squadCoverSpots.length < 4) {
    squadCoverSpots.push({ x: -3 + squadCoverSpots.length * 2, z: 3.0 });
  }

  // Flanking lanes for Kael's curved Mantis Blade approaches
  const flankWaypoints = [
    { x: -5.4, z: -0.6 },
    { x: 5.4, z: -0.8 },
    { x: -3.2, z: -3.2 },
    { x: 3.2, z: -3.2 },
  ];

  // Surrounding Cyberpunk Street Perimeter Buildings (12 varied silhouettes framing the block)
  const perimeterBuildings: ArenaPerimeterBuilding[] = [];
  const ringAngles = 12;
  for (let i = 0; i < ringAngles; i++) {
    const angle = (i / ringAngles) * Math.PI * 2 + (rng() - 0.5) * 0.14;
    // Leave a slight opening toward the camera (+Z south) so camera view is never obstructed
    if (Math.sin(angle) > 0.68 && Math.abs(Math.cos(angle)) < 0.55) continue;

    const radius = 11.2 + rng() * 2.6;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 0.8;
    const w = 2.6 + rng() * 2.4;
    const d = 2.4 + rng() * 2.2;
    const h = 4.5 + rng() * 9.5;
    const neonColor = i % 2 === 0 ? biome.primaryNeon : biome.secondaryNeon;
    const billboardColor = rng() > 0.5 ? '#FCEE0A' : biome.primaryNeon;

    perimeterBuildings.push({
      x,
      z,
      w,
      h,
      d,
      color: '#12192b',
      neonColor,
      hasBillboard: rng() > 0.35,
      billboardColor,
    });
  }

  // Floating vertical street neon signboards along the alley/plaza edges
  const neonSigns: ArenaNeonSign[] = [];
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    neonSigns.push({
      x: side * (7.4 + rng() * 1.4),
      y: 2.2 + rng() * 2.2,
      z: -5.5 + i * 2.1,
      w: 0.25,
      h: 1.5 + rng() * 1.4,
      rotY: side * -0.15,
      color: i % 3 === 0 ? '#FCEE0A' : i % 2 === 0 ? biome.primaryNeon : biome.secondaryNeon,
    });
  }

  return {
    seedCode,
    biome,
    covers,
    perimeterBuildings,
    neonSigns,
    squadCoverSpots,
    flankWaypoints,
    hostileAnchor: { x: (rng() - 0.5) * 1.4, z: -4.2 },
    turretSpots: [
      { x: -3.2, z: -4.6 },
      { x: 3.2, z: -4.6 },
    ],
  };
}
