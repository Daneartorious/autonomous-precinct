import { Radio, ShieldAlert, Terminal } from 'lucide-react';

export function App() {
  return (
    <div className="relative flex h-full w-full flex-col bg-[#080B12] text-[#E6EDF7]">
      <div className="crt-scanlines pointer-events-none absolute inset-0 z-50" />

      <header className="flex items-center justify-between border-b border-[#1C2536] bg-[#0F1522]/95 px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center border border-[#FCEE0A] bg-[#FCEE0A]/10 text-[#FCEE0A]">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-[0.2em] text-[#FCEE0A]">
              MAXTAC // OVERWATCH
            </h1>
            <p className="text-[11px] tracking-widest text-[#6B7A99]">
              AUTONOMOUS TACTICAL PRECINCT &amp; NIGHT CITY DISPATCH
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 border border-[#00F0FF]/40 bg-[#00F0FF]/10 px-3 py-1 text-xs tracking-wider text-[#00F0FF]">
          <Radio className="h-3.5 w-3.5 animate-pulse" />
          <span>SYSTEM BOOTSTRAP READY</span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-6">
        <div className="max-w-lg border border-[#1C2536] bg-[#0F1522]/90 p-6 shadow-[0_0_40px_rgba(0,240,255,0.06)]">
          <div className="mb-3 flex items-center gap-2 text-xs tracking-[0.2em] text-[#00F0FF]">
            <Terminal className="h-4 w-4" />
            <span>MILESTONE 0 // INITIALIZATION COMPLETE</span>
          </div>
          <p className="text-sm leading-relaxed text-[#A8B6D0]">
            Workspace scaffolded with Vite, React, TypeScript, Tailwind CSS, Zustand, Zod, and the
            local LLM dev proxy. Ready for Milestone 1: Core State, Roster, Episodic Ledger &amp;
            Multi-Provider BYOK Engine.
          </p>
        </div>
      </main>
    </div>
  );
}

export default App;
