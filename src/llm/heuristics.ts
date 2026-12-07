import type {
  AgentIntentOutput,
  BanterExchangeOutput,
  FieldDirectorOutput,
  SquadMeetingOutput,
  TacticalBriefingOutput,
} from '../schemas/llmSchemas';
import type {
  AgentId,
  AgentState,
  DistrictState,
  EpisodicLedgerEntry,
  SituationSeed,
  StandingPosture,
  TacticalApproach,
  ZoneId,
} from '../types/simulation';

export function heuristicAgentIntent(params: {
  agent: AgentState;
  standingPosture: StandingPosture;
  overwatchOrder?: string;
}): AgentIntentOutput {
  const { agent, standingPosture, overwatchOrder } = params;

  if (overwatchOrder) {
    const lower = overwatchOrder.toLowerCase();
    if (lower.includes('medbay') || lower.includes('eval') || lower.includes('sora')) {
      if (agent.id === 'kael' && agent.chromeLoad >= 75) {
        return {
          thought: 'Overwatch is siding with Sora again. Fine, five minutes on the table, no sedatives.',
          action: 'MOVE_TO_ZONE',
          targetZone: 'MEDBAY',
          speech: 'Copy, Overwatch. Heading to Medbay—tell Sora to keep the hypos holstered.',
          targetAgentId: 'sora',
          cortisolDelta: 6,
          affinityDelta: -4,
        };
      }
      return {
        thought: 'Direct order from Overwatch. Routing to Medbay for neural calibration.',
        action: 'PSY_EVAL',
        targetZone: 'MEDBAY',
        speech: 'Acknowledged, Overwatch. Moving to Medbay now.',
        cortisolDelta: -3,
      };
    }

    if (lower.includes('armory') || lower.includes('gear') || lower.includes('weapon')) {
      return {
        thought: 'Overwatch wants combat readiness checked. Heading to Armory racks.',
        action: 'CALIBRATE_GEAR',
        targetZone: 'ARMORY',
        speech: 'Copy that. Running full weapon and chrome diagnostics in Armory.',
        cortisolDelta: -1,
      };
    }

    if (lower.includes('rest') || lower.includes('lounge') || lower.includes('coffee')) {
      return {
        thought: 'Rare break authorized by Overwatch. Taking ten in the Lounge.',
        action: 'REST_LOUNGE',
        targetZone: 'LOUNGE',
        speech: 'Copy, Overwatch. Decompressing in the Lounge.',
        cortisolDelta: -5,
      };
    }

    return {
      thought: `Processing Overwatch directive: "${overwatchOrder.slice(0, 60)}".`,
      action: 'MONITOR_DECK',
      targetZone: 'HOLOTABLE',
      speech:
        agent.id === 'nyx'
          ? 'Heard you, Overwatch. Pulling the telemetry feeds onto the deck.'
          : 'Acknowledged, Overwatch. Adjusting precinct posture accordingly.',
      cortisolDelta: 2,
    };
  }

  // Autonomous HQ priority rules
  if (agent.injured || agent.chromeLoad >= 82 || standingPosture === 'MANDATORY_PSYCH_EVAL') {
    if (agent.id === 'kael' && agent.chromeLoad >= 78 && agent.chromeLoad < 90) {
      return {
        thought: 'Neural static is humming, but I am not sitting in Sora’s chair yet.',
        action: 'CALIBRATE_GEAR',
        targetZone: 'ARMORY',
        speech: 'Actuators are fine. Just need to burn off static in the Armory.',
        cortisolDelta: 3,
      };
    }
    return {
      thought: 'Neural metrics need stabilization before the next drop.',
      action: 'PSY_EVAL',
      targetZone: 'MEDBAY',
      speech: 'Heading to Medbay for dampener recalibration.',
      cortisolDelta: -4,
    };
  }

  if (agent.fatigue >= 62) {
    return {
      thought: 'Optics are blurring. Need synthetic caffeine and five minutes off-deck.',
      action: 'REST_LOUNGE',
      targetZone: 'LOUNGE',
      speech:
        agent.id === 'nyx'
          ? 'If that espresso synth is flatlined again, I am hacking the vending machine.'
          : 'Rotating to Decompression Lounge.',
      cortisolDelta: -4,
    };
  }

  if (agent.gearCalibration < 80) {
    return {
      thought: 'Gear calibration drifted. Tightening tolerances before dispatch pings.',
      action: 'CALIBRATE_GEAR',
      targetZone: 'ARMORY',
      speech: 'Checking rig tolerances in Armory.',
      cortisolDelta: -1,
    };
  }

  const defaultZone: ZoneId =
    agent.id === 'sora' ? 'MEDBAY' : agent.id === 'kael' ? 'ARMORY' : 'HOLOTABLE';
  return {
    thought: 'Maintaining precinct readiness and scanning Night City threat grid.',
    action: defaultZone === 'HOLOTABLE' ? 'MONITOR_DECK' : 'CALIBRATE_GEAR',
    targetZone: defaultZone,
    speech: 'Standing by. Precinct telemetry nominal.',
    cortisolDelta: 0,
  };
}

