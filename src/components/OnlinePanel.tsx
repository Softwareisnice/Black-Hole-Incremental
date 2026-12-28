import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Flame,
  LogOut,
  MousePointerClick,
  RotateCcw,
  Trophy,
  Upload,
  Users,
} from 'lucide-react';
import { formatNumber } from '../lib/format';
import {
  exportSaveCode,
  listLocalAccountNames,
  loadLocalSave,
  LocalUser,
} from '../lib/localAccounts';
import { GameState, NumberFormatMode } from '../types/game';
import { AuthForm } from './AuthForm';

interface OnlinePanelProps {
  user: LocalUser | null;
  state: GameState;
  numberFormat: NumberFormatMode;
  authError: string | null;
  onRegister: (username: string, password: string) => Promise<void>;
  onLogin: (username: string, password: string) => Promise<void>;
  onSignOut: () => void;
  onImportSave: (rawCode: string) => { ok: boolean; error?: string };
  onToast: (title: string, subtitle?: string, tone?: 'gold' | 'teal' | 'warn') => void;
}

type RankMetric = 'lifetimeAether' | 'prestigeCount' | 'totalClicks';

interface RankRow {
  id: string;
  username: string;
  lifetimeAether: number;
  prestigeCount: number;
  totalClicks: number;
  isCurrent: boolean;
}

const METRIC_META: {
  id: RankMetric;
  label: string;
  icon: typeof Trophy;
}[] = [
  { id: 'lifetimeAether', label: 'Consumed Mass', icon: Flame },
  { id: 'prestigeCount', label: 'Rebirths', icon: RotateCcw },
  { id: 'totalClicks', label: 'Clicks', icon: MousePointerClick },
];

