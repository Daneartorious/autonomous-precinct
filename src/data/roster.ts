import type {
  AffinityMatrix,
  AgentId,
  AgentState,
  EpisodicLedgerEntry,
} from '../types/simulation';

export const INITIAL_AGENTS: Record<AgentId, AgentState> = {
  vance: {
    id: 'vance',
    name: 'Vance',
    callsign: 'MAX-01',
    role: 'Squad Lead',
    accentColor: '#FCEE0A',
    personalitySummary:
      'Cold, protocol-driven tactical commander obsessed with minimizing civilian collateral and NCPD political fallout. Carries quiet guilt from a past botched Watson op.',
    voiceStyle:
      'Clipped military-police cadence, short tactical directives, dry stoicism, zero tolerance for reckless cowboy behavior.',
    conflictAxis: 'Clashes repeatedly with Kael over excessive force and ignored hold orders.',
    skills: [
      {
        id: 'tactical_command_link',
        name: 'Tactical Command Link',
        cyberware: 'Biodyne Command Co-Processor',
        tag: 'TACTICAL',
        description:
          'Coordinates tight perimeter locks and dampens squad cortisol spikes during high-threat briefings and firefights.',
        affectedPrimitives: ['PERIMETER_LOCK', 'HOSTAGE_STANDOFF'],
      },
      {
        id: 'kiroshi_ballistic_optics',
        name: 'Kiroshi Mk.4 Ballistic Optics',
        cyberware: 'Kiroshi Tactical Optics',
        tag: 'TACTICAL',
        description:
          'High-precision threat telemetry that lowers civilian collateral risk during engagements.',
        affectedPrimitives: ['PERIMETER_LOCK', 'FIREFIGHT_EXCHANGE'],
      },
      {
        id: 'protocol_override',
        name: 'Protocol Override',
        cyberware: 'NCPD Encrypted Command Sub-Link',
        tag: 'TRAIT',
        description:
          'Can halt rogue squad actions in the field when pairwise affinity remains above critical tension.',
        affectedPrimitives: ['ROGUE_ACTION'],
      },
    ],
    zone: 'HOLOTABLE',
    targetZone: 'HOLOTABLE',
    action: 'MONITOR_DECK',
    activityProgress: 40,
    cortisol: 32,
    chromeLoad: 38,
    fatigue: 24,
    gearCalibration: 92,
    injured: false,
    cyberpsychosisAlert: false,
    thought: 'Watson threat telemetry is creeping up again. Keep Kael on a short leash.',
    lastSpeech: 'Holotable telemetry synced. All units maintain readiness.',
    lastSpeechAt: 0,
    lastLlmCallAt: 0,
  },

  nyx: {
    id: 'nyx',
    name: 'Nyx',
    callsign: 'MAX-02',
    role: 'Netrunner',
    accentColor: '#00F0FF',
    personalitySummary:
      'Towering, heavily chromed netrunner with facial neural implants and a sharp, cynical streak. Uncovers corporate cover-ups behind cyberpsycho spikes while running on synthetic espresso.',
    voiceStyle:
      'Sarcastic, deadpan netrunner slang (ICE, daemon, flatline, Blackwall bleed). Drops dry observations in the Lounge.',
    conflictAxis:
      'Distrusts NCPD brass and Corpo Plaza politics; occasionally needles Vance for playing by corporate rules.',
    skills: [
      {
        id: 'cyberware_malfunction_daemon',
        name: 'Cyberware Malfunction Daemon',
        cyberware: 'NetWatch Netdriver Mk.5',
        tag: 'NETRUN',
        description:
          'Disables hostile Sandevistan and combat implants remotely without firing a single round.',
        affectedPrimitives: ['QUICKHACK_BREACH', 'CYBERWARE_MELTDOWN'],
      },
      {
        id: 'telemetry_siphon',
        name: 'NCPD Telemetry Siphon',
        cyberware: 'Deep-Packet Sub-Vocal Deck',
        tag: 'NETRUN',
        description:
          'Detects Signal Anomalies earlier at the Holotable and flags False Alarms or Corpo cover-ups.',
        affectedPrimitives: ['QUICKHACK_BREACH'],
      },
      {
        id: 'overclock_breach',
        name: 'Overclock Breach',
        cyberware: 'Synaptic Accelerator',
        tag: 'TRAIT',
        description:
          'Emergency high-output quickhack that ends standoffs rapidly at the cost of heavy chromeLoad and fatigue.',
        affectedPrimitives: ['QUICKHACK_BREACH', 'HOSTAGE_STANDOFF'],
      },
    ],
    zone: 'HOLOTABLE',
    targetZone: 'HOLOTABLE',
    action: 'MONITOR_DECK',
    activityProgress: 65,
    cortisol: 38,
    chromeLoad: 54,
    fatigue: 58,
    gearCalibration: 88,
    injured: false,
    cyberpsychosisAlert: false,
    thought: 'Three encrypted Militech pings in Kabuki within ten minutes. Not a coincidence.',
    lastSpeech: 'Scrubbing NCPD dispatch chatter. Half of it is corpo noise.',
    lastSpeechAt: 0,
    lastLlmCallAt: 0,
  },

  kael: {
    id: 'kael',
    name: 'Kael',
    callsign: 'MAX-03',
    role: 'Agile Mantis Breacher',
    accentColor: '#FF003C',
    personalitySummary:
      'Fast, lean medium-armored cyborg built for lethal Mantis Blade agility—walking the razor edge of cyberpsychosis. Blunt dark humor, restless when idle, despises mandatory psych evals.',
    voiceStyle:
      'Gravelly, gallows humor, aggressive shorthand. Respects raw competence, mocks hesitation.',
    conflictAxis:
      'Resents Sora trying to sedate/ground him and clashes with Vance over restraint protocols.',
    skills: [
      {
        id: 'mantis_berserk_breach',
        name: 'Mantis / Berserk Breach',
        cyberware: 'MaxTac Thermal Mantis Blades + Berserk OS',
        tag: 'BREACH',
        description:
          'Dominates frontal breaches and heavy firefights against heavily chromed cyberpsychos.',
        affectedPrimitives: ['HEAVY_BREACH', 'FIREFIGHT_EXCHANGE'],
      },
      {
        id: 'kinetic_subdermal_plating',
        name: 'Kinetic Subdermal Plating',
        cyberware: 'Militech Subdermal Armor',
        tag: 'BREACH',
        description:
          'High resistance to shrapnel and gunfire, though aggressive combat accelerates chromeLoad build-up.',
        affectedPrimitives: ['FIREFIGHT_EXCHANGE', 'HEAVY_BREACH'],
      },
      {
        id: 'edgerunner_volatility',
        name: 'Edge-Runner Volatility',
        cyberware: 'Overclocked Adrenal Booster',
        tag: 'TRAIT',
        description:
          'Double-edged trait: above 75 chromeLoad, Kael may trigger a Rogue Action and breach ahead of orders.',
        affectedPrimitives: ['ROGUE_ACTION', 'HEAVY_BREACH'],
      },
    ],
    zone: 'ARMORY',
    targetZone: 'ARMORY',
    action: 'CALIBRATE_GEAR',
    activityProgress: 25,
    cortisol: 49,
    chromeLoad: 72,
    fatigue: 28,
    gearCalibration: 84,
    injured: false,
    cyberpsychosisAlert: false,
    thought: 'Left blade actuator still twitches. If Sora waves a sedative hypo at me again I am walking.',
    lastSpeech: 'Mantis servo sync at 94%. Ready to drop.',
    lastSpeechAt: 0,
    lastLlmCallAt: 0,
  },

  sora: {
    id: 'sora',
    name: 'Sora',
    callsign: 'MAX-04',
    role: 'Trauma & Psych-Tech',
    accentColor: '#00FF9D',
    personalitySummary:
      'Clinical yet genuinely empathetic neural specialist. Calm under fire and firmly willing to invoke medical grounding authority when an operative drifts too close to psychosis.',
    voiceStyle:
      'Measured, precise medical/psychiatric phrasing (cortisol spike, synaptic drift, dissociative loop).',
    conflictAxis:
      'Constantly monitors Kael’s neural load and pushes back against Overwatch overrides that deploy exhausted units.',
    skills: [
      {
        id: 'synaptic_deescalation',
        name: 'Synaptic De-Escalation',
        cyberware: 'Vocal-Modulator & Bio-Scanner',
        tag: 'TRAUMA',
        description:
          'Unlocks and boosts non-lethal de-escalation attempts, enabling panicked cyberpsychos to surrender.',
        affectedPrimitives: ['DE_ESCALATION_TALK', 'SUBJECT_SURRENDER'],
      },
      {
        id: 'trauma_stabilizer',
        name: 'Trauma Stabilizer',
        cyberware: 'Trauma Team Spec Bio-Injector',
        tag: 'TRAUMA',
        description:
          'Rapidly stabilizes injured operatives in the field and doubles cortisol/chromeLoad recovery in Medbay.',
        affectedPrimitives: ['SQUAD_INJURY'],
      },
      {
        id: 'medical_grounding_authority',
        name: 'Medical Grounding Authority',
        cyberware: 'MaxTac Neural Kill-Switch Key',
        tag: 'TRAIT',
        description:
          'Authorized to intervene and sedate operatives during HQ cyberpsychosis flare-ups (chromeLoad >= 90).',
        affectedPrimitives: ['ROGUE_ACTION', 'SUBJECT_SURRENDER'],
      },
    ],
    zone: 'MEDBAY',
    targetZone: 'MEDBAY',
    action: 'PSY_EVAL',
    activityProgress: 50,
    cortisol: 22,
    chromeLoad: 29,
    fatigue: 30,
    gearCalibration: 96,
    injured: false,
    cyberpsychosisAlert: false,
    thought: 'Kael’s neural latency drifted another 4ms since Kabuki. He is overdue for suppression therapy.',
    lastSpeech: 'Neural dampener cradle calibrated. Bio-telemetry nominal.',
    lastSpeechAt: 0,
    lastLlmCallAt: 0,
  },
};

