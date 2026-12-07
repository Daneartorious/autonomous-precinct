import { useState } from 'react';
import { AlertTriangle, Crosshair, Siren, X } from 'lucide-react';
import { SITUATION_SEEDS } from '../data/districts';
import { cognitiveEngine } from '../engine/cognitiveEngine';
import { usePrecinctStore } from '../store/usePrecinctStore';
import type { DistrictId } from '../types/simulation';

const DISTRICT_IDS: DistrictId[] = [
  'watson_industrial',
  'kabuki_market',
  'corpo_plaza',
  'heywood_glen',
  'pacifica_edge',
  'westbrook',
];

export function CrisisSpawnerModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const districts = usePrecinctStore((s) => s.districts);
  const activeIncident = usePrecinctStore((s) => s.activeIncident);
  const setActiveView = usePrecinctStore((s) => s.setActiveView);

  const [districtId, setDistrictId] = useState<DistrictId>('kabuki_market');
  const [severity, setSeverity] = useState<number>(82);
  const [archetype, setArchetype] = useState<string>('RANDOM');
  const [fastTrack, setFastTrack] = useState<boolean>(false);

  if (!open) return null;

  const handleLaunch = () => {
    if (activeIncident) return;
    cognitiveEngine.spawnCityIncident(
      districtId,
      severity,
      archetype === 'RANDOM' ? undefined : archetype,
      fastTrack,
    );
    setActiveView('CITY');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="cyber-clip w-full max-w-xl border-2 border-[#FF003C]/70 bg-[#070B16] text-[#E6EDF7] shadow-[0_0_48px_rgba(255,0,60,0.22)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1F2B42] bg-[#160a14] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Siren className="h-5 w-5 text-[#FF003C]" />
            <div>
              <h2 className="text-sm font-black tracking-[0.2em] text-[#FCEE0A]">
                DIRECTOR // SPAWN NIGHT CITY INCIDENT
              </h2>
              <p className="text-[10px] text-[#9bb0d4]">
                Inject a live cyberpsycho escalation into the Metro City Threat Grid
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#1F2B42] p-1 text-[#7B8EB0] hover:border-[#FF003C] hover:text-[#FF003C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-5">
          {/* District Grid */}
          <div>
            <label className="mb-2 block text-[10px] font-bold tracking-widest text-[#00F0FF]">
              1. SELECT TARGET SECTOR
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {DISTRICT_IDS.map((id) => {
                const d = districts[id];
                const selected = id === districtId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDistrictId(id)}
                    className={`cyber-clip-sm border p-2.5 text-left transition ${
                      selected
                        ? 'border-[#FCEE0A] bg-[#15203a] shadow-[0_0_14px_rgba(252,238,10,0.18)]'
                        : 'border-[#1F2B42] bg-[#0E1526] hover:border-[#00F0FF]/50'
                    }`}
                  >
                    <div className="text-[11px] font-bold text-[#FCEE0A]">
                      {d.name.toUpperCase()}
                    </div>
                    <div className="mt-0.5 text-[9px] text-[#9bb0d4]">
                      THR {d.threatIndex}% • HEAT {d.corporateHeat}%
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Severity Slider */}
          <div>
            <div className="mb-1 flex items-center justify-between text-[10px] font-bold tracking-widest">
              <span className="text-[#00F0FF]">2. THREAT SEVERITY INDEX</span>
              <span className="text-[#FF003C]">{severity} / 100</span>
            </div>
            <input
              type="range"
              min={45}
              max={100}
              value={severity}
              onChange={(e) => setSeverity(Number(e.target.value))}
              className="w-full accent-[#FF003C]"
            />
          </div>

          {/* Situation Archetype Selector */}
          <div>
            <label className="mb-1.5 block text-[10px] font-bold tracking-widest text-[#00F0FF]">
              3. SUBJECT ARCHETYPE (EMERGENT OUTCOME SEED)
            </label>
            <select
              value={archetype}
              onChange={(e) => setArchetype(e.target.value)}
              className="w-full border border-[#1F2B42] bg-[#0E1526] px-3 py-2 text-xs text-[#FCEE0A] outline-none focus:border-[#FCEE0A]"
            >
              <option value="RANDOM">Random Emergent Scenario (Recommended)</option>
              {SITUATION_SEEDS.map((s) => (
                <option key={s.archetype} value={s.archetype}>
                  {s.subjectLabel} [{s.complianceLikelihood} compliance]
                </option>
              ))}
            </select>
          </div>
          {/* Optional Fast-Track AV Drop */}
          <label className="flex cursor-pointer items-center justify-between border border-[#00F0FF]/35 bg-[#0E1526] px-3 py-2.5">
            <div>
              <div className="text-xs font-bold tracking-wider text-[#00F0FF]">
                FAST-TRACK AV HOT-DROP (OPTIONAL)
              </div>
              <div className="text-[10px] text-[#9bb0d4]">
                Skip escalation &amp; transit timers — drop straight into the seeded 3D RTS Sat-Link in ~1.5s
              </div>
            </div>
            <input
              type="checkbox"
              checked={fastTrack}
              onChange={(e) => setFastTrack(e.target.checked)}
              className="h-4 w-4 accent-[#00F0FF]"
            />
          </label>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#1F2B42] bg-[#0E1526] px-5 py-3">
          <span className="flex items-center gap-1.5 text-[10px] text-[#9bb0d4]">
            <Crosshair className="h-3.5 w-3.5 text-[#00F0FF]" />
            Switches automatically to Metro City Radar
          </span>
          <button
            type="button"
            disabled={Boolean(activeIncident)}
            onClick={handleLaunch}
            className="cyber-clip-sm flex items-center gap-1.5 border border-[#FF003C] bg-[#FF003C] px-4 py-2 text-xs font-black tracking-wider text-white transition hover:bg-[#FF003C]/90 disabled:opacity-40"
          >
            <AlertTriangle className="h-4 w-4" />
            {activeIncident ? 'INCIDENT ALREADY ACTIVE' : 'TRIGGER ESCALATION'}
          </button>
        </div>
      </div>
    </div>
  );
}
