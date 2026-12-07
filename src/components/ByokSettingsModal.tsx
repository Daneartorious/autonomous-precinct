import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  KeyRound,
  Loader2,
  PlugZap,
  RefreshCw,
  Server,
  ShieldAlert,
  WifiOff,
  X,
} from 'lucide-react';
import { testProviderConnection } from '../llm/client';
import { usePrecinctStore } from '../store/usePrecinctStore';
import type { ProviderProfile, ProviderProfileId } from '../types/simulation';

const PROFILE_ORDER: ProviderProfileId[] = ['ollama', 'cloudPrimary', 'cloudSecondary'];

function isProfileReadyForAutoFetch(p: ProviderProfile): boolean {
  const urlOk = /^https?:\/\/.+/i.test(p.baseUrl.trim());
  if (!urlOk) return false;
  if (p.kind === 'local') return true;
  return p.apiKey.trim().length >= 8;
}

export function ByokSettingsModal() {
  const open = usePrecinctStore((s) => s.byokDrawerOpen);
  const setOpen = usePrecinctStore((s) => s.setByokDrawerOpen);
  const byok = usePrecinctStore((s) => s.byok);
  const updateByok = usePrecinctStore((s) => s.updateByok);
  const updateProfile = usePrecinctStore((s) => s.updateProviderProfile);

  const [testingMap, setTestingMap] = useState<Record<ProviderProfileId, boolean>>({
    ollama: false,
    cloudPrimary: false,
    cloudSecondary: false,
  });

  // Track last tested (baseUrl + apiKey) fingerprint per profile to avoid duplicate auto-fetch loops
  const lastFetchedSigRef = useRef<Record<ProviderProfileId, string>>({
    ollama: '',
    cloudPrimary: '',
    cloudSecondary: '',
  });

  const runProfileTest = useCallback(
    async (id: ProviderProfileId, autoEnableOnSuccess = false) => {
      const liveByok = usePrecinctStore.getState().byok;
      const profile = liveByok.profiles[id];
      const sig = `${profile.baseUrl.trim()}|${profile.apiKey.trim()}|${liveByok.useDevProxy}`;
      lastFetchedSigRef.current[id] = sig;

      setTestingMap((m) => ({ ...m, [id]: true }));
      const result = await testProviderConnection(profile, liveByok.useDevProxy);

      const latest = usePrecinctStore.getState().byok.profiles[id];
      const nextModels = result.models.length > 0 ? result.models : latest.discoveredModels;
      const shouldAutoPickModel =
        result.ok &&
        nextModels.length > 0 &&
        (!latest.model.trim() || !nextModels.includes(latest.model.trim()));

      updateProfile(id, {
        ...(result.resolvedBaseUrl ? { baseUrl: result.resolvedBaseUrl } : {}),
        ...(autoEnableOnSuccess && result.ok ? { enabled: true } : {}),
        ...(shouldAutoPickModel ? { model: nextModels[0] } : {}),
        lastTestStatus: result.ok ? 'ok' : 'error',
        lastTestLatencyMs: result.latencyMs,
        lastTestMessage: result.message,
        discoveredModels: nextModels,
      });

      setTestingMap((m) => ({ ...m, [id]: false }));
    },
    [updateProfile],
  );

  // Auto-fetch models whenever endpoint + API key are entered or when drawer opens with saved keys
  useEffect(() => {
    if (!open) return;

    const timers: number[] = [];

    for (const id of PROFILE_ORDER) {
      const profile = byok.profiles[id];
      if (!isProfileReadyForAutoFetch(profile)) continue;

      const sig = `${profile.baseUrl.trim()}|${profile.apiKey.trim()}|${byok.useDevProxy}`;
      if (sig === lastFetchedSigRef.current[id]) continue;

      const timer = window.setTimeout(() => {
        void runProfileTest(id, true);
      }, 750);
      timers.push(timer);
    }

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [
    open,
    byok.useDevProxy,
    byok.profiles.ollama.baseUrl,
    byok.profiles.ollama.apiKey,
    byok.profiles.cloudPrimary.baseUrl,
    byok.profiles.cloudPrimary.apiKey,
    byok.profiles.cloudSecondary.baseUrl,
    byok.profiles.cloudSecondary.apiKey,
    runProfileTest,
  ]);

  if (!open) return null;

  const handleTestAllConfigured = () => {
    for (const id of PROFILE_ORDER) {
      if (isProfileReadyForAutoFetch(byok.profiles[id])) {
        void runProfileTest(id, true);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#FCEE0A]/40 bg-[#080B12] text-[#E6EDF7] shadow-[-12px_0_40px_rgba(0,0,0,0.75)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1C2536] bg-[#0F1522] px-5 py-4">
          <div className="flex items-center gap-3">
            <KeyRound className="h-5 w-5 text-[#FCEE0A]" />
            <div>
              <h2 className="text-sm font-bold tracking-[0.18em] text-[#FCEE0A]">
                BYOK // NEURAL ROUTING &amp; API CONFIG
              </h2>
              <p className="text-[11px] text-[#6B7A99]">
                Auto-fetches models on valid Base URL + API Key • Persisted in localStorage
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTestAllConfigured}
              className="cyber-clip-sm flex items-center gap-1.5 border border-[#00F0FF]/60 bg-[#00F0FF]/15 px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-[#00F0FF] transition hover:bg-[#00F0FF] hover:text-[#080B12]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              TEST ALL
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="border border-[#1C2536] p-1.5 text-[#6B7A99] transition hover:border-[#FF003C] hover:text-[#FF003C]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Global Mode & Routing */}
          <div className="grid grid-cols-1 gap-3 border border-[#1C2536] bg-[#0F1522]/80 p-4 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between border border-[#1C2536] bg-[#080B12] px-3 py-2.5">
              <div className="flex items-center gap-2">
                <WifiOff className="h-4 w-4 text-[#FF9E00]" />
                <div>
                  <div className="text-xs font-semibold tracking-wider text-[#E6EDF7]">
                    OFFLINE SIM MODE
                  </div>
                  <div className="text-[10px] text-[#6B7A99]">
                    Uncheck to route live LLM calls
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={byok.offlineMode}
                onChange={(e) => updateByok({ offlineMode: e.target.checked })}
                className="h-4 w-4 accent-[#FCEE0A]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between border border-[#1C2536] bg-[#080B12] px-3 py-2.5">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-[#00F0FF]" />
                <div>
                  <div className="text-xs font-semibold tracking-wider text-[#E6EDF7]">
                    VITE DEV PROXY
                  </div>
                  <div className="text-[10px] text-[#6B7A99]">
                    Bypass browser CORS in local dev
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={byok.useDevProxy}
                onChange={(e) => updateByok({ useDevProxy: e.target.checked })}
                className="h-4 w-4 accent-[#00F0FF]"
              />
            </label>

            <div>
              <label className="mb-1 block text-[10px] tracking-widest text-[#6B7A99]">
                TIER 2 LIGHT / BANTER PROVIDER
              </label>
              <select
                value={byok.lightProviderId}
                onChange={(e) =>
                  updateByok({ lightProviderId: e.target.value as ProviderProfileId })
                }
                className="w-full border border-[#1C2536] bg-[#080B12] px-2.5 py-2 text-xs text-[#00F0FF] outline-none focus:border-[#00F0FF]"
              >
                {PROFILE_ORDER.map((id) => (
                  <option key={id} value={id}>
                    {byok.profiles[id].label} ({byok.profiles[id].model || 'unset'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[10px] tracking-widest text-[#6B7A99]">
                TIER 3 TACTICAL / FIELD DIRECTOR PROVIDER
              </label>
              <select
                value={byok.tacticalProviderId}
                onChange={(e) =>
                  updateByok({ tacticalProviderId: e.target.value as ProviderProfileId })
                }
                className="w-full border border-[#1C2536] bg-[#080B12] px-2.5 py-2 text-xs text-[#FCEE0A] outline-none focus:border-[#FCEE0A]"
              >
                {PROFILE_ORDER.map((id) => (
                  <option key={id} value={id}>
                    {byok.profiles[id].label} ({byok.profiles[id].model || 'unset'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Provider Profile Cards */}
          <div className="space-y-4">
            {PROFILE_ORDER.map((id) => {
              const profile = byok.profiles[id];
              const isTesting = testingMap[id];
              return (
                <div
                  key={id}
                  className="border border-[#1C2536] bg-[#0F1522]/70 p-4 transition hover:border-[#00F0FF]/40"
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Cpu
                        className={`h-4 w-4 ${
                          profile.kind === 'local' ? 'text-[#00FF9D]' : 'text-[#00F0FF]'
                        }`}
                      />
                      <span className="text-xs font-bold tracking-wider text-[#E6EDF7]">
                        {profile.label}
                      </span>
                      <span className="border border-[#1C2536] bg-[#080B12] px-1.5 py-0.5 text-[10px] uppercase text-[#6B7A99]">
                        {profile.kind}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[#A8B6D0]">
                        <input
                          type="checkbox"
                          checked={profile.enabled}
                          onChange={(e) => updateProfile(id, { enabled: e.target.checked })}
                          className="accent-[#00FF9D]"
                        />
                        Enabled
                      </label>

                      <button
                        type="button"
                        disabled={isTesting}
                        onClick={() => void runProfileTest(id, true)}
                        className="flex items-center gap-1.5 border border-[#00F0FF]/50 bg-[#00F0FF]/10 px-2.5 py-1 text-[11px] font-semibold text-[#00F0FF] transition hover:bg-[#00F0FF]/20 disabled:opacity-50"
                      >
                        {isTesting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <PlugZap className="h-3.5 w-3.5" />
                        )}
                        {isTesting ? 'Syncing...' : 'Test & Fetch'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[10px] tracking-widest text-[#6B7A99]">
                        BASE URL (AUTO-RESOLVES /v1)
                      </label>
                      <input
                        type="text"
                        value={profile.baseUrl}
                        onChange={(e) => updateProfile(id, { baseUrl: e.target.value })}
                        placeholder="https://api.openai.com/v1"
                        className="w-full border border-[#1C2536] bg-[#080B12] px-2.5 py-1.5 text-xs text-[#E6EDF7] outline-none focus:border-[#00F0FF]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] tracking-widest text-[#6B7A99]">
                        API KEY {profile.kind === 'local' ? '(OPTIONAL FOR OLLAMA)' : ''}
                      </label>
                      <input
                        type="password"
                        value={profile.apiKey}
                        onChange={(e) => updateProfile(id, { apiKey: e.target.value })}
                        placeholder={profile.kind === 'local' ? 'ollama' : 'sk-...'}
                        className="w-full border border-[#1C2536] bg-[#080B12] px-2.5 py-1.5 text-xs text-[#E6EDF7] outline-none focus:border-[#00F0FF]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <div className="mb-1 flex items-center justify-between">
                        <label className="text-[10px] tracking-widest text-[#6B7A99]">
                          MODEL ID ({profile.discoveredModels.length} DISCOVERED)
                        </label>
                        {isTesting && (
                          <span className="text-[10px] text-[#00F0FF]">
                            Auto-fetching models...
                          </span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={profile.model}
                          onChange={(e) => updateProfile(id, { model: e.target.value })}
                          placeholder="e.g. gemma3:4b or gpt-4o-mini"
                          className="flex-1 border border-[#1C2536] bg-[#080B12] px-2.5 py-1.5 text-xs text-[#FCEE0A] outline-none focus:border-[#FCEE0A]"
                        />
                        {profile.discoveredModels.length > 0 && (
                          <select
                            value={
                              profile.discoveredModels.includes(profile.model)
                                ? profile.model
                                : ''
                            }
                            onChange={(e) => {
                              if (e.target.value) updateProfile(id, { model: e.target.value });
                            }}
                            className="max-w-[240px] border border-[#00F0FF]/40 bg-[#080B12] px-2 py-1.5 text-xs text-[#00F0FF] outline-none"
                          >
                            <option value="">
                              Select Model ({profile.discoveredModels.length})
                            </option>
                            {profile.discoveredModels.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>
                  </div>

                  {profile.lastTestStatus && profile.lastTestStatus !== 'idle' && (
                    <div
                      className={`mt-3 flex items-center gap-2 border px-2.5 py-1.5 text-[11px] ${
                        profile.lastTestStatus === 'ok'
                          ? 'border-[#00FF9D]/40 bg-[#00FF9D]/10 text-[#00FF9D]'
                          : 'border-[#FF003C]/40 bg-[#FF003C]/10 text-[#FF003C]'
                      }`}
                    >
                      {profile.lastTestStatus === 'ok' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="break-all">{profile.lastTestMessage}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#1C2536] bg-[#0F1522] px-5 py-3 text-[11px] text-[#6B7A99]">
          <span>Auto-fallback chain: Tier Provider → Backup Providers → Offline Heuristics</span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="border border-[#FCEE0A] bg-[#FCEE0A] px-4 py-1.5 text-xs font-bold tracking-wider text-[#080B12] transition hover:bg-[#FCEE0A]/90"
          >
            SAVE &amp; CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}
