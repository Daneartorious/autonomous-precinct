import { useState } from 'react';
import { Activity, Brain, Cpu, Send, Shield, X, Zap } from 'lucide-react';
import { kinematicsEngine } from '../engine/kinematics';
import { requestAgentIntent } from '../llm/client';
import { usePrecinctStore } from '../store/usePrecinctStore';
import type { AgentId } from '../types/simulation';

const AGENT_IDS: AgentId[] = ['vance', 'nyx', 'kael', 'sora'];

export function AgentInspectorDrawer({
  agentId,
  onClose,
}: {
  agentId: AgentId | null;
  onClose: () => void;
}) {
  const agents = usePrecinctStore((s) => s.agents);
  const affinityMatrix = usePrecinctStore((s) => s.affinityMatrix);
  const ledger = usePrecinctStore((s) => s.ledger);
  const standingPosture = usePrecinctStore((s) => s.standingPosture);
  const byok = usePrecinctStore((s) => s.byok);
  const applyAgentIntent = usePrecinctStore((s) => s.applyAgentIntent);
  const pushComms = usePrecinctStore((s) => s.pushComms);

  const [order, setOrder] = useState('');
  const [busy, setBusy] = useState(false);

  if (!agentId) return null;
  const agent = agents[agentId];

  const handleSendOrder = async () => {
    const trimmed = order.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setOrder('');

    pushComms({
      tier: 'OVERWATCH',
      speakerId: 'OVERWATCH',
      speakerLabel: `OVERWATCH -> ${agent.name.toUpperCase()}`,
      text: trimmed,
      zone: agent.zone,
    });

    const result = await requestAgentIntent({
      byok,
      agent,
      allAgents: agents,
      affinity: affinityMatrix,
      ledger,
      standingPosture,
      overwatchOrder: trimmed,
    });

    applyAgentIntent(agent.id, result.data);
    if (result.data.targetZone) {
      kinematicsEngine.commandAgentToZone(agent.id, result.data.targetZone, result.data.speech);
    } else if (result.data.speech) {
      kinematicsEngine.showBubble(agent.id, result.data.speech);
    }
    setBusy(false);
  };

  return (
    <div
      className="cyber-clip absolute top-3 left-3 bottom-3 z-30 flex w-84 flex-col border bg-[#070B16]/95 shadow-[0_0_36px_rgba(0,0,0,0.9)] backdrop-blur-sm"
      style={{ borderColor: `${agent.accentColor}99` }}
    >
      {/* Accent Header */}
      <div
        className="flex items-center justify-between border-b border-[#1F2B42] bg-[#0E1526] px-3.5 py-2.5"
        style={{ borderLeft: `4px solid ${agent.accentColor}` }}
      >
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4" style={{ color: agent.accentColor }} />
          <div>
            <div className="text-xs font-bold tracking-widest text-[#FCEE0A]">
              {agent.name.toUpperCase()} // {agent.callsign}
            </div>
            <div className="text-[10px] text-[#9bb0d4]">
              {agent.role} • <span style={{ color: agent.accentColor }}>{agent.zone}</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="border border-[#1F2B42] p-1 text-[#7B8EB0] transition hover:border-[#FF003C] hover:text-[#FF003C]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-3.5 overflow-y-auto p-3.5 text-xs">
        <div
          className="border-l-2 bg-[#0E1526]/80 px-2.5 py-2 text-[11px] italic text-[#C7D7F2]"
          style={{ borderColor: agent.accentColor }}
        >
          &ldquo;{agent.thought}&rdquo;
        </div>

        {/* Metrics */}
        <div className="space-y-2.5 border border-[#1F2B42] bg-[#0E1526]/75 p-3">
          {[
            { label: 'CORTISOL (STRESS)', val: agent.cortisol, color: '#FF9E00', danger: 80 },
            { label: 'CHROME LOAD (PSYCHOSIS)', val: agent.chromeLoad, color: '#00F0FF', danger: 75 },
            { label: 'FATIGUE', val: agent.fatigue, color: '#00FF9D', danger: 80 },
          ].map((m) => (
            <div key={m.label}>
              <div className="mb-1 flex justify-between text-[10px]">
                <span className="tracking-wider text-[#7B8EB0]">{m.label}</span>
                <span className={m.val >= m.danger ? 'font-bold text-[#FF003C]' : 'font-semibold text-[#E6EDF7]'}>
                  {m.val}%
                </span>
              </div>
              <div className="h-2 bg-[#1A2438]">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${m.val}%`,
                    backgroundColor: m.val >= m.danger ? '#FF003C' : m.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Skills */}
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold tracking-widest text-[#00F0FF]">
            <Cpu className="h-3.5 w-3.5" />
            <span>SKILLS &amp; CYBERWARE</span>
          </div>
          <div className="space-y-1.5">
            {agent.skills.map((s) => (
              <div
                key={s.id}
                className="border border-[#1F2B42] bg-[#0E1526]/75 p-2.5 transition hover:border-[#00F0FF]/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#E6EDF7]">{s.name}</span>
                  <span className="border border-[#00F0FF]/40 bg-[#00F0FF]/15 px-1.5 py-0.5 text-[8px] font-bold text-[#00F0FF]">
                    {s.tag}
                  </span>
                </div>
                <div className="mt-0.5 text-[10px] text-[#FCEE0A]">{s.cyberware}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Affinity */}
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold tracking-widest text-[#00FF9D]">
            <Activity className="h-3.5 w-3.5" />
            <span>SQUAD AFFINITY</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {AGENT_IDS.filter((id) => id !== agent.id).map((other) => {
              const val = affinityMatrix[agent.id][other];
              return (
                <div
                  key={other}
                  className="border border-[#1F2B42] bg-[#0E1526] py-1.5 text-center text-[10px]"
                >
                  <div className="uppercase text-[#7B8EB0]">{agents[other].name}</div>
                  <div
                    className={`text-xs font-bold ${
                      val >= 15
                        ? 'text-[#00FF9D]'
                        : val <= -15
                          ? 'text-[#FF003C]'
                          : 'text-[#FCEE0A]'
                    }`}
                  >
                    {val > 0 ? `+${val}` : val}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Direct Order */}
      <div className="border-t border-[#1F2B42] bg-[#0E1526] p-3">
        <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold tracking-widest text-[#FCEE0A]">
          <Brain className="h-3.5 w-3.5" />
          <span>DIRECT OVERWATCH COMMS</span>
        </div>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={order}
            onChange={(e) => setOrder(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleSendOrder();
            }}
            placeholder={`Order ${agent.name} (e.g. "Go to Medbay")...`}
            className="flex-1 border border-[#1F2B42] bg-[#070B16] px-2.5 py-1.5 text-xs text-[#E6EDF7] outline-none focus:border-[#FCEE0A]"
          />
          <button
            type="button"
            disabled={busy || !order.trim()}
            onClick={() => void handleSendOrder()}
            className="cyber-clip-sm border border-[#FCEE0A] bg-[#FCEE0A] px-3 text-[#070B16] transition hover:bg-[#FCEE0A]/90 disabled:opacity-40"
          >
            {busy ? <Zap className="h-3.5 w-3.5 animate-pulse" /> : <Send className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
