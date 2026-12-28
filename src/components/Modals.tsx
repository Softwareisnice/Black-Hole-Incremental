import { useState } from 'react';
import { Check, Clock, Download, LogOut, Save, Trash2, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { assetUrl } from '../lib/assetUrl';
import { formatDuration, formatNumber, formatPercent } from '../lib/format';
import { exportSaveCode, LocalUser } from '../lib/localAccounts';
import {
  ExpeditionRewardReport,
  GameSettings,
  GameState,
  NumberFormatMode,
  OfflineReport,
  RelicRarity,
} from '../types/game';
import { AuthForm } from './AuthForm';
import { PWAInstallButton } from './PWAInstallButton';

const RARITY_LABEL: Record<RelicRarity, string> = {
  gewöhnlich: 'Common',
  selten: 'Rare',
  episch: 'Epic',
  legendär: 'Legendary',
};

/* ---------- Offline Progression Modal ---------- */
export function OfflineModal({
  report,
  numberFormat,
  onClaim,
}: {
  report: OfflineReport;
  numberFormat: NumberFormatMode;
  onClaim: () => void;
}) {
  const totalEarned = report.aetherEarned + report.cometAetherBonus;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070a10]/80 backdrop-blur-sm">
      <div className="max-w-md w-full rounded-2xl bg-[#121a28] border border-[#d4a24c]/40 p-7 shadow-2xl">
        <div className="flex items-center gap-2 text-xs text-[#e8be6c] mb-2">
          <Clock className="w-4 h-4" />
          <span>While you were away</span>
        </div>

        <h2 className="font-display text-2xl font-semibold text-[#f4efe6] mb-1">
          Welcome Back
        </h2>
        <p className="text-sm text-[#9aa4b5] mb-6">
          Your black hole stayed active for{' '}
          <strong className="text-[#f4efe6] font-mono-num">
            {formatDuration(report.cappedSec)}
          </strong>
          {report.wasCapped && (
            <span className="text-[#7e899c]"> (capped at max offline duration)</span>
          )}
          .
        </p>

        <div className="rounded-xl bg-[#0b0f17] border border-white/10 p-5 text-center mb-5">
          <div className="text-xs text-[#9aa4b5] mb-1">Mass Absorbed</div>
          <div className="font-mono-num text-3xl font-bold text-[#e8be6c]">
            +{formatNumber(totalEarned, numberFormat)}
          </div>
          <div className="text-xs text-[#7e899c] mt-2 font-mono-num">
            Efficiency: {formatPercent(report.efficiency)}
            {report.cometsFound > 0 && ` · ${report.cometsFound} Comets`}
          </div>
        </div>

        {report.welcomeBoostSec > 0 && (
          <p className="text-xs text-[#56b4d3] text-center mb-5">
            Bonus: 2x Welcome Boost active for {Math.round(report.welcomeBoostSec)}s.
          </p>
        )}

        <button
          type="button"
          onClick={onClaim}
          className="w-full py-3 rounded-lg bg-[#d4a24c] text-[#0b0f17] text-sm font-semibold hover:bg-[#e8be6c] transition-colors"
        >
          Collect Mass
        </button>
      </div>
    </div>
  );
}

