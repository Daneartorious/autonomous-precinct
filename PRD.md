# PRD: MAXTAC // OVERWATCH — Autonomous Tactical Precinct & City Dispatch Simulation

- **Repository / Package Name:** `autonomous-precinct`
- **In-Universe Language:** Full English
- **Status:** Approved Blueprint (Pre-Milestone 1)

---

## 1. Core Concept & Vision

**MAXTAC // OVERWATCH** is a lively, realistic, autonomous multi-agent interactive simulation inspired by *Cyberpunk 2077* NCPD MaxTac (Maximum Force Tactical Division) operations.

- **Genre:** Autonomous multi-agent tactical simulation (**strictly NOT** a manual arcade/action game).
- **User Role:** **Overwatch / Director** — observes a living 2.5D MaxTac headquarters and Night City threat grid, inspects operative psychology, issues free-text direct comms/orders, and optionally intervenes during high-stakes field crises.
- **Zero External Assets:** **100% procedural**. All visuals are rendered via **Procedural Three.js / React Three Fiber (2.5D Isometric Diorama Camera)** using purely code-generated meshes, lighting, and shaders (zero `.glb`, `.gltf`, `.png`, `.jpg`, or external textures) plus CSS cyberpunk HUD styling. All audio is synthesized in real time via the native **Web Audio API**.

---

## 2. Tech Stack & Strict Constraints

| Layer | Technology | Notes |
|---|---|---|
| **Build & UI** | Vite + React + TypeScript + Tailwind CSS | Strict TypeScript (`noEmit` clean on every milestone) |
| **State Management** | Zustand | Decoupled from 60 FPS Canvas loop (`store.getState()` + external mutable kinematics map) |
| **Schema Validation** | Zod | Strict runtime validation + tolerant JSON extraction for all LLM outputs |
| **HUD Icons** | `lucide-react` | Restricted to HUD controls/panels only (never inside Canvas viewport) |
| **Rendering** | Procedural Three.js + React Three Fiber (`2.5D` Isometric Diorama) | 100% code-generated 3D meshes, neon lighting & shadows (0 external `.glb`/textures); `useFrame` decoupled from React state |
| **Audio** | Native Web Audio API | Synthesized radio squelch, dispatch chimes, muffled tactical FX |
| **Dev Proxy** | Vite Server Middleware | CORS-free proxy (`/api/llm-proxy`) for local Ollama & third-party OpenAI-compatible endpoints |

---

## 3. Visual Direction & Cyberpunk 2077 Palette

### 3.1 Authentic Cyberpunk 2077 Color System
- **Cyber Yellow (Primary Accent):** `#FCEE0A` — active tabs, callsigns, HUD brackets, tactical alerts
- **Neon Cyan (Hologram / Netrun):** `#00F0FF` — holotable projections, radar sweeps, quickhack tethers
- **Crimson Red (Threat / Cyberpsychosis):** `#FF003C` — hostile nodes, `chromeLoad` critical glitch, alarms
- **Trauma Emerald (Bio / Medbay):** `#00FF9D` — ECG waveforms, Sora bio-stabilizer pulses, nominal status
- **Amber Warning:** `#FF9E00` — elevated stress, standoff caution, caution indicators
- **Base Surfaces:** Deep Night Slate `#080B12`, Tactical Panel `#0F1522`, Gunmetal `#1C2536`, Muted Steel `#6B7A99`

### 3.2 Viewport Layout (Tab-Switchable + Persistent Telemetry)
- **Top Tactical Header:** Precinct clock, active threat level, simulation speed (`PAUSE`, `1x`, `2x`), view tabs (`PRECINCT HQ` ↔ `METRO CITY RADAR` with pulsing alert badge when an incident escalates), Audio Mute toggle, and BYOK API Settings drawer button.
- **Main Viewport (~70–74% width):** Switchable 2.5D Canvas between **Precinct HQ** and **Metro City Radar** (which seamlessly expands into a **Tactical Sat-Link 2.5D Sector Feed** during active `FIELD_ENGAGEMENT`).
- **Right Persistent Sidebar (~26–30% width):** **Live Comms & Telemetry Feed** (color-coded by tier/speaker), Squad Status strip, Episodic Ledger tab, and Director Crisis Controls.
- **Agent Inspector Drawer:** Opens when clicking any operative in HQ or the Squad Strip, showing live thought, `cortisol` / `chromeLoad` / `fatigue` bars, pairwise `affinityMatrix`, and **Direct Overwatch Order / Comms** input.

