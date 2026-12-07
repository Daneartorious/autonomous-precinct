import { useEffect, useState } from 'react';
import {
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
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ByokSettingsModal } from './components/ByokSettingsModal';
import { SquadRosterPanel } from './components/SquadRosterPanel';
import { requestSquadMeeting } from './llm/client';
import { cognitiveQueue } from './llm/queue';
import { formatSimClock, usePrecinctStore } from './store/usePrecinctStore';
import type { AgentId, DistrictId } from './types/simulation';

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
  const comms = usePrecinctStore((s) => s.comms);
  const queueInFlight = usePrecinctStore((s) => s.queueInFlight);
  const queuePending = usePrecinctStore((s) => s.queuePending);

  const setSimSpeed = usePrecinctStore((s) => s.setSimSpeed);
  const setActiveView = usePrecinctStore((s) => s.setActiveView);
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
  const [meetingTopic, setMeetingTopic] = useState('');
  const [meetingBusy, setMeetingBusy] = useState(false);

  useEffect(() => {
    return cognitiveQueue.subscribe((inFlight, pending) => {
      setQueueStats(inFlight, pending);
    });
  }, [setQueueStats]);

  const handleCallHolotableBriefing = async () => {
    const topic = meetingTopic.trim() || 'Review Night City threat telemetry and squad readiness';
    if (meetingBusy) return;
    setMeetingBusy(true);
    setMeetingTopic('');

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

    for (const line of result.data.lines) {
      const speaker = agents[line.speakerId];
      pushComms({
        tier: 'MEETING',
        speakerId: line.speakerId,
        speakerLabel: `${speaker.name.toUpperCase()} // ${speaker.callsign}`,
        text: line.speech,
        thought: line.thought,
        zone: 'HOLOTABLE',
      });
    }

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
      text: `Briefing concluded (${result.meta.source} / ${result.meta.model}, ${result.meta.latencyMs}ms). Posture: ${result.data.recommendedPosture ?? standingPosture}.`,
    });
    setMeetingBusy(false);
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-[#080B12] text-[#E6EDF7]">
      <div className="crt-scanlines pointer-events-none absolute inset-0 z-40" />

      {/* Top Tactical Header */}
      <header className="z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#1C2536] bg-[#0F1522]/95 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center border border-[#FCEE0A] bg-[#FCEE0A]/10 text-[#FCEE0A]">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-[0.2em] text-[#FCEE0A]">
                MAXTAC // OVERWATCH
              </h1>
              <span className="border border-[#00F0FF]/40 bg-[#00F0FF]/10 px-1.5 py-0.5 text-[10px] text-[#00F0FF]">
                {formatSimClock(simMinutes)} NC
              </span>
            </div>
            <p className="text-[10px] tracking-widest text-[#6B7A99]">
              POSTURE: <span className="text-[#00FF9D]">{standingPosture}</span> • QUEUE:{' '}
              {queueInFlight}/2 ({queuePending} queued)
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center border border-[#1C2536] bg-[#080B12]">
          <button
            type="button"
            onClick={() => setActiveView('HQ')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold tracking-wider transition ${
              activeView === 'HQ'
                ? 'bg-[#FCEE0A] text-[#080B12]'
                : 'text-[#8FA2C2] hover:text-[#E6EDF7]'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            PRECINCT HQ
          </button>
          <button
            type="button"
            onClick={() => setActiveView('CITY')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold tracking-wider transition ${
              activeView === 'CITY'
                ? 'bg-[#00F0FF] text-[#080B12]'
                : 'text-[#8FA2C2] hover:text-[#E6EDF7]'
            }`}
          >
            <Radar className="h-3.5 w-3.5" />
            METRO CITY RADAR
          </button>
        </div>

        {/* Speed, Audio, BYOK, Reset */}
        <div className="flex items-center gap-2">
          <div className="flex items-center border border-[#1C2536] bg-[#080B12]">
            {([0, 1, 2] as const).map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => setSimSpeed(speed)}
                className={`flex items-center gap-1 px-2 py-1 text-[11px] font-bold transition ${
                  simSpeed === speed
                    ? 'bg-[#00F0FF]/20 text-[#00F0FF]'
                    : 'text-[#6B7A99] hover:text-[#E6EDF7]'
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
            className="border border-[#1C2536] bg-[#080B12] p-1.5 text-[#8FA2C2] transition hover:border-[#00F0FF] hover:text-[#00F0FF]"
          >
            {audioMuted ? <VolumeX className="h-4 w-4 text-[#FF003C]" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setByokDrawerOpen(true)}
            className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-bold tracking-wider transition ${
              byok.offlineMode
                ? 'border-[#FF9E00]/60 bg-[#FF9E00]/10 text-[#FF9E00] hover:bg-[#FF9E00]/20'
                : 'border-[#00FF9D]/60 bg-[#00FF9D]/10 text-[#00FF9D] hover:bg-[#00FF9D]/20'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            {byok.offlineMode ? 'BYOK (OFFLINE)' : 'BYOK (LIVE)'}
          </button>

          <button
            type="button"
            onClick={resetSimulation}
            title="Reset Simulation State (preserves API keys)"
            className="border border-[#1C2536] bg-[#080B12] p-1.5 text-[#6B7A99] transition hover:border-[#FF003C] hover:text-[#FF003C]"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Split: Switchable Viewport + Persistent Live Comms Sidebar */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <main className="flex min-w-0 flex-1 flex-col overflow-y-auto p-4">
          {activeView === 'HQ' ? (
            <div className="flex h-full flex-col gap-4">
              {/* Overwatch Holotable Briefing Bar */}
              <div className="flex flex-wrap items-center gap-2 border border-[#00F0FF]/30 bg-[#0F1522]/90 px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-[#00F0FF]">
                  <Users className="h-4 w-4" />
                  <span>HOLOTABLE COMMAND:</span>
                </div>
                <input
                  type="text"
                  value={meetingTopic}
                  onChange={(e) => setMeetingTopic(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleCallHolotableBriefing();
                  }}
                  placeholder='Summon all 4 operatives (e.g. "Address Kael chromeLoad" or "Switch to strict non-lethal")...'
                  className="min-w-[240px] flex-1 border border-[#1C2536] bg-[#080B12] px-2.5 py-1.5 text-xs text-[#E6EDF7] outline-none focus:border-[#00F0FF]"
                />
                <button
                  type="button"
                  disabled={meetingBusy}
                  onClick={() => void handleCallHolotableBriefing()}
                  className="border border-[#00F0FF] bg-[#00F0FF]/15 px-3 py-1.5 text-xs font-bold tracking-wider text-[#00F0FF] transition hover:bg-[#00F0FF]/25 disabled:opacity-50"
                >
                  {meetingBusy ? 'BRIEFING ACTIVE...' : 'CALL BRIEFING'}
                </button>
              </div>

              {/* Milestone 1 Roster, Skills & Direct Comms */}
              <div className="min-h-0 flex-1">
                <SquadRosterPanel />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(districts) as DistrictId[]).map((id) => {
                const d = districts[id];
                return (
                  <div
                    key={id}
                    className="border border-[#1C2536] bg-[#0F1522]/85 p-4"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-bold tracking-wider text-[#FCEE0A]">
                        {d.name.toUpperCase()}
                      </span>
                      <span className="text-[10px] text-[#00F0FF]">{d.code}</span>
                    </div>
                    <p className="mb-3 text-[11px] text-[#8FA2C2]">{d.signatureTrait}</p>
                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-[#6B7A99]">THREAT INDEX</span>
                        <span className="font-bold text-[#FF003C]">{d.threatIndex}/100</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6B7A99]">CORPORATE HEAT</span>
                        <span className="font-bold text-[#FF9E00]">{d.corporateHeat}/100</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6B7A99]">CIVILIAN DENSITY</span>
                        <span className="font-bold text-[#00F0FF]">{d.civilianDensity}/100</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>

        {/* Right Persistent Sidebar: Live Comms & Episodic Ledger */}
        <aside className="flex w-80 shrink-0 flex-col border-l border-[#1C2536] bg-[#0F1522]/90 xl:w-96">
          <div className="grid grid-cols-2 border-b border-[#1C2536]">
            <button
              type="button"
              onClick={() => setSidebarTab('COMMS')}
              className={`flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-bold tracking-widest transition ${
                sidebarTab === 'COMMS'
                  ? 'border-b-2 border-[#FCEE0A] bg-[#080B12] text-[#FCEE0A]'
                  : 'text-[#6B7A99] hover:text-[#E6EDF7]'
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
                  ? 'border-b-2 border-[#00F0FF] bg-[#080B12] text-[#00F0FF]'
                  : 'text-[#6B7A99] hover:text-[#E6EDF7]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              LEDGER ({ledger.length}/8)
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
            {sidebarTab === 'COMMS' ? (
              comms.map((msg) => (
                <div
                  key={msg.id}
                  className="border border-[#1C2536] bg-[#080B12]/90 p-2.5 text-xs"
                >
                  <div className="mb-1 flex items-center justify-between gap-2 text-[10px]">
                    <span
                      className={`font-bold tracking-wider ${
                        msg.tier === 'OVERWATCH'
                          ? 'text-[#FCEE0A]'
                          : msg.tier === 'MEETING'
                            ? 'text-[#00FF9D]'
                            : msg.tier === 'SYSTEM'
                              ? 'text-[#6B7A99]'
                              : 'text-[#00F0FF]'
                      }`}
                    >
                      {msg.speakerLabel}
                    </span>
                    <span className="text-[#6B7A99]">{msg.simTimeLabel}</span>
                  </div>
                  <p className="leading-relaxed text-[#E6EDF7]">{msg.text}</p>
                  {msg.thought && (
                    <p className="mt-1 text-[10px] italic text-[#6B7A99]">
                      thought: {msg.thought}
                    </p>
                  )}
                </div>
              ))
            ) : (
              ledger.map((entry) => (
                <div
                  key={entry.id}
                  className="border border-[#1C2536] bg-[#080B12]/90 p-2.5 text-xs"
                >
                  <div className="mb-1 flex items-center justify-between text-[10px]">
                    <span className="font-bold text-[#FCEE0A]">{entry.category}</span>
                    <span className="text-[#6B7A99]">{entry.simTimeLabel}</span>
                  </div>
                  <p className="leading-relaxed text-[#C7D4EA]">{entry.summary}</p>
                  {entry.outcome && (
                    <div className="mt-1.5 inline-block border border-[#00F0FF]/40 bg-[#00F0FF]/10 px-1.5 py-0.5 text-[9px] text-[#00F0FF]">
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
    </div>
  );
}

export default App;
