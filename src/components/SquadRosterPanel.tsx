import { useState } from 'react';
import {
  Activity,
  Brain,
  Cpu,
  MessageSquare,
  Send,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import { requestAgentIntent, requestBanterExchange } from '../llm/client';
import { usePrecinctStore } from '../store/usePrecinctStore';
import type { AgentId } from '../types/simulation';

const AGENT_IDS: AgentId[] = ['vance', 'nyx', 'kael', 'sora'];

function StatBar({
  label,
  value,
  color,
  dangerThreshold = 80,
}: {
  label: string;
  value: number;
  color: string;
  dangerThreshold?: number;
}) {
  const isDanger = value >= dangerThreshold;
  return (
    <div>
      <div className="mb-0.5 flex items-center justify-between text-[10px]">
        <span className="tracking-wider text-[#6B7A99]">{label}</span>
        <span className={isDanger ? 'font-bold text-[#FF003C]' : 'text-[#E6EDF7]'}>
          {value}%
        </span>
      </div>
      <div className="h-1.5 w-full bg-[#1C2536]">
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${value}%`,
            backgroundColor: isDanger ? '#FF003C' : color,
          }}
        />
      </div>
    </div>
  );
}

export function SquadRosterPanel() {
  const agents = usePrecinctStore((s) => s.agents);
  const affinityMatrix = usePrecinctStore((s) => s.affinityMatrix);
  const ledger = usePrecinctStore((s) => s.ledger);
  const standingPosture = usePrecinctStore((s) => s.standingPosture);
  const byok = usePrecinctStore((s) => s.byok);
  const selectedAgentId = usePrecinctStore((s) => s.selectedAgentId) ?? 'vance';
  const setSelectedAgentId = usePrecinctStore((s) => s.setSelectedAgentId);
  const applyAgentIntent = usePrecinctStore((s) => s.applyAgentIntent);
  const applyAgentDeltas = usePrecinctStore((s) => s.applyAgentDeltas);
  const shiftAffinity = usePrecinctStore((s) => s.shiftAffinity);
  const pushComms = usePrecinctStore((s) => s.pushComms);

  const [directOrder, setDirectOrder] = useState('');
  const [busy, setBusy] = useState(false);

  const selected = agents[selectedAgentId];

  const handleSendDirectOrder = async () => {
    const trimmed = directOrder.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setDirectOrder('');

    pushComms({
      tier: 'OVERWATCH',
      speakerId: 'OVERWATCH',
      speakerLabel: `OVERWATCH -> ${selected.name.toUpperCase()}`,
      text: trimmed,
      zone: selected.zone,
    });

    const result = await requestAgentIntent({
      byok,
      agent: selected,
      allAgents: agents,
      affinity: affinityMatrix,
      ledger,
      standingPosture,
      overwatchOrder: trimmed,
    });

    applyAgentIntent(selected.id, result.data);
    pushComms({
      tier: 'SYSTEM',
      speakerId: 'DISPATCH',
      speakerLabel: 'COGNITIVE ROUTER',
      text: `${selected.callsign} executed ${result.data.action} (${result.meta.source} / ${result.meta.model}, ${result.meta.latencyMs}ms)${result.meta.fallbackReason ? ` [fallback: ${result.meta.fallbackReason}]` : ''}`,
    });
    setBusy(false);
  };

  const handleTriggerSampleBanter = async () => {
    if (busy) return;
    setBusy(true);
    const partnerId: AgentId = selected.id === 'vance' ? 'kael' : 'vance';
    const partner = agents[partnerId];
    const result = await requestBanterExchange({
      byok,
      agentA: selected,
      agentB: partner,
      zone: selected.zone,
      affinityAB: affinityMatrix[selected.id][partnerId],
      ledger,
    });

    for (const line of result.data.lines) {
      const speaker = agents[line.speakerId];
      pushComms({
        tier: 'TIER2_BANTER',
        speakerId: line.speakerId,
        speakerLabel: `${speaker.name.toUpperCase()} // ${speaker.callsign}`,
        text: line.speech,
        thought: line.thought,
        zone: selected.zone,
      });
    }

    for (const [id, delta] of Object.entries(result.data.cortisolDeltas)) {
      if (typeof delta === 'number') {
        applyAgentDeltas(id as AgentId, { cortisol: delta });
      }
    }
    if (result.data.affinityDelta !== 0) {
      shiftAffinity(selected.id, partnerId, result.data.affinityDelta, true);
    }
    setBusy(false);
  };

  return (
    <div className="grid h-full grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: 4 Operative Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
        {AGENT_IDS.map((id) => {
          const agent = agents[id];
          const isSelected = id === selectedAgentId;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSelectedAgentId(id)}
              className={`flex flex-col justify-between border p-3.5 text-left transition ${
                isSelected
                  ? 'border-[#FCEE0A] bg-[#0F1522] shadow-[0_0_20px_rgba(252,238,10,0.1)]'
                  : 'border-[#1C2536] bg-[#0F1522]/60 hover:border-[#00F0FF]/50'
              }`}
            >
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5"
                      style={{ backgroundColor: agent.accentColor }}
                    />
                    <span className="text-sm font-bold tracking-wider text-[#E6EDF7]">
                      {agent.name.toUpperCase()}
                    </span>
                    <span className="text-[10px] text-[#6B7A99]">{agent.callsign}</span>
                  </div>
                  <span className="border border-[#1C2536] bg-[#080B12] px-1.5 py-0.5 text-[10px] text-[#00F0FF]">
                    {agent.zone}
                  </span>
                </div>

                <div className="mb-3 flex items-center justify-between text-[11px] text-[#A8B6D0]">
                  <span>{agent.role}</span>
                  <span className="text-[10px] text-[#FCEE0A]">{agent.action}</span>
                </div>

                <div className="space-y-2">
                  <StatBar label="CORTISOL (STRESS)" value={agent.cortisol} color="#FF9E00" />
                  <StatBar
                    label="CHROME LOAD (PSYCHOSIS)"
                    value={agent.chromeLoad}
                    color="#00F0FF"
                    dangerThreshold={75}
                  />
                  <StatBar label="FATIGUE" value={agent.fatigue} color="#00FF9D" />
                </div>
              </div>

              <div className="mt-3 border-t border-[#1C2536] pt-2 text-[11px] italic text-[#8FA2C2]">
                &ldquo;{agent.thought}&rdquo;
              </div>
            </button>
          );
        })}
      </div>

      {/* Right: Selected Operative Inspector + Skills + Direct Comms */}
      <div className="flex flex-col justify-between border border-[#1C2536] bg-[#0F1522]/85 p-4 lg:col-span-5">
        <div className="space-y-4 overflow-y-auto pr-1">
          <div className="flex items-start justify-between border-b border-[#1C2536] pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4" style={{ color: selected.accentColor }} />
                <h3 className="text-sm font-bold tracking-[0.16em] text-[#FCEE0A]">
                  {selected.name.toUpperCase()} // {selected.callsign}
                </h3>
              </div>
              <p className="mt-1 text-xs text-[#A8B6D0]">{selected.personalitySummary}</p>
            </div>
          </div>

          {/* Cyberware & Skills */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold tracking-[0.18em] text-[#00F0FF]">
              <Cpu className="h-3.5 w-3.5" />
              <span>CYBERWARE &amp; TACTICAL SKILLS</span>
            </div>
            <div className="space-y-2">
              {selected.skills.map((skill) => (
                <div
                  key={skill.id}
                  className="border border-[#1C2536] bg-[#080B12]/90 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#E6EDF7]">{skill.name}</span>
                    <span className="border border-[#00F0FF]/40 bg-[#00F0FF]/10 px-1.5 py-0.5 text-[9px] text-[#00F0FF]">
                      {skill.tag}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#FCEE0A]/80">{skill.cyberware}</div>
                  <p className="mt-1 text-[11px] leading-snug text-[#8FA2C2]">
                    {skill.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Pairwise Affinity */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold tracking-[0.18em] text-[#00FF9D]">
              <Activity className="h-3.5 w-3.5" />
              <span>PAIRWISE AFFINITY MATRIX</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {AGENT_IDS.filter((id) => id !== selected.id).map((otherId) => {
                const score = affinityMatrix[selected.id][otherId];
                return (
                  <div
                    key={otherId}
                    className="border border-[#1C2536] bg-[#080B12] px-2.5 py-1.5 text-center"
                  >
                    <div className="text-[10px] uppercase text-[#6B7A99]">
                      {agents[otherId].name}
                    </div>
                    <div
                      className={`text-xs font-bold ${
                        score >= 15
                          ? 'text-[#00FF9D]'
                          : score <= -15
                            ? 'text-[#FF003C]'
                            : 'text-[#FCEE0A]'
                      }`}
                    >
                      {score > 0 ? `+${score}` : score}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Direct Overwatch Order + Banter Test */}
        <div className="mt-4 space-y-2 border-t border-[#1C2536] pt-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.16em] text-[#FCEE0A]">
              <Brain className="h-3.5 w-3.5" />
              DIRECT OVERWATCH ORDER
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={handleTriggerSampleBanter}
              className="flex items-center gap-1 border border-[#00F0FF]/40 bg-[#00F0FF]/10 px-2 py-0.5 text-[10px] text-[#00F0FF] transition hover:bg-[#00F0FF]/20 disabled:opacity-50"
            >
              <Sparkles className="h-3 w-3" />
              Test Tier-2 Banter
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={directOrder}
              onChange={(e) => setDirectOrder(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSendDirectOrder();
              }}
              placeholder={`Order ${selected.name} (e.g. "Report to Medbay for eval")...`}
              className="flex-1 border border-[#1C2536] bg-[#080B12] px-2.5 py-2 text-xs text-[#E6EDF7] outline-none focus:border-[#FCEE0A]"
            />
            <button
              type="button"
              disabled={busy || !directOrder.trim()}
              onClick={() => void handleSendDirectOrder()}
              className="flex items-center gap-1 border border-[#FCEE0A] bg-[#FCEE0A] px-3 py-2 text-xs font-bold text-[#080B12] transition hover:bg-[#FCEE0A]/90 disabled:opacity-40"
            >
              {busy ? <Zap className="h-3.5 w-3.5 animate-pulse" /> : <Send className="h-3.5 w-3.5" />}
            </button>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-[#6B7A99]">
            <MessageSquare className="h-3 w-3" />
            <span>
              Mode: {byok.offlineMode ? 'Offline Heuristic' : `Live (${byok.profiles[byok.lightProviderId].label})`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