export function OnlinePanel({
  user,
  state,
  numberFormat,
  authError,
  onRegister,
  onLogin,
  onSignOut,
  onImportSave,
  onToast,
}: OnlinePanelProps) {
  const [subTab, setSubTab] = useState<'rankings' | 'transfer'>('rankings');
  const [metric, setMetric] = useState<RankMetric>('lifetimeAether');
  const [copiedCode, setCopiedCode] = useState(false);
  const [importInput, setImportInput] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const rankings = useMemo<RankRow[]>(() => {
    const names = listLocalAccountNames();
    const rows: RankRow[] = [];

    for (const name of names) {
      const id = name.toLowerCase();
      const isCurrent = user?.id === id;
      const save = isCurrent ? state : loadLocalSave(id);
      if (!save) continue;
      rows.push({
        id,
        username: name,
        lifetimeAether: save.lifetimeAether,
        prestigeCount: save.prestigeCount,
        totalClicks: save.totalClicks,
        isCurrent,
      });
    }

    if (!user) {
      rows.push({
        id: '__guest__',
        username: 'Guest (Current Session)',
        lifetimeAether: state.lifetimeAether,
        prestigeCount: state.prestigeCount,
        totalClicks: state.totalClicks,
        isCurrent: true,
      });
    }

    return rows.sort((a, b) => b[metric] - a[metric]);
  }, [user, state, metric]);

  const handleCopyExport = async () => {
    const code = exportSaveCode(state);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      onToast('Save Code Copied', 'Keep this code to back up or move your progress.', 'teal');
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setImportInput(code);
      onToast('Save Code Ready', 'Copy the code shown in the box below.', 'teal');
    }
  };

  const handleImportSubmit = () => {
    setImportError(null);
    const res = onImportSave(importInput);
    if (!res.ok) {
      setImportError(res.error || 'Could not import save code.');
      return;
    }
    setImportInput('');
  };

  const activeMetric = METRIC_META.find((m) => m.id === metric)!;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#f4efe6]">
            Profiles &amp; Rankings
          </h2>
          <p className="text-sm text-[#98a4b8] mt-1">
            Create password-protected profiles on this device, compare stats, and transfer saves with a code.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#0b101b] border border-white/10">
          <button
            type="button"
            onClick={() => setSubTab('rankings')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              subTab === 'rankings'
                ? 'bg-[#e09f45] text-[#05070e]'
                : 'text-[#9aa4b5] hover:text-[#f4efe6]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            Rankings
          </button>
          <button
            type="button"
            onClick={() => setSubTab('transfer')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              subTab === 'transfer'
                ? 'bg-[#59c0e6] text-[#05070e]'
                : 'text-[#9aa4b5] hover:text-[#f4efe6]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Account &amp; Transfer
          </button>
        </div>
      </div>

      {subTab === 'rankings' && (
        <section className="rounded-2xl bg-[#101724]/85 border border-white/10 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {METRIC_META.map((m) => {
                const Icon = m.icon;
                const active = metric === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMetric(m.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                      active
                        ? 'bg-[#e09f45]/20 border-[#e09f45]/55 text-[#f2be6b]'
                        : 'bg-[#0b101b] border-white/10 text-[#9aa4b5] hover:text-[#f4efe6]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>
            <span className="text-xs text-[#7e899c] font-mono-num">
              {rankings.length} {rankings.length === 1 ? 'profile' : 'profiles'} on this device
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-[#7e899c]">
                  <th className="py-2.5 px-3 w-16">Rank</th>
                  <th className="py-2.5 px-3">Player</th>
                  <th className="py-2.5 px-3 text-right">Consumed Mass</th>
                  <th className="py-2.5 px-3 text-right hidden sm:table-cell">Rebirths</th>
                  <th className="py-2.5 px-3 text-right hidden sm:table-cell">Clicks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6 text-sm">
                {rankings.map((entry, idx) => {
                  const rankColor =
                    idx === 0
                      ? 'text-[#f2be6b] font-bold'
                      : idx === 1
                        ? 'text-[#d4dce8] font-bold'
                        : idx === 2
                          ? 'text-[#d99166] font-bold'
                          : 'text-[#8c98ad]';
                  return (
                    <tr
                      key={entry.id}
                      className={entry.isCurrent ? 'bg-[#e09f45]/10' : 'hover:bg-white/[0.025]'}
                    >
                      <td className={`py-3 px-3 font-mono-num ${rankColor}`}>
                        #{idx + 1}
                      </td>
                      <td className="py-3 px-3 text-[#f4efe6] font-medium">
                        {entry.username}
                        {entry.isCurrent && (
                          <span className="ml-2 text-[11px] text-[#f2be6b] font-normal">(You)</span>
                        )}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono-num ${
                          metric === 'lifetimeAether' ? 'text-[#f2be6b] font-semibold' : 'text-[#cbd5e1]'
                        }`}
                      >
                        {formatNumber(entry.lifetimeAether, numberFormat)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono-num hidden sm:table-cell ${
                          metric === 'prestigeCount' ? 'text-[#59c0e6] font-semibold' : 'text-[#98a4b8]'
                        }`}
                      >
                        {formatNumber(entry.prestigeCount, numberFormat)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono-num hidden sm:table-cell ${
                          metric === 'totalClicks' ? 'text-[#f2be6b] font-semibold' : 'text-[#98a4b8]'
                        }`}
                      >
                        {formatNumber(entry.totalClicks, numberFormat)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-[#7e899c] pt-2 border-t border-white/8">
            Sorted by <strong className="text-[#cbd5e1]">{activeMetric.label}</strong>. Global cross-device rankings and live 1v1 matches need an external online database connected later.
          </p>
        </section>
      )}

      {subTab === 'transfer' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Local Profile Card */}
          <section className="rounded-2xl bg-[#101724]/85 border border-white/10 p-6 space-y-4">
            <h3 className="font-display text-xl font-semibold text-[#f4efe6]">
              Local Profile
            </h3>
            {user ? (
              <div className="space-y-4">
                <p className="text-sm text-[#cbd5e1]">
                  Signed in as <strong className="text-[#f2be6b]">{user.username}</strong>
                </p>
                <p className="text-xs text-[#98a4b8] leading-relaxed">
                  Your progress is saved automatically under this profile on this browser. Password hashes are stored locally using PBKDF2-SHA256.
                </p>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-4 py-2 rounded-lg bg-white/5 border border-white/12 text-xs text-[#f4efe6] inline-flex items-center gap-1.5 hover:bg-white/10 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Switch / Sign Out
                </button>
              </div>
            ) : (
              <>
                <p className="text-xs text-[#98a4b8] leading-relaxed">
                  Create a local username &amp; password profile (no Google account or email needed) to keep separate saves on this device.
                </p>
                <AuthForm
                  onRegister={onRegister}
                  onLogin={onLogin}
                  error={authError}
                  compact
                />
              </>
            )}
          </section>

          {/* Save Code Export / Import */}
          <section className="rounded-2xl bg-[#101724]/85 border border-white/10 p-6 space-y-4">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#f4efe6]">
                Backup &amp; Transfer Save Code
              </h3>
              <p className="text-xs text-[#98a4b8] mt-1 leading-relaxed">
                Copy your save code to back up your black hole or move it between phone and PC.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleCopyExport()}
              className="w-full py-2.5 rounded-lg bg-[#192437] border border-[#e09f45]/40 text-xs font-semibold text-[#f2be6b] hover:bg-[#e09f45] hover:text-[#05070e] inline-flex items-center justify-center gap-2 transition-colors"
            >
              {copiedCode ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
              {copiedCode ? 'Save Code Copied!' : 'Copy Save Code (Export)'}
            </button>

            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <label className="block text-xs text-[#98a4b8]">Paste Save Code (Import)</label>
              <textarea
                value={importInput}
                onChange={(e) => {
                  setImportInput(e.target.value);
                  setImportError(null);
                }}
                placeholder="BHI1-..."
                rows={3}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#05070e] border border-white/15 focus:border-[#59c0e6] focus:outline-none text-xs font-mono-num text-[#f4efe6] placeholder:text-[#4e5b73] resize-none"
              />
              {importError && (
                <p className="text-xs text-[#f09b71] bg-[#d9845b]/12 border border-[#d9845b]/30 rounded-lg p-2.5">
                  {importError}
                </p>
              )}
              <button
                type="button"
                onClick={handleImportSubmit}
                disabled={!importInput.trim()}
                className="w-full py-2.5 rounded-lg bg-[#59c0e6] text-[#05070e] text-xs font-semibold hover:bg-[#7dd2f0] disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-colors"
              >
                {importInput.startsWith('BHI1-') ? <Upload className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                Load Save Code
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
