import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  FastForward,
  KeyRound,
  Pause,
  Play,
  Radar,
  Radio,
  RotateCcw,
  ShieldAlert,
  Siren,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { tacticalAudio } from './audio/synth';
import { AgentInspectorDrawer } from './components/AgentInspectorDrawer';
import { ByokSettingsModal } from './components/ByokSettingsModal';
import { CrisisSpawnerModal } from './components/CrisisSpawnerModal';
import { SquadRosterPanel } from './components/SquadRosterPanel';
import { cognitiveEngine } from './engine/cognitiveEngine';
import { kinematicsEngine } from './engine/kinematics';
import { requestSquadMeeting, testProviderConnection } from './llm/client';
import { cognitiveQueue } from './llm/queue';
import { CityRadarScene } from './scene/CityRadarScene';
import { PrecinctHqScene } from './scene/PrecinctHqScene';
import { formatSimClock, usePrecinctStore } from './store/usePrecinctStore';
import type { AgentId, CommsMessage, ProviderProfileId } from './types/simulation';

const AGENT_IDS: AgentId[] = ['vance', 'nyx', 'kael', 'sora'];

function getCommsAccent(msg: CommsMessage, agents: ReturnType<typeof usePrecinctStore.getState>['agents']): string {
  if (msg.speakerId === 'OVERWATCH') return '#FCEE0A';
  if (msg.speakerId === 'DISPATCH') return '#FF2A85';
  if (msg.speakerId in agents) return agents[msg.speakerId as AgentId].accentColor;
  return '#00F0FF';
}