/* ---------- Expedition Reward Modal ---------- */
export function ExpeditionRewardModal({
  report,
  numberFormat,
  onClose,
}: {
  report: ExpeditionRewardReport;
  numberFormat: NumberFormatMode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070a10]/80 backdrop-blur-sm">
      <div className="max-w-md w-full rounded-2xl bg-[#121a28] border border-[#56b4d3]/40 p-7 shadow-2xl">
        <div className="text-xs text-[#56b4d3] mb-1">Expedition Complete</div>
        <h2 className="font-display text-2xl font-semibold text-[#f4efe6] mb-5">
          {report.expeditionName}
        </h2>

        <div className="space-y-3 mb-6">
          <div className="flex items-center justify-between py-2 border-b border-white/10 text-sm">
            <span className="text-[#9aa4b5]">Mass Earned</span>
            <span className="font-mono-num font-semibold text-[#e8be6c]">
              +{formatNumber(report.aether, numberFormat)}
            </span>
          </div>
          {report.shards > 0 && (
            <div className="flex items-center justify-between py-2 border-b border-white/10 text-sm">
              <span className="text-[#9aa4b5]">Singularity Cores</span>
              <span className="font-mono-num font-semibold text-[#56b4d3]">
                +{formatNumber(report.shards, numberFormat)}
              </span>
            </div>
          )}
          {report.relic && (
            <div className="rounded-lg bg-[#0b0f17] border border-[#d4a24c]/35 p-4 mt-3">
              <div className="text-xs text-[#e8be6c] mb-1">
                {report.duplicateRelicShardBonus > 0 ? 'Duplicate Artifact' : 'New Artifact Discovered'} ·{' '}
                {RARITY_LABEL[report.relic.rarity]}
              </div>
              <div className="text-sm font-semibold text-[#f4efe6]">
                {report.relic.name}
              </div>
              <div className="text-xs text-[#9aa4b5] mt-1">
                {report.duplicateRelicShardBonus > 0
                  ? `Converted into +${formatNumber(report.duplicateRelicShardBonus, numberFormat)} Singularity Cores.`
                  : report.relic.description}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-lg bg-[#56b4d3] text-[#0b0f17] text-sm font-semibold hover:bg-[#77c9e4] transition-colors"
        >
          Continue
        </button>
      </div>
    </div>
  );
}

/* ---------- Local Account & Settings Modal ---------- */
export function AccountSettingsModal({
  user,
  state,
  lastSaveAtMs,
  authError,
  settings,
  onClose,
  onRegister,
  onLogin,
  onSignOut,
  onSaveNow,
  onImportSave,
  onUpdateSettings,
  onHardReset,
}: {
  user: LocalUser | null;
  state: GameState;
  lastSaveAtMs: number | null;
  authError: string | null;
  settings: GameSettings;
  onClose: () => void;
  onRegister: (username: string, password: string) => Promise<void>;
  onLogin: (username: string, password: string) => Promise<void>;
  onSignOut: () => void;
  onSaveNow: () => void;
  onImportSave: (rawCode: string) => { ok: boolean; error?: string };
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onHardReset: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [importInput, setImportInput] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const handleCopyCode = async () => {
    const code = exportSaveCode(state);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setImportInput(code);
    }
  };

  const handleImport = () => {
    setImportError(null);
    const res = onImportSave(importInput);
    if (!res.ok) {
      setImportError(res.error || 'Could not load save code.');
      return;
    }
    setImportInput('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070a10]/80 backdrop-blur-sm">
      <div className="max-w-lg w-full rounded-2xl bg-[#121a28] border border-white/15 p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display text-2xl font-semibold text-[#f4efe6]">
            Profile &amp; Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg bg-white/5 text-[#9aa4b5] hover:text-[#f4efe6] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Local Account Section */}
        <section className="rounded-xl bg-[#0b0f17]/80 border border-white/10 p-5 mb-6">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#f4efe6] mb-1">
            <Save className="w-4 h-4 text-[#d4a24c]" />
            <span>{user ? 'Saved locally under profile' : 'Saved locally in browser'}</span>
          </div>

          {user ? (
            <div className="space-y-3 mt-3">
              <div className="text-xs text-[#9aa4b5]">
                Signed in as{' '}
                <strong className="text-[#f4efe6]">{user.username}</strong>
                {lastSaveAtMs && (
                  <span className="block mt-1 font-mono-num text-[#7e899c]">
                    Last saved: {new Date(lastSaveAtMs).toLocaleTimeString('en-US')}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onSaveNow}
                  className="px-4 py-2 rounded-lg bg-[#d4a24c] text-[#0b0f17] text-xs font-semibold hover:bg-[#e8be6c] transition-colors"
                >
                  Save Now
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-4 py-2 rounded-lg bg-white/5 border border-white/12 text-xs text-[#f4efe6] inline-flex items-center gap-1.5 hover:bg-white/10 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 mt-3">
              <p className="text-xs text-[#9aa4b5] leading-relaxed">
                Create a local username &amp; password profile (no Google account or email needed) to keep separate saves on this device.
              </p>
              <AuthForm
                onRegister={onRegister}
                onLogin={onLogin}
                error={authError}
                compact
              />
            </div>
          )}
        </section>

        {/* Save Code Backup / Transfer */}
        <section className="rounded-xl bg-[#0b0f17]/80 border border-white/10 p-5 mb-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#f4efe6]">Save Code Backup</span>
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="px-3 py-1.5 rounded-lg bg-[#192437] border border-[#e09f45]/40 text-xs font-medium text-[#f2be6b] inline-flex items-center gap-1.5 hover:bg-[#e09f45] hover:text-[#05070e] transition-colors"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied!' : 'Export'}
            </button>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={importInput}
              onChange={(e) => {
                setImportInput(e.target.value);
                setImportError(null);
              }}
              placeholder="Paste BHI1-... code to import"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#05070e] border border-white/12 text-xs font-mono-num text-[#f4efe6] placeholder:text-[#4e5b73] focus:outline-none focus:border-[#59c0e6]"
            />
            <button
              type="button"
              onClick={handleImport}
              disabled={!importInput.trim()}
              className="px-3.5 py-2 rounded-lg bg-[#59c0e6] text-[#05070e] text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Import
            </button>
          </div>
          {importError && (
            <p className="text-xs text-[#f09b71]">{importError}</p>
          )}
        </section>

        {/* Preferences */}
        <section className="space-y-3.5 mb-6">
          <div className="flex items-center justify-between py-2 border-b border-white/8">
            <span className="text-sm text-[#f4efe6]">Audio &amp; Effects</span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors ${
                settings.soundEnabled
                  ? 'bg-[#d4a24c]/20 border-[#d4a24c]/50 text-[#e8be6c]'
                  : 'bg-white/5 border-white/12 text-[#9aa4b5]'
              }`}
            >
              {settings.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {settings.soundEnabled ? 'On' : 'Muted'}
            </button>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-white/8">
            <span className="text-sm text-[#f4efe6]">Floating Numbers</span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ particlesEnabled: !settings.particlesEnabled })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                settings.particlesEnabled
                  ? 'bg-[#d4a24c]/20 border-[#d4a24c]/50 text-[#e8be6c]'
                  : 'bg-white/5 border-white/12 text-[#9aa4b5]'
              }`}
            >
              {settings.particlesEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-white/8">
            <span className="text-sm text-[#f4efe6]">Number Format</span>
            <div className="inline-flex p-1 rounded-lg bg-[#0b0f17] border border-white/10">
              <button
                type="button"
                onClick={() => onUpdateSettings({ numberFormat: 'de' })}
                className={`px-3 py-1 text-xs rounded-md transition-colors ${
                  settings.numberFormat === 'de' ? 'bg-[#d4a24c] text-[#0b0f17] font-semibold' : 'text-[#9aa4b5]'
                }`}
              >
                Short (1.2M)
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ numberFormat: 'sci' })}
                className={`px-3 py-1 text-xs rounded-md transition-colors ${
                  settings.numberFormat === 'sci' ? 'bg-[#d4a24c] text-[#0b0f17] font-semibold' : 'text-[#9aa4b5]'
                }`}
              >
                1.23e6
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 py-2 border-b border-white/8">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={assetUrl('apple-touch-icon.png')}
                alt=""
                aria-hidden="true"
                className="w-8 h-8 rounded-lg border border-white/10 shrink-0"
              />
              <span className="text-sm text-[#f4efe6] truncate">Home Screen App</span>
            </div>
            <PWAInstallButton />
          </div>
        </section>

        {/* Hard Reset */}
        <section className="pt-4 border-t border-white/10">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-xs text-[#d9845b] hover:underline inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Reset All Progress
            </button>
          ) : (
            <div className="rounded-lg bg-[#d9845b]/12 border border-[#d9845b]/40 p-3.5">
              <p className="text-xs text-[#f4efe6] mb-3">
                Are you sure you want to permanently delete all progress for this profile (including Cores, Skill Tree, and saved data)?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onHardReset();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="px-3.5 py-1.5 rounded-md bg-[#d9845b] text-[#0b0f17] text-xs font-semibold"
                >
                  Yes, delete everything
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3.5 py-1.5 rounded-md bg-white/10 text-xs text-[#f4efe6]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