---

## 4. Decoupled Architecture: Render Engine vs. Cognitive Brain

### 4.1 60 FPS Render Loop (The Body)
- **Zero React Re-render Coupling:** Entity coordinates, walk cycles, bobbing, thruster trails, and particles live in a non-React kinematics store read directly inside `requestAnimationFrame`.
- **Static Layer Caching:** 2.5D Isometric HQ floor tiles, zone borders, and base extruded walls are cached to an offscreen canvas and redrawn only on resize or view switch.
- **Dynamic Entity Layer (60 FPS):** Depth-sorted (`x + y` isometric painter's order) operatives with drop shadows, procedural props animations, status rings, cyberpsychosis glitch halos, 3D-arc AV trajectories, and collision-free floating speech bubbles.
- **HUD & FX Layer:** Sweeping radar arcs, alert beacons, and `pointer-events-none` subtle CRT scanlines.

### 4.2 Deterministic Local Simulation Engine
- LLMs **never** output raw `(x, y)` coordinates—only high-level intents and choreography primitives.
- Local engine handles:
  - Isometric grid **A\* pathfinding** around walls and props.
  - Continuous zone-based stat regeneration/decay and activity progress bars.
  - District `threatIndex`, `corporateHeat`, and `civilianDensity` simulation ticks.
  - **Offline / Heuristic Fallback Mode:** Full autonomous behavior, multi-line banter templates, and 8+ branching field scenarios when no API key is configured or all providers fail.

### 4.3 Async Cognitive Queue & Multi-Provider BYOK
- **Global Concurrency Limit:** Max `2` concurrent LLM requests (separate serialization for local Ollama to avoid GPU contention).
- **Provider Profiles (persisted in `localStorage`):**
  1. **Local Ollama Profile:** Default `http://127.0.0.1:11434/v1`, model `gemma3:4b` (with `npm run ollama` helper pointing `OLLAMA_MODELS` to existing local weights when present).
  2. **Third-Party Provider A (Primary Cloud):** OpenAI-compatible `Base URL`, `API Key`, model ID / `/models` discovery.
  3. **Third-Party Provider B (Secondary Cloud):** OpenAI-compatible `Base URL`, `API Key`, model ID / `/models` discovery.
- **Tier Routing & Auto-Fallback Chain:**
  - **Tier 1 (Ambient Barks):** `0 tokens` — local deterministic status lines.
  - **Tier 2 (HQ Intent, Proximity Banter, Direct Comms):** Routed to **Light Profile** (default: Local Ollama `gemma3:4b`) → fallback to Cloud Provider → Offline Heuristic.
  - **Tier 3 (Tactical Briefing & Emergent Field Director):** Routed to **Tactical Profile** (default: Third-Party Provider A) → fallback to Provider B → Local Ollama → Offline Heuristic.
- **Diagnostics:** Each profile includes a `Test Connection` button reporting HTTP status, latency (ms), and error details, plus a global `Offline Sim Mode` toggle.

---

## 5. Two-Layer Living 2.5D Ecosystem

### 5.1 Layer A: The Precinct (MaxTac HQ — 2.5D Isometric Grid)
Structured 24×16 isometric tile grid with extruded walls, translucent neon glass partitions, and 5 functional zones that physically alter operative metrics:
1. **HOLOTABLE & DISPATCH DECK:** Volumetric cyan city hologram; Vance & Nyx monitor telemetry. Slightly raises `cortisol` during elevated city threat.
2. **ARMORY & CYBER-RIG:** Weapon racks, calibration benches, neural dampener cradles. Reduces gear malfunction risk and stabilizes combat readiness.
3. **MEDBAY & PSYCH-EVAL:** Bio-beds, live ECG displays, neural suppression chairs. Lowers `cortisol`, heals field injuries, and reduces `chromeLoad`.
4. **DECOMPRESSION LOUNGE:** Steaming coffee machine, low couches, neon vending glow. Primary hub for `fatigue` recovery and Tier 2 Proximity Banter.
5. **AV HANGAR:** Armored blast doors and landing pad housing a 2.5D procedural MaxTac AV that visibly spins thrusters, takes off, and returns on deployment.

### 5.2 Layer B: Metro City Grid (6 Night City Districts)
2.5D tilted holographic district map with extruded wireframe buildings scaled by `civilianDensity`:
1. **Watson Industrial**
2. **Kabuki Market**
3. **Corpo Plaza**
4. **Heywood Glen**
5. **Pacifica Edge**
6. **Westbrook**

Each district tracks `threatIndex (0–100)`, `corporateHeat (0–100)`, and `civilianDensity (0–100)`.

### 5.3 Incident Escalation Pipeline
1. `SIGNAL_ANOMALY` — Nyx detects anomalous cyberware telemetry or encrypted NCPD chatter.
2. `LOCAL_OVERWHELMED` — NCPD units request MaxTac backup; district threat pulses red.
3. `MAXTAC_AUTHORIZED` — Precinct alarm sounds; operatives rush to AV Hangar and run a **Tier 3 Tactical Briefing**.
4. `AV_IN_TRANSIT` — MaxTac AV launches from HQ and flies a 3D Bézier arc (with ground shadow and thruster trail) to the target district with live ETA.
5. `FIELD_ENGAGEMENT` — Viewport transitions/expands into the **2.5D Tactical Sat-Link Feed** driven by the Emergent Field Director.
6. `RTB_AND_DEBRIEF` — AV returns to Hangar; injuries, stress, affinity shifts, and a concrete **Episodic Ledger** entry carry directly back into HQ life.

---

## 6. Emergent Field Director (Non-Hardcoded On-Duty Action)

Field operations are **never** hardcoded to a fixed beat template. Instead:

1. **Procedural Situation Seed:** Every incident combines district context with a varied subject profile (e.g., *Sandevistan ex-Militech vet*, *panicked dockworker with defective Mantis Blades*, *Blackwall-trapped netrunner*, *barricaded corpo exec*, *gang ambush / false alarm*).
2. **LLM-Composed Choreography (2–6 Dynamic Phases):** The Tier 3 Tactical Model dynamically composes a phase sequence using **11 Visual Choreography Primitives** rendered natively on the 2.5D Sat-Link Canvas:
   - `PERIMETER_LOCK`, `DE_ESCALATION_TALK`, `QUICKHACK_BREACH`, `HOSTAGE_STANDOFF`, `FIREFIGHT_EXCHANGE`, `HEAVY_BREACH`, `ROGUE_ACTION`, `CYBERWARE_MELTDOWN`, `SQUAD_INJURY`, `SUBJECT_SURRENDER`, `SUBJECT_ESCAPE`.
3. **Two-Step Dynamic Branching (Max 2 LLM Calls / Op):**
   - **Call 1 (Opening):** Either resolves cleanly (e.g., quick surrender, clean quickhack shutdown, false alarm) OR pauses at a dramatic **Overwatch Decision Point** with **LLM-generated contextual choices** (8-second countdown; if Overwatch does not intervene, Vance makes the call autonomously).
   - **Call 2 (Resolution):** Resolves the chosen/autonomous branch into an emergent outcome (`SURRENDERED`, `CONTAINED_NONLETHAL`, `NEUTRALIZED_LETHAL`, `FALSE_ALARM`, `SUBJECT_ESCAPED`, `ABORTED`), computing exact stat deltas and generating the Episodic Ledger record.
4. **Live Bio-Telemetry:** Real-time procedural ECG waveforms and `chromeLoad` spike indicators for all 4 operatives during the engagement.

---

## 7. Squad Roster, Skills, Psychology & Episodic Memory

Each operative has a distinct **Personality & Voice Profile** (injected into every LLM prompt) and **3 Cyberware / Tactical Skills** that affect both HQ operations and Field Choreography outcomes:

| Callsign / Name | Role | Personality & Voice | Signature Cyberware & Skills |
|---|---|---|---|
| **Vance** (`MAX-01`) | Squad Lead | Cold, clipped military-police cadence, protocol-driven, obsessed with limiting collateral damage & political fallout. Clashes with Kael over excessive force. | `Tactical Command Link` (boosts `PERIMETER_LOCK`, dampens squad cortisol spikes), `Kiroshi Mk.4 Ballistic Optics` (precision assessment, reduces collateral), `Protocol Override` (can halt rogue field actions if affinity permits). |
| **Nyx** (`MAX-02`) | Netrunner | Sleep-deprived, razor-sharp sarcasm, deeply cynical about megacorps, speaks in netrunner slang (*ICE, daemon, flatline*). Lives on Lounge espresso. | `Cyberware Malfunction Daemon` (dominant `QUICKHACK_BREACH`), `Telemetry Siphon` (early `SIGNAL_ANOMALY` detection & spots False Alarms / Corpo cover-ups), `Overclock Breach` (high-risk instant standoff breaker at high `chromeLoad`/`fatigue` cost). |
| **Kael** (`MAX-03`) | Heavy Breacher | High-chrome cyborg, blunt dark humor, restless when idle, resists mandatory psych evals. Respects competence, mocks hesitation. | `Mantis / Berserk Breach` (dominates `HEAVY_BREACH` & `FIREFIGHT_EXCHANGE`), `Kinetic Subdermal Plating` (high injury resistance, faster `chromeLoad` build-up), `Edge-Runner Volatility` (double-edged: at `chromeLoad >= 75`, can trigger `ROGUE_ACTION`). |
| **Sora** (`MAX-04`) | Trauma & Psych-Tech | Clinical yet empathetic, calm under fire, speaks with medical/psychiatric precision. Holds medical authority to ground operatives. | `Synaptic De-Escalation` (unlocks/boosts `DE_ESCALATION_TALK` → `SUBJECT_SURRENDER`), `Trauma Stabilizer` (heals `SQUAD_INJURY` in-field & 2x Medbay recovery), `Medical Grounding Authority` (intervenes during HQ `chromeLoad >= 90` flare-ups). |

### Overwatch Squad Command & Holotable Meetings
- **Overwatch Command Bar:** Beyond 1-on-1 Direct Comms, Overwatch can issue squad-wide directives or summon a **Holotable Briefing / Debrief** on any topic (e.g., *"Address Kael's chromeLoad"*, *"Review Corpo Plaza telemetry"*).
- **Physical Gathering:** All 4 operatives pathfind to 4 designated waypoints around the Holotable and execute a **single-call 4–6 line roundtable** (`SquadMeetingSchema`).
- **Tangible Consequences:** Meetings mutate `cortisol` and pairwise `affinityMatrix`, append an entry to the Episodic Ledger, and can set an active **Squad Standing Posture** (`STANDARD_PROTOCOL`, `STRICT_NON_LETHAL`, `WEAPONS_FREE`, `NETRUN_FIRST`, `MANDATORY_PSYCH_EVAL`) that governs subsequent autonomous behavior.
- **Auto Post-Op Debrief:** After high-casualty, rogue-action, or suspect-escape missions, Vance may automatically convene a brief Holotable debrief referencing the new ledger entry.

### Psychological Metrics & Consequences
- `cortisol` (0–100): Stress level; high cortisol degrades composure and increases conflict.
- `chromeLoad` (0–100): Cyberpsychosis risk; at `>= 90`, triggers an internal HQ cyberpsychosis flare-up (visual red glitch halo, refusal of orders, requires Sora intervention or Overwatch directive).
- `fatigue` (0–100): Exhaustion; deploying an exhausted squad elevates injury and collateral risk.
- `affinityMatrix` (-100 to +100): Pairwise trust/tension between all 4 agents, mutated by banter and field events.
- **Episodic Squad Ledger:** Rolling buffer of the last **8 concrete events** injected into every Tier 2 & Tier 3 prompt so operatives reference actual recent history.
- **Persistence:** Simulation state (metrics, affinity, ledger, BYOK settings) persists in `localStorage` with a `Reset Simulation` control.

---

## 8. Strict Zod Output Contracts

All LLM responses pass through a tolerant JSON extractor (strips markdown fences, extracts `{...}`, applies safe defaults) before strict Zod validation:

1. **`AgentIntentSchema` (Tier 2 — HQ Decision & Direct Overwatch Comms):**
   `{ thought, action, targetZone?, speech?, targetAgentId?, cortisolDelta, affinityDelta? }`
2. **`BanterExchangeSchema` (Tier 2 — Single-Call Multi-Turn Banter):**
   `{ topic, lines: [{ speakerId, speech, thought? }], cortisolDeltas, affinityDelta }`
3. **`SquadMeetingSchema` (Tier 2/3 — Holotable Briefing, Post-Op Debrief & Overwatch Squad Command):**
   `{ topic, lines: [{ speakerId, speech, thought? }], recommendedPosture?, cortisolDeltas, affinityDeltas?, ledgerSummary? }`
4. **`TacticalBriefingSchema` & `FieldDirectorSchema` (Tier 3 — Ops Planning & Emergent Choreography):**
   - Briefing: `{ approach, rationale, dialogue: [{ speakerId, speech }], dissentAgentId? }`
   - Field Phase Batch: `{ phases: [{ primitive, actorId, durationMs, radioComms: [{ speakerId, text }], statEffects? }], pauseForOverwatch?, overwatchPrompt?, overwatchChoices?: [{ id, label, riskTag, description }], finalOutcome?, ledgerSummary? }`

---

## 9. Procedural Web Audio Synthesizer

Pure Web Audio API module (`src/audio/synth.ts`) with header Mute/Unmute toggle:
- **Radio Squelch:** Bandpass-filtered white noise burst + crisp click on incoming comms.
- **Dispatch Alert Chime:** Low-frequency cyberpunk dual-oscillator sawtooth/sine chime on `MAXTAC_AUTHORIZED`.
- **Tactical Field Pulses:** Subtle muffled low-pass thumps (breach/firefight), high-tech frequency sweeps (quickhack), and bio-beep pulses (Sora trauma care / ECG warning).

---

## 10. Phased Execution Plan

| Milestone | Scope | Verification Gate |
|---|---|---|
| **Milestone 0 (Setup)** | Vite + React + TS + Tailwind scaffold, Zustand/Zod/lucide-react, Vite LLM dev proxy, `scripts/start-ollama.mjs`, `PRD.md`, initial Git commit | `tsc --noEmit` & `npm run build` |
| **Milestone 1** | Core Zustand store, Zod schemas, 4-agent roster, episodic ledger, Multi-Provider BYOK drawer (`Ollama` + 2 Cloud APIs), concurrency queue, Offline Heuristic engine | `tsc --noEmit` & `npm run build` |
| **Milestone 2** | 2.5D Isometric Precinct HQ Canvas (5 zones, extruded walls, A* pathfinding, pixel-rigged operatives, non-overlapping bubbles) & 2.5D Metro City Radar (6 districts, wireframe buildings, 3D-arc AV) | `tsc --noEmit` & `npm run build` |
| **Milestone 3** | Autonomous Cognitive Loop, Tier 1/2/3 dialogue wiring, Incident Escalation Pipeline, Emergent Field Director + 2.5D Tactical Sat-Link renderer & Overwatch intervention | `tsc --noEmit` & `npm run build` |
| **Milestone 4** | Full Cyberpunk 2077 Overwatch HUD, Agent Inspector + Direct Comms, Crisis Spawner, Procedural Web Audio SFX, 60 FPS profiling & final polish | `tsc --noEmit` & `npm run build` |

---

## 11. Saved Roadmap — Phase 2: Cinematic Battle & Action Polish (Next Up)

Approved ideas saved for the upcoming combat polish pass (100% procedural, 60 FPS):
1. **District-Themed 3D Combat Arenas:** Unique procedural battlegrounds per sector (Kabuki neon wet alley & stalls, Corpo Plaza glass skybridge, Watson shipping containers & cranes, Pacifica ruined concrete & broken neon).
2. **Archetype-Specific Cyberpsycho Counter-Attacks:** Sandevistan Vet with dashing afterimage ghost trails, Blackwall Netrunner with glitching ICE dome + 2 hackable security turrets, Full-Borg Berserker with heavy crimson suppressing fire, Panicked Dockworker / Hostage Exec visibly reacting to de-escalation.
3. **Live Manticore AV Drop-In & Rappel Sequence:** First 2 seconds of `FIELD_ENGAGEMENT` show the AV swooping low with open side bay doors as all 4 operatives physically drop/rappel into formation.
4. **Dynamic Flanking, Impact VFX & Target Compliance Meter:** Cover-to-cover movement, impact sparks, floating 3D combat callouts (`ICE BREACHED!`, `SANDEVISTAN DODGE!`, `SEDATIVE HIT!`), Hostility vs. Compliance progress bar, and micro camera-shake on heavy breaches/EMPs.
5. **Fast-Track AV Drop Option:** Optional checkbox in the `SPAWN CRISIS` modal to skip escalation timers and drop directly into 3D Tactical Sat-Link combat on demand.