export function App() {
  const simMinutes = usePrecinctStore((s) => s.simMinutes);
  const simSpeed = usePrecinctStore((s) => s.simSpeed);
  const activeView = usePrecinctStore((s) => s.activeView);
  const audioMuted = usePrecinctStore((s) => s.audioMuted);
  const standingPosture = usePrecinctStore((s) => s.standingPosture);
  const byok = usePrecinctStore((s) => s.byok);
  const agents = usePrecinctStore((s) => s.agents);
  const affinityMatrix = usePrecinctStore((s) => s.affinityMatrix);
  const ledger = usePrecinctStore((s) => s.ledger);
  const districts = usePrecinctStore((s) => s.districts);
  const activeIncident = usePrecinctStore((s) => s.activeIncident);
  const comms = usePrecinctStore((s) => s.comms);
  const queueInFlight = usePrecinctStore((s) => s.queueInFlight);
  const queuePending = usePrecinctStore((s) => s.queuePending);
  const selectedAgentId = usePrecinctStore((s) => s.selectedAgentId);

  const setSimSpeed = usePrecinctStore((s) => s.setSimSpeed);
  const setActiveView = usePrecinctStore((s) => s.setActiveView);
  const setSelectedAgentId = usePrecinctStore((s) => s.setSelectedAgentId);
  const toggleAudioMuted = usePrecinctStore((s) => s.toggleAudioMuted);
  const setByokDrawerOpen = usePrecinctStore((s) => s.setByokDrawerOpen);
  const setQueueStats = usePrecinctStore((s) => s.setQueueStats);
  const setStandingPosture = usePrecinctStore((s) => s.setStandingPosture);
  const applyAgentDeltas = usePrecinctStore((s) => s.applyAgentDeltas);
  const shiftAffinity = usePrecinctStore((s) => s.shiftAffinity);
  const addLedgerEntry = usePrecinctStore((s) => s.addLedgerEntry);
  const pushComms = usePrecinctStore((s) => s.pushComms);
  const resetSimulation = usePrecinctStore((s) => s.resetSimulation);

  const [sidebarTab, setSidebarTab] = useState<'COMMS' | 'LEDGER'>('COMMS');
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [crisisModalOpen, setCrisisModalOpen] = useState(false);
  const [forceHelmets, setForceHelmets] = useState(false);
  const [meetingTopic, setMeetingTopic] = useState('');
  const [meetingBusy, setMeetingBusy] = useState(false);
  const [overwatchSecLeft, setOverwatchSecLeft] = useState(8);

  useEffect(() => {
    const unlock = () => tacticalAudio.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (!activeIncident?.awaitingOverwatch || !activeIncident.overwatchDeadlineAt) return;
    const update = () => {
      const rem = Math.max(0, Math.ceil((activeIncident.overwatchDeadlineAt! - Date.now()) / 1000));
      setOverwatchSecLeft(rem);
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [activeIncident?.awaitingOverwatch, activeIncident?.overwatchDeadlineAt]);

  useEffect(() => {
    cognitiveEngine.start();
    const unsub = cognitiveQueue.subscribe((inFlight, pending) => {
      setQueueStats(inFlight, pending);
    });

    // Startup auto-check & model auto-fetch for any API keys already saved in localStorage
    const liveByok = usePrecinctStore.getState().byok;
    const ids: ProviderProfileId[] = ['ollama', 'cloudPrimary', 'cloudSecondary'];
    for (const id of ids) {
      const p = liveByok.profiles[id];
      const hasUrl = /^https?:\/\/.+/i.test(p.baseUrl.trim());
      const hasCred = p.kind === 'local' ? p.enabled : p.apiKey.trim().length >= 8;
      if (!hasUrl || !hasCred) continue;

      void testProviderConnection(p, liveByok.useDevProxy).then((res) => {
        const store = usePrecinctStore.getState();
        const cur = store.byok.profiles[id];
        const nextModels = res.models.length > 0 ? res.models : cur.discoveredModels;
        const autoPick =
          res.ok && nextModels.length > 0 && (!cur.model.trim() || !nextModels.includes(cur.model.trim()));

        store.updateProviderProfile(id, {
          ...(res.resolvedBaseUrl ? { baseUrl: res.resolvedBaseUrl } : {}),
          ...(res.ok ? { enabled: true } : {}),
          ...(autoPick ? { model: nextModels[0] } : {}),
          lastTestStatus: res.ok ? 'ok' : 'error',
          lastTestLatencyMs: res.latencyMs,
          lastTestMessage: res.message,
          discoveredModels: nextModels,
        });

        store.pushComms({
          tier: 'SYSTEM',
          speakerId: 'DISPATCH',
          speakerLabel: `BYOK // ${cur.label.toUpperCase()}`,
          text: res.ok
            ? `${res.message}${autoPick ? ` (active model: ${nextModels[0]})` : ''}`
            : `Connection failed: ${res.message}`,
        });
      });
    }

    return () => {
      unsub();
      cognitiveEngine.stop();
    };
  }, [setQueueStats]);

  const handleSelectAgentOnCanvas = (id: AgentId) => {
    setSelectedAgentId(id);
    setInspectorOpen(true);
  };

  const handleReset = () => {
    resetSimulation();
    kinematicsEngine.reset();
    cognitiveEngine.reset();
    setInspectorOpen(false);
  };

  const handleCallHolotableBriefing = async () => {
    const topic = meetingTopic.trim() || 'Review Night City threat telemetry and squad readiness';
    if (meetingBusy) return;
    setMeetingBusy(true);
    setMeetingTopic('');

    kinematicsEngine.summonSquadToHolotable();

    pushComms({
      tier: 'OVERWATCH',
      speakerId: 'OVERWATCH',
      speakerLabel: 'OVERWATCH // HOLOTABLE SUMMON',
      text: `All units to Holotable: "${topic}"`,
      zone: 'HOLOTABLE',
    });

    const result = await requestSquadMeeting({
      byok,
      topic,
      initiatedBy: 'OVERWATCH',
      agents,
      affinity: affinityMatrix,
      ledger,
      standingPosture,
    });

    result.data.lines.forEach((line, idx) => {
      const speaker = agents[line.speakerId];
      window.setTimeout(() => {
        kinematicsEngine.showBubble(line.speakerId, line.speech, 5800);
        pushComms({
          tier: 'MEETING',
          speakerId: line.speakerId,
          speakerLabel: `${speaker.name.toUpperCase()} // ${speaker.callsign}`,
          text: line.speech,
          thought: line.thought,
          zone: 'HOLOTABLE',
        });
      }, idx * 2400);
    });

    if (result.data.recommendedPosture) {
      setStandingPosture(result.data.recommendedPosture);
    }
    for (const [id, delta] of Object.entries(result.data.cortisolDeltas)) {
      if (typeof delta === 'number') {
        applyAgentDeltas(id as AgentId, { cortisol: delta });
      }
    }
    for (const shift of result.data.affinityShifts ?? []) {
      shiftAffinity(shift.from, shift.to, shift.delta, false);
    }
    if (result.data.ledgerSummary) {
      addLedgerEntry({
        category: 'MEETING',
        summary: result.data.ledgerSummary,
        involvedAgents: ['vance', 'nyx', 'kael', 'sora'],
      });
    }

    pushComms({
      tier: 'SYSTEM',
      speakerId: 'DISPATCH',
      speakerLabel: 'HOLOTABLE BRIEFING',
      text: `Briefing queued (${result.meta.source} / ${result.meta.model}, ${result.meta.latencyMs}ms). Posture: ${result.data.recommendedPosture ?? standingPosture}.`,
    });
    setMeetingBusy(false);
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-[#070A14] text-[#E6EDF7]">
      <div className="crt-scanlines pointer-events-none absolute inset-0 z-40" />

      {/* Top Cyberpunk 2077 Tactical Header */}
      <header className="z-20 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#FCEE0A]/40 bg-gradient-to-r from-[#0E1526] via-[#111930] to-[#0E1526] px-4 py-2 shadow-[0_4px_24px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-3">
          <div className="cyber-clip-sm flex h-9 w-9 items-center justify-center border border-[#FCEE0A] bg-[#FCEE0A]/15 text-[#FCEE0A] shadow-[0_0_14px_rgba(252,238,10,0.28)]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-black tracking-[0.22em] text-[#FCEE0A]">
                MAXTAC // OVERWATCH
              </h1>
              <span className="cyber-clip-sm border border-[#00F0FF]/55 bg-[#00F0FF]/15 px-2 py-0.5 text-[10px] font-bold text-[#00F0FF]">
                {formatSimClock(simMinutes)} NC
              </span>
            </div>
            <p className="text-[10px] tracking-widest text-[#7B8EB0]">
              POSTURE:{' '}
              <span className="font-bold text-[#00FF9D]">{standingPosture}</span> • QUEUE:{' '}
              <span className="text-[#FF2A85]">{queueInFlight}/2</span> ({queuePending} queued)
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 border border-[#1F2B42] bg-[#070A14] p-0.5">
          <button
            type="button"
            onClick={() => setActiveView('HQ')}
            className={`cyber-clip-sm flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold tracking-wider transition ${
              activeView === 'HQ'
                ? 'bg-[#FCEE0A] text-[#070A14] shadow-[0_0_16px_rgba(252,238,10,0.35)]'
                : 'text-[#8FA4C9] hover:bg-[#131D33] hover:text-[#FCEE0A]'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            PRECINCT HQ
          </button>
          <button
            type="button"
            onClick={() => setActiveView('CITY')}
            className={`cyber-clip-sm relative flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold tracking-wider transition ${
              activeView === 'CITY'
                ? 'bg-[#00F0FF] text-[#070A14] shadow-[0_0_16px_rgba(0,240,255,0.35)]'
                : 'text-[#8FA4C9] hover:bg-[#131D33] hover:text-[#00F0FF]'
            }`}
          >
            <Radar className="h-3.5 w-3.5" />
            METRO CITY RADAR
            {activeIncident && (
              <span className="ml-1 inline-flex h-2 w-2 animate-ping rounded-full bg-[#FF003C]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveView('ROSTER')}
            className={`cyber-clip-sm flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold tracking-wider transition ${
              activeView === 'ROSTER'
                ? 'bg-[#FF2A85] text-[#FFFFFF] shadow-[0_0_16px_rgba(255,42,133,0.4)]'
                : 'text-[#8FA4C9] hover:bg-[#131D33] hover:text-[#FF2A85]'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            SQUAD DETAILS
          </button>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          <div className="flex items-center border border-[#1F2B42] bg-[#070A14]">
            {([0, 1, 2] as const).map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => setSimSpeed(speed)}
                className={`flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold transition ${
                  simSpeed === speed
                    ? 'bg-[#00F0FF]/25 text-[#00F0FF]'
                    : 'text-[#7B8EB0] hover:text-[#E6EDF7]'
                }`}
              >
                {speed === 0 ? (
                  <Pause className="h-3 w-3" />
                ) : speed === 1 ? (
                  <Play className="h-3 w-3" />
                ) : (
                  <FastForward className="h-3 w-3" />
                )}
                {speed === 0 ? 'PAUSE' : `${speed}x`}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleAudioMuted}
            title={audioMuted ? 'Unmute Tactical Audio' : 'Mute Tactical Audio'}
            className="border border-[#1F2B42] bg-[#070A14] p-1.5 text-[#8FA4C9] transition hover:border-[#00F0FF] hover:text-[#00F0FF]"
          >
            {audioMuted ? (
              <VolumeX className="h-4 w-4 text-[#FF003C]" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            disabled={Boolean(activeIncident)}
            onClick={() => setCrisisModalOpen(true)}
            className="cyber-clip-sm flex items-center gap-1.5 border border-[#FF003C]/80 bg-[#FF003C]/15 px-2.5 py-1.5 text-xs font-bold tracking-wider text-[#FF003C] transition hover:bg-[#FF003C] hover:text-white disabled:opacity-40"
          >
            <Siren className="h-3.5 w-3.5" />
            SPAWN CRISIS
          </button>

          <button
            type="button"
            onClick={() => setByokDrawerOpen(true)}
            className={`cyber-clip-sm flex items-center gap-1.5 border px-3 py-1.5 text-xs font-bold tracking-wider transition ${
              byok.offlineMode
                ? 'border-[#FF9E00]/75 bg-[#FF9E00]/15 text-[#FF9E00] hover:bg-[#FF9E00]/25'
                : 'border-[#00FF9D]/75 bg-[#00FF9D]/15 text-[#00FF9D] hover:bg-[#00FF9D]/25'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            {byok.offlineMode ? 'BYOK (OFFLINE)' : 'BYOK (LIVE)'}
          </button>

          <button
            type="button"
            onClick={handleReset}
            title="Reset Simulation State (preserves API keys)"
            className="border border-[#1F2B42] bg-[#070A14] p-1.5 text-[#7B8EB0] transition hover:border-[#FF003C] hover:text-[#FF003C]"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Split */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Active Incident Alert & Director Controls Banner */}
          {activeIncident && (
            <div className="z-30 flex flex-wrap items-center justify-between gap-2 border-b border-[#FF003C]/60 bg-gradient-to-r from-[#240a14] via-[#1a0b18] to-[#120b1a] px-3.5 py-2 text-xs">
              <div className="flex items-center gap-2.5">
                <Siren className="h-4 w-4 animate-pulse text-[#FF003C]" />
                <span className="font-black tracking-widest text-[#FF003C]">
                  {activeIncident.stage}
                </span>
                <span className="text-[#FCEE0A]">
                  {districts[activeIncident.districtId].name.toUpperCase()}
                </span>
                {activeIncident.stage === 'AV_IN_TRANSIT' && (
                  <span className="border border-[#00F0FF]/50 bg-[#00F0FF]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#00F0FF]">
                    ETA {activeIncident.etaSeconds}s
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {(activeIncident.stage === 'SIGNAL_ANOMALY' ||
                  activeIncident.stage === 'LOCAL_OVERWHELMED') && (
                  <button
                    type="button"
                    onClick={() => cognitiveEngine.overrideAuthorizeNow()}
                    className="cyber-clip-sm border border-[#FCEE0A] bg-[#FCEE0A]/20 px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#FCEE0A] transition hover:bg-[#FCEE0A] hover:text-[#070A14]"
                  >
                    AUTHORIZE MAXTAC NOW
                  </button>
                )}
                {activeView !== 'CITY' && (
                  <button
                    type="button"
                    onClick={() => setActiveView('CITY')}
                    className="cyber-clip-sm border border-[#00F0FF] bg-[#00F0FF]/20 px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#00F0FF] transition hover:bg-[#00F0FF] hover:text-[#070A14]"
                  >
                    {activeIncident.stage === 'FIELD_ENGAGEMENT'
                      ? 'WATCH 3D SAT-LINK'
                      : 'OPEN CITY RADAR'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => cognitiveEngine.forceSquadRecall()}
                  className="cyber-clip-sm border border-[#FF003C]/70 bg-[#FF003C]/15 px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#FF003C] transition hover:bg-[#FF003C] hover:text-white"
                >
                  FORCE RECALL
                </button>
              </div>
            </div>
          )}

          {/* Contextual Overwatch Field Intervention Decision Overlay */}
          {activeIncident?.awaitingOverwatch && activeIncident.overwatchChoices.length > 0 && (
            <div className="cyber-clip absolute top-14 left-1/2 z-40 w-[min(92%,580px)] -translate-x-1/2 border-2 border-[#FCEE0A] bg-[#070B16]/96 p-4 shadow-[0_0_40px_rgba(252,238,10,0.28)]">
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-black tracking-[0.18em] text-[#FCEE0A]">
                  <AlertTriangle className="h-4 w-4 text-[#FF003C]" />
                  <span>OVERWATCH TACTICAL INTERVENTION</span>
                </div>
                <span className="border border-[#FF003C]/60 bg-[#FF003C]/20 px-2 py-0.5 text-[10px] font-bold text-[#FF003C]">
                  VANCE AUTO-CALLS IN {overwatchSecLeft}s
                </span>
              </div>
              <p className="mb-3 text-xs text-[#D6E3FA]">{activeIncident.overwatchPrompt}</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {activeIncident.overwatchChoices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => void cognitiveEngine.submitOverwatchDecision(choice.label, true)}
                    className="cyber-clip-sm flex flex-col justify-between border border-[#1F2B42] bg-[#0E1526] p-2.5 text-left transition hover:border-[#FCEE0A] hover:bg-[#16213b]"
                  >
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-[#FCEE0A]">{choice.label}</span>
                        <span
                          className={`px-1 py-0.5 text-[8px] font-bold ${
                            choice.riskTag === 'CRITICAL'
                              ? 'bg-[#FF003C]/25 text-[#FF003C]'
                              : choice.riskTag === 'HIGH'
                                ? 'bg-[#FF9E00]/25 text-[#FF9E00]'
                                : 'bg-[#00FF9D]/20 text-[#00FF9D]'
                          }`}
                        >
                          {choice.riskTag}
                        </span>
                      </div>
                      <p className="text-[10px] leading-snug text-[#9bb0d4]">
                        {choice.description}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeView === 'HQ' && (
            <>
              {/* Holotable Command Bar */}
              <div className="z-20 flex flex-wrap items-center gap-2 border-b border-[#00F0FF]/25 bg-[#0E1526]/95 px-3.5 py-2">
                <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-widest text-[#00F0FF]">
                  <Users className="h-3.5 w-3.5" />
                  <span>HOLOTABLE COMMAND</span>
                </div>
                <input
                  type="text"
                  value={meetingTopic}
                  onChange={(e) => setMeetingTopic(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleCallHolotableBriefing();
                  }}
                  placeholder='Summon squad to Holotable (e.g. "Address Kael chromeLoad" or "Switch to strict non-lethal")...'
                  className="min-w-[200px] flex-1 border border-[#1F2B42] bg-[#070A14] px-3 py-1.5 text-xs text-[#E6EDF7] outline-none focus:border-[#00F0FF]"
                />
                <button
                  type="button"
                  disabled={meetingBusy}
                  onClick={() => void handleCallHolotableBriefing()}
                  className="cyber-clip-sm border border-[#00F0FF] bg-[#00F0FF]/20 px-3.5 py-1.5 text-[11px] font-bold tracking-wider text-[#00F0FF] transition hover:bg-[#00F0FF] hover:text-[#070A14] disabled:opacity-50"
                >
                  {meetingBusy ? 'BRIEFING...' : 'CALL BRIEFING'}
                </button>
                <button
                  type="button"
                  onClick={() => setForceHelmets((v) => !v)}
                  title="Preview Combat Ready Stance (Auto-ON during City Alerts)"
                  className={`cyber-clip-sm border px-2.5 py-1.5 text-[10px] font-bold tracking-wider transition ${
                    forceHelmets
                      ? 'border-[#FF003C] bg-[#FF003C]/20 text-[#FF003C]'
                      : 'border-[#1F2B42] bg-[#070A14] text-[#8FA4C9] hover:border-[#FCEE0A] hover:text-[#FCEE0A]'
                  }`}
                >
                  {forceHelmets ? 'STANCE: COMBAT READY' : 'STANCE: HQ IDLE'}
                </button>
              </div>

              {/* 2.5D Cyberpunk Precinct HQ Diorama */}
              <div className="relative min-h-0 flex-1">
                <PrecinctHqScene
                  onSelectAgent={handleSelectAgentOnCanvas}
                  forceHelmets={forceHelmets}
                />
                <AgentInspectorDrawer
                  agentId={inspectorOpen ? selectedAgentId : null}
                  onClose={() => setInspectorOpen(false)}
                />
              </div>

              {/* Bottom Live Squad Telemetry Strip with Mini Bars */}
              <div className="z-20 grid grid-cols-2 gap-2 border-t border-[#1F2B42] bg-[#0E1526]/98 px-3 py-2 sm:grid-cols-4">
                {AGENT_IDS.map((id) => {
                  const a = agents[id];
                  const active = inspectorOpen && selectedAgentId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleSelectAgentOnCanvas(id)}
                      className={`cyber-clip-sm flex flex-col gap-1.5 border px-3 py-2 text-left transition ${
                        active
                          ? 'border-[#FCEE0A] bg-[#131E36] shadow-[0_0_16px_rgba(252,238,10,0.16)]'
                          : 'border-[#1F2B42] bg-[#080D1A] hover:border-[#00F0FF]/60'
                      }`}
                      style={{ borderLeftWidth: '3px', borderLeftColor: a.accentColor }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] font-bold tracking-wider text-[#E6EDF7]">
                          {a.name.toUpperCase()}
                        </span>
                        <span
                          className="text-[9px] font-bold tracking-wider"
                          style={{ color: a.accentColor }}
                        >
                          {a.zone}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[9px]">
                        <div>
                          <div className="mb-0.5 flex justify-between text-[#9bb0d4]">
                            <span>STR</span>
                            <span className="text-[#FF9E00]">{a.cortisol}%</span>
                          </div>
                          <div className="h-1 bg-[#1A2438]">
                            <div
                              className="h-full bg-[#FF9E00]"
                              style={{ width: `${a.cortisol}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="mb-0.5 flex justify-between text-[#9bb0d4]">
                            <span>CHR</span>
                            <span className={a.chromeLoad >= 75 ? 'font-bold text-[#FF003C]' : 'text-[#00F0FF]'}>
                              {a.chromeLoad}%
                            </span>
                          </div>
                          <div className="h-1 bg-[#1A2438]">
                            <div
                              className="h-full"
                              style={{
                                width: `${a.chromeLoad}%`,
                                backgroundColor: a.chromeLoad >= 75 ? '#FF003C' : '#00F0FF',
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {activeView === 'CITY' && (
            <div className="relative min-h-0 flex-1">
              <CityRadarScene />
            </div>
          )}

          {activeView === 'ROSTER' && (
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <SquadRosterPanel />
            </div>
          )}
        </main>

        {/* Right Persistent Sidebar: Live Comms & Episodic Ledger */}
        <aside className="flex w-80 shrink-0 flex-col border-l border-[#1F2B42] bg-[#0B1120] xl:w-96">
          <div className="grid grid-cols-2 border-b border-[#1F2B42] bg-[#0E1526]">
            <button
              type="button"
              onClick={() => setSidebarTab('COMMS')}
              className={`flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-bold tracking-widest transition ${
                sidebarTab === 'COMMS'
                  ? 'border-b-2 border-[#FCEE0A] bg-[#070A14] text-[#FCEE0A]'
                  : 'text-[#7B8EB0] hover:text-[#E6EDF7]'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              LIVE COMMS ({comms.length})
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab('LEDGER')}
              className={`flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-bold tracking-widest transition ${
                sidebarTab === 'LEDGER'
                  ? 'border-b-2 border-[#FF2A85] bg-[#070A14] text-[#FF2A85]'
                  : 'text-[#7B8EB0] hover:text-[#E6EDF7]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              LEDGER ({ledger.length}/8)
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
            {sidebarTab === 'COMMS' ? (
              comms.map((msg) => {
                const accent = getCommsAccent(msg, agents);
                return (
                  <div
                    key={msg.id}
                    className="cyber-clip-sm border border-[#1F2B42] bg-[#0E1526]/90 p-2.5 text-xs shadow-sm"
                    style={{ borderLeftWidth: '3px', borderLeftColor: accent }}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-bold tracking-wider" style={{ color: accent }}>
                        {msg.speakerLabel}
                      </span>
                      <span className="text-[#7B8EB0]">{msg.simTimeLabel}</span>
                    </div>
                    <p className="leading-relaxed text-[#E8F0FF]">{msg.text}</p>
                    {msg.thought && (
                      <p className="mt-1 text-[10px] italic text-[#7B8EB0]">
                        thought: {msg.thought}
                      </p>
                    )}
                  </div>
                );
              })
            ) : (
              ledger.map((entry) => (
                <div
                  key={entry.id}
                  className="cyber-clip-sm border border-[#1F2B42] border-l-[3px] border-l-[#FF2A85] bg-[#0E1526]/90 p-2.5 text-xs"
                >
                  <div className="mb-1 flex items-center justify-between text-[10px]">
                    <span className="font-bold tracking-wider text-[#FCEE0A]">
                      {entry.category}
                    </span>
                    <span className="text-[#7B8EB0]">{entry.simTimeLabel}</span>
                  </div>
                  <p className="leading-relaxed text-[#D0DDF5]">{entry.summary}</p>
                  {entry.outcome && (
                    <div className="mt-1.5 inline-block border border-[#00F0FF]/50 bg-[#00F0FF]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#00F0FF]">
                      OUTCOME: {entry.outcome}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </aside>
      </div>

      <ByokSettingsModal />
      <CrisisSpawnerModal open={crisisModalOpen} onClose={() => setCrisisModalOpen(false)} />
    </div>
  );
}

export default App;