export function heuristicBanterExchange(params: {
  agentA: AgentState;
  agentB: AgentState;
  affinityAB: number;
  ledger: EpisodicLedgerEntry[];
}): BanterExchangeOutput {
  const { agentA, agentB, affinityAB, ledger } = params;
  const recentRef = ledger[0]?.summary ?? 'the last Watson telemetry sweep';

  if (affinityAB < -10) {
    return {
      topic: 'Post-op friction',
      lines: [
        {
          speakerId: agentA.id,
          speech: `Still thinking about ${recentRef.slice(0, 68)}. Next time we stick to protocol.`,
          thought: 'Keep the tone level, do not let it boil over.',
        },
        {
          speakerId: agentB.id,
          speech: 'Protocol does not stop a Sandevistan blade at two meters. We walked out, didn’t we?',
          thought: 'Same lecture every shift.',
        },
        {
          speakerId: agentA.id,
          speech: 'Barely. Watch your telemetry before Sora grounds you herself.',
        },
      ],
      cortisolDeltas: { [agentA.id]: 3, [agentB.id]: 4 },
      affinityDelta: -3,
    };
  }

  return {
    topic: 'Precinct downtime check-in',
    lines: [
      {
        speakerId: agentA.id,
        speech: `After ${recentRef.slice(0, 60)}, Night City feels like it is running hotter every night.`,
      },
      {
        speakerId: agentB.id,
        speech: 'Corpo labs keep dumping experimental chrome on the street, and NCPD hands us the mop.',
        thought: 'At least someone else here is paying attention.',
      },
    ],
    cortisolDeltas: { [agentA.id]: -3, [agentB.id]: -3 },
    affinityDelta: 4,
  };
}