export const INITIAL_AFFINITY_MATRIX: AffinityMatrix = {
  vance: { vance: 100, nyx: 24, kael: -28, sora: 46 },
  nyx: { vance: 18, nyx: 100, kael: 12, sora: 40 },
  kael: { vance: -32, nyx: 16, kael: 100, sora: -14 },
  sora: { vance: 44, nyx: 38, kael: 8, sora: 100 },
};

export const INITIAL_EPISODIC_LEDGER: EpisodicLedgerEntry[] = [
  {
    id: 'ledger-seed-1',
    timestamp: Date.now() - 42 * 60_000,
    simTimeLabel: '21:18',
    category: 'MISSION',
    summary:
      'Kabuki Market: Kael breached early against a chromed scav; took shrapnel to the shoulder before Sora stabilized him under fire.',
    involvedAgents: ['kael', 'sora', 'vance'],
    districtId: 'kabuki_market',
    outcome: 'NEUTRALIZED_LETHAL',
  },
  {
    id: 'ledger-seed-2',
    timestamp: Date.now() - 19 * 60_000,
    simTimeLabel: '21:41',
    category: 'HQ_CONFLICT',
    summary:
      'Precinct Holotable: Nyx flagged a scrubbed Militech firmware signature in NCPD logs; Vance ordered the file sealed pending internal review.',
    involvedAgents: ['nyx', 'vance'],
    districtId: 'corpo_plaza',
  },
];
