import type { DistrictId, DistrictState, SituationSeed } from '../types/simulation';

export const INITIAL_DISTRICTS: Record<DistrictId, DistrictState> = {
  watson_industrial: {
    id: 'watson_industrial',
    name: 'Watson Industrial',
    code: 'SEC-01',
    threatIndex: 38,
    corporateHeat: 24,
    civilianDensity: 46,
    signatureTrait: 'Automated docks, black-market chrome clinics, sparse NCPD patrol coverage.',
  },
  kabuki_market: {
    id: 'kabuki_market',
    name: 'Kabuki Market',
    code: 'SEC-02',
    threatIndex: 44,
    corporateHeat: 30,
    civilianDensity: 84,
    signatureTrait: 'Dense vertical alleys, high civilian collateral risk, illicit ripperdoc subnets.',
  },
  corpo_plaza: {
    id: 'corpo_plaza',
    name: 'Corpo Plaza',
    code: 'SEC-03',
    threatIndex: 22,
    corporateHeat: 88,
    civilianDensity: 68,
    signatureTrait: 'Extreme corporate surveillance, Arasaka/Militech legal scrutiny on lethal force.',
  },
  heywood_glen: {
    id: 'heywood_glen',
    name: 'Heywood Glen',
    code: 'SEC-04',
    threatIndex: 31,
    corporateHeat: 42,
    civilianDensity: 72,
    signatureTrait: 'Mid-rise residential towers, mixed NCPD and Valentinos turf boundaries.',
  },
  pacifica_edge: {
    id: 'pacifica_edge',
    name: 'Pacifica Edge',
    code: 'SEC-05',
    threatIndex: 56,
    corporateHeat: 14,
    civilianDensity: 34,
    signatureTrait: 'Near-zero NCPD authority, hostile subnet interference, heavy gang presence.',
  },
  westbrook: {
    id: 'westbrook',
    name: 'Westbrook',
    code: 'SEC-06',
    threatIndex: 27,
    corporateHeat: 64,
    civilianDensity: 76,
    signatureTrait: 'High-end neon entertainment strip, VIP bystanders, rapid Trauma Team response.',
  },
};

export const SITUATION_SEEDS: Omit<SituationSeed, 'id'>[] = [
  {
    archetype: 'PANICKED_DOCKWORKER',
    subjectLabel: 'Dockworker — Defective Black-Market Mantis Blades',
    initialIntel:
      'Subject barricaded inside a loading bay after neural dampener failure. Terrified and pleading over open comms.',
    complianceLikelihood: 'HIGH',
    isPotentialFalseAlarm: false,
  },
  {
    archetype: 'SANDEVISTAN_VET',
    subjectLabel: 'Ex-Militech Vet — Military-Grade Sandevistan',
    initialIntel:
      'Two NCPD patrol cars flatlined in 4 seconds. Extreme reflex telemetry detected; high lethality risk.',
    complianceLikelihood: 'LOW',
    isPotentialFalseAlarm: false,
  },
  {
    archetype: 'BLACKWALL_NETRUNNER',
    subjectLabel: 'Burned-Out Netrunner — Rogue ICE Feedback Loop',
    initialIntel:
      'Local subnet frying nearby civilians’ optics. Subject is immobile in an ice bath but weaponizing local security turrets.',
    complianceLikelihood: 'MEDIUM',
    isPotentialFalseAlarm: false,
  },
  {
    archetype: 'HOSTAGE_EXEC',
    subjectLabel: 'Terminated Corpo Exec — Prototype Reflex Booster',
    initialIntel:
      'Subject holding two HR auditors on a skybridge after sudden implant deactivation notice.',
    complianceLikelihood: 'MEDIUM',
    isPotentialFalseAlarm: false,
  },
  {
    archetype: 'GHOST_SIGNAL_BAIT',
    subjectLabel: 'Spoofed Cyberpsychosis Telemetry — Unverified Source',
    initialIntel:
      'NCPD dispatch flagged a Class-4 spike, but thermal returns look artificially looped. Possible false alarm or scavenger bait.',
    complianceLikelihood: 'HIGH',
    isPotentialFalseAlarm: true,
  },
  {
    archetype: 'CHROME_BERSERKER',
    subjectLabel: 'Full-Borg Merc — Adrenal Overdrive',
    initialIntel:
      'Heavy subdermal plating shrugging off NCPD small arms. Pushing straight toward a crowded transit platform.',
    complianceLikelihood: 'LOW',
    isPotentialFalseAlarm: false,
  },
];

export function pickRandomSituationSeed(): SituationSeed {
  const base = SITUATION_SEEDS[Math.floor(Math.random() * SITUATION_SEEDS.length)];
  return {
    ...base,
    id: `seed-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
  };
}