export function heuristicSquadMeeting(params: {
  topic: string;
  agents: Record<AgentId, AgentState>;
  ledger: EpisodicLedgerEntry[];
}): SquadMeetingOutput {
  const { topic, agents, ledger } = params;
  const lower = topic.toLowerCase();
  const recommendedPosture: StandingPosture = lower.includes('non-lethal') || lower.includes('containment')
    ? 'STRICT_NON_LETHAL'
    : lower.includes('psych') || lower.includes('chrome') || lower.includes('medbay')
      ? 'MANDATORY_PSYCH_EVAL'
      : lower.includes('netrun') || lower.includes('stealth') || lower.includes('hack')
        ? 'NETRUN_FIRST'
        : lower.includes('lethal') || lower.includes('weapons')
          ? 'WEAPONS_FREE'
          : 'STANDARD_PROTOCOL';

  const latestEvent = ledger[0]?.summary ?? 'recent city escalation';

  return {
    topic,
    lines: [
      {
        speakerId: 'vance',
        speech: `Eyes on the holotable. Overwatch called this briefing: "${topic}".`,
      },
      {
        speakerId: 'nyx',
        speech: `Given ${latestEvent.slice(0, 64)}, city subnets are primed for another spike. Let me soften targets before we breach.`,
      },
      {
        speakerId: 'kael',
        speech:
          agents.kael.chromeLoad >= 70
            ? 'Long as I am not stuck playing security guard while a cyberpsycho shreds patrol cars, I am in.'
            : 'Say the word and I will clear the doorway.',
      },
      {
        speakerId: 'sora',
        speech: `Noted—and I am logging everyone’s neural load. Kael is at ${agents.kael.chromeLoad}%; we do not push past redline.`,
      },
    ],
    recommendedPosture,
    cortisolDeltas: { vance: -2, nyx: -1, kael: 2, sora: -2 },
    affinityShifts: [
      { from: 'vance', to: 'sora', delta: 3 },
      { from: 'kael', to: 'vance', delta: recommendedPosture === 'WEAPONS_FREE' ? 4 : -2 },
    ],
    ledgerSummary: `Holotable Briefing ("${topic.slice(0, 50)}"): Squad aligned under ${recommendedPosture}.`,
  };
}

export function heuristicTacticalBriefing(params: {
  district: DistrictState;
  seed: SituationSeed;
  standingPosture: StandingPosture;
}): TacticalBriefingOutput {
  const { district, seed, standingPosture } = params;
  const approach: TacticalApproach =
    standingPosture === 'NETRUN_FIRST' || seed.archetype === 'BLACKWALL_NETRUNNER'
      ? 'STEALTH_NETRUN'
      : standingPosture === 'WEAPONS_FREE' || seed.archetype === 'CHROME_BERSERKER'
        ? 'HEAVY_SUPPRESSION'
        : district.civilianDensity >= 70 || standingPosture === 'STRICT_NON_LETHAL'
          ? 'SURGICAL_BREACH'
          : 'SURGICAL_BREACH';

  return {
    approach,
    rationale: `Selected ${approach} for ${district.name} (civilians=${district.civilianDensity}%, corpoHeat=${district.corporateHeat}%).`,
    dialogue: [
      {
        speakerId: 'vance',
        speech: `AV drop in ${district.name}. Intel flags ${seed.subjectLabel}. Going ${approach}.`,
      },
      {
        speakerId: 'nyx',
        speech: 'Local subnet pinged. I will isolate their combat chrome on touchdown.',
      },
      {
        speakerId: 'kael',
        speech: 'Mantis blades hot. Stay clear of my breach lane.',
      },
    ],
    dissentAgentId: approach === 'STEALTH_NETRUN' ? 'kael' : undefined,
  };
}

export function heuristicFieldDirector(params: {
  district: DistrictState;
  seed: SituationSeed;
  approach: TacticalApproach;
  agents: Record<AgentId, AgentState>;
  overwatchDecision?: string;
}): FieldDirectorOutput {
  const { district, seed, approach, agents, overwatchDecision } = params;

  // Resolution call after Overwatch/Lead decision
  if (overwatchDecision) {
    const lower = overwatchDecision.toLowerCase();
    if (lower.includes('talk') || lower.includes('non-lethal') || lower.includes('sedate')) {
      return {
        phases: [
          {
            primitive: 'DE_ESCALATION_TALK',
            actorId: 'sora',
            durationMs: 4200,
            radioComms: [
              { speakerId: 'sora', text: 'Broadcasting neural calm cadence—target heart rate is dropping.' },
            ],
            cortisolDelta: { sora: -2, vance: -3 },
          },
          {
            primitive: 'SUBJECT_SURRENDER',
            actorId: 'sora',
            durationMs: 4200,
            radioComms: [
              { speakerId: 'sora', text: 'Subject dropped weapons and knelt. Administering sedative.' },
              { speakerId: 'vance', text: 'Clean containment. Zero civilian casualties. Calling AV for extraction.' },
            ],
          },
        ],
        pauseForOverwatch: false,
        finalOutcome: 'SURRENDERED',
        ledgerSummary: `${district.name}: Sora talked down ${seed.subjectLabel} after Overwatch authorized non-lethal containment.`,
      };
    }

    if (lower.includes('overclock') || lower.includes('hack') || lower.includes('sever')) {
      return {
        phases: [
          {
            primitive: 'QUICKHACK_BREACH',
            actorId: 'nyx',
            durationMs: 4500,
            radioComms: [
              { speakerId: 'nyx', text: 'Pushing Overclock daemon through their ICE—neural spike incoming!' },
            ],
            chromeLoadDelta: { nyx: 12 },
            cortisolDelta: { nyx: 8 },
          },
          {
            primitive: 'CYBERWARE_MELTDOWN',
            actorId: 'nyx',
            durationMs: 4000,
            radioComms: [
              { speakerId: 'nyx', text: 'Combat implants fried. Target is out cold. My optics feel like hot glass.' },
            ],
          },
        ],
        pauseForOverwatch: false,
        finalOutcome: 'CONTAINED_NONLETHAL',
        ledgerSummary: `${district.name}: Nyx overclocked her deck to fry the target’s combat chrome; zero collateral but heavy neural strain.`,
      };
    }

    return {
      phases: [
        {
          primitive: 'HEAVY_BREACH',
          actorId: 'kael',
          durationMs: 4200,
          radioComms: [
            { speakerId: 'kael', text: 'Lethal greenlight confirmed—breaching through the flank!' },
          ],
          chromeLoadDelta: { kael: 10 },
          cortisolDelta: { kael: 6, vance: 5 },
        },
        {
          primitive: 'FIREFIGHT_EXCHANGE',
          actorId: 'vance',
          durationMs: 4500,
          radioComms: [
            { speakerId: 'vance', text: 'Hostile neutralized. Perimeter secure—expect NCPD Internal Affairs questions.' },
          ],
        },
      ],
      pauseForOverwatch: false,
      finalOutcome: 'NEUTRALIZED_LETHAL',
      ledgerSummary: `${district.name}: Squad executed lethal suppression on ${seed.subjectLabel}; Kael’s chromeLoad spiked sharply.`,
    };
  }

  // Opening phase variations (non-repetitive!)
  if (seed.isPotentialFalseAlarm) {
    return {
      phases: [
        {
          primitive: 'PERIMETER_LOCK',
          actorId: 'vance',
          durationMs: 3800,
          radioComms: [
            { speakerId: 'vance', text: 'AV touched down. Sweeping thermal grid—something is off.' },
          ],
        },
        {
          primitive: 'QUICKHACK_BREACH',
          actorId: 'nyx',
          durationMs: 4200,
          radioComms: [
            { speakerId: 'nyx', text: 'It is a spoofed telemetry beacon. Some scav gang baited NCPD dispatch.' },
            { speakerId: 'kael', text: 'Great. Warmed up the Mantis blades for a toaster.' },
          ],
        },
      ],
      pauseForOverwatch: false,
      finalOutcome: 'FALSE_ALARM',
      ledgerSummary: `${district.name}: Nyx exposed a spoofed cyberpsycho beacon before anyone opened fire. False alarm logged.`,
    };
  }

  if (seed.complianceLikelihood === 'HIGH' && approach !== 'HEAVY_SUPPRESSION') {
    return {
      phases: [
        {
          primitive: 'PERIMETER_LOCK',
          actorId: 'vance',
          durationMs: 3800,
          radioComms: [
            { speakerId: 'vance', text: 'Hold fire. Subject is cornered and crying over open radio.' },
          ],
        },
        {
          primitive: 'DE_ESCALATION_TALK',
          actorId: 'sora',
          durationMs: 4500,
          radioComms: [
            { speakerId: 'sora', text: 'I have a clean audio link. His dampener failed—he does not want to fight.' },
          ],
        },
        {
          primitive: 'SUBJECT_SURRENDER',
          actorId: 'sora',
          durationMs: 4000,
          radioComms: [
            { speakerId: 'sora', text: 'Weapons down. Target surrendered cleanly. Prepping neural sedative.' },
          ],
          cortisolDelta: { vance: -4, sora: -3 },
        },
      ],
      pauseForOverwatch: false,
      finalOutcome: 'SURRENDERED',
      ledgerSummary: `${district.name}: Sora talked down a panicked ${seed.subjectLabel} into peaceful surrender with zero shots fired.`,
    };
  }

  if (agents.kael.chromeLoad >= 75) {
    return {
      phases: [
        {
          primitive: 'ROGUE_ACTION',
          actorId: 'kael',
          durationMs: 4200,
          radioComms: [
            { speakerId: 'kael', text: 'Too slow, Vance! Going through the glass now!' },
            { speakerId: 'vance', text: 'Kael, hold—dammit, he broke formation!' },
          ],
          chromeLoadDelta: { kael: 8 },
          cortisolDelta: { vance: 8, sora: 6 },
        },
        {
          primitive: 'HOSTAGE_STANDOFF',
          actorId: 'vance',
          durationMs: 4500,
          radioComms: [
            { speakerId: 'sora', text: 'Hostile grabbed a bystander! Overwatch, we need a call now!' },
          ],
        },
      ],
      pauseForOverwatch: true,
      overwatchPrompt: `Kael broke formation in ${district.name}—subject has a civilian in line of fire.`,
      overwatchChoices: [
        {
          id: 'talk_down',
          label: 'Let Sora Talk Down',
          riskTag: 'MEDIUM',
          description: 'Hold Kael back and give Sora a window for synaptic de-escalation.',
        },
        {
          id: 'nyx_overclock',
          label: 'Nyx Overclock Hack',
          riskTag: 'HIGH',
          description: 'Fry the hostile’s combat chrome remotely; spikes Nyx chromeLoad.',
        },
        {
          id: 'lethal_breach',
          label: 'Authorize Lethal Force',
          riskTag: 'CRITICAL',
          description: 'Greenlight Kael & Vance to drop the target immediately; raises Corpo Heat.',
        },
      ],
    };
  }

  // Default dramatic standoff with Overwatch Decision Point
  return {
    phases: [
      {
        primitive: 'PERIMETER_LOCK',
        actorId: 'vance',
        durationMs: 4000,
        radioComms: [
          { speakerId: 'vance', text: `On deck in ${district.name}. NCPD perimeter is buckling.` },
        ],
      },
      {
        primitive: 'FIREFIGHT_EXCHANGE',
        actorId: 'kael',
        durationMs: 4400,
        radioComms: [
          { speakerId: 'kael', text: 'Target’s chrome is shrugging off standard rounds! Need tactical authorization.' },
        ],
        cortisolDelta: { vance: 4, kael: 5 },
      },
    ],
    pauseForOverwatch: true,
    overwatchPrompt: `${seed.subjectLabel} is pinned in ${district.name}. Choose engagement directive:`,
    overwatchChoices: [
      {
        id: 'nyx_overclock',
        label: 'Overclock Quickhack',
        riskTag: 'MEDIUM',
        description: 'Have Nyx overload the target’s combat implants for non-lethal containment.',
      },
      {
        id: 'talk_down',
        label: 'Sora De-Escalation',
        riskTag: 'MEDIUM',
        description: 'Attempt synaptic surrender protocol while Vance holds perimeter.',
      },
      {
        id: 'lethal_breach',
        label: 'Heavy Lethal Breach',
        riskTag: 'HIGH',
        description: 'Unleash Kael’s Mantis breach for rapid neutralization; raises stress & heat.',
      },
    ],
  };
}
