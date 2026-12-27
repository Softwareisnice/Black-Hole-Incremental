import { useState } from 'react';
import { User } from 'firebase/auth';
import { Cloud, CloudCheck, Clock, LogIn, LogOut, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { assetUrl } from '../lib/assetUrl';
import { formatDuration, formatNumber, formatPercent } from '../lib/format';
import { PWAInstallButton } from './PWAInstallButton';
import {
  CloudSyncState,
  ExpeditionRewardReport,
  GameSettings,
  NumberFormatMode,
  OfflineReport,
  RelicRarity,
} from '../types/game';

const RARITY_LABEL: Record<RelicRarity, string> = {
  gewöhnlich: 'Common',
  selten: 'Rare',
  episch: 'Epic',
  legendär: 'Legendary',
};

/* ---------- Offline Progression Welcome Modal ---------- */
export function OfflineModal({
  report,
  numberFormat,
  onClaim,
}: {
  report: OfflineReport;
  numberFormat: NumberFormatMode;
  onClaim: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070a10]/80 backdrop-blur-sm">
      <div className="max-w-md w-full rounded-2xl bg-[#121a28] border border-[#56b4d3]/40 p-7 shadow-2xl">
        <div className="flex items-center gap-2 text-xs text-[#56b4d3] font-medium mb-2">
          <Clock className="w-4 h-4" />
          Offline Progression
        </div>
        <h2 className="font-display text-2xl font-semibold text-[#f4efe6] mb-2">
          Welcome Back
        </h2>
        <p className="text-sm text-[#98a4b8] mb-5 leading-relaxed">
          Your black hole kept growing while you were away for{' '}
          <strong className="text-[#f4efe6] font-mono-num">{formatDuration(report.elapsedSec)}</strong>
          {report.wasCapped && (
            <span> (capped at {formatDuration(report.cappedSec)})</span>
          )}{' '}
          at <strong className="text-[#59c0e6] font-mono-num">{formatPercent(report.efficiency)}</strong> efficiency.
        </p>

        <div className="space-y-3 rounded-xl bg-[#05070e]/80 border border-white/8 p-4 mb-6 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-[#98a4b8]">Mass absorbed</span>
            <span className="font-mono-num font-semibold text-[#f2be6b]">
              +{formatNumber(report.aetherEarned, numberFormat)}
            </span>
          </div>

          {report.cometsFound > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-[#9aa4b5]">Comets caught ({report.cometsFound}×)</span>
              <span className="font-mono-num font-semibold text-[#e8be6c]">
                +{formatNumber(report.cometAetherBonus, numberFormat)}
              </span>
            </div>
          )}

          {report.welcomeBoostSec > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-[#9aa4b5]">Welcome-back boost</span>
              <span className="font-mono-num text-[#56b4d3]">
                ×2 for {formatDuration(report.welcomeBoostSec)}
              </span>
            </div>
          )}

          {report.expeditionReady && (
            <div className="pt-2 border-t border-white/8 text-xs text-[#e8be6c]">
              Your expedition has returned and is ready to claim in the Expeditions tab!
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClaim}
          className="w-full py-3 rounded-lg bg-[#d4a24c] text-[#0b0f17] font-semibold text-sm hover:bg-[#e8be6c] transition-colors"
        >
          Claim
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
      <div className="max-w-md w-full rounded-2xl bg-[#121a28] border border-[#d4a24c]/45 p-7 shadow-2xl">
        <div className="text-xs text-[#e8be6c] font-medium mb-1">Expedition Complete</div>
        <h2 className="font-display text-2xl font-semibold text-[#f4efe6] mb-5">
          {report.expeditionName}
        </h2>

        <div className="space-y-3 rounded-xl bg-[#05070e]/80 border border-white/8 p-4 mb-6 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-[#98a4b8]">Mass recovered</span>
            <span className="font-mono-num font-semibold text-[#f4efe6]">
              +{formatNumber(report.aether, numberFormat)}
            </span>
          </div>

          {report.shards > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-[#98a4b8]">Singularity Cores</span>
              <span className="font-mono-num font-semibold text-[#f2be6b]">
                +{formatNumber(report.shards, numberFormat)}
              </span>
            </div>
          )}

          {report.relic && (
            <div className="pt-2.5 border-t border-white/10">
              <div className="text-xs text-[#59c0e6] mb-0.5">
                New Artifact ({RARITY_LABEL[report.relic.rarity]})
              </div>
              <div className="text-base font-semibold text-[#f4efe6]">{report.relic.name}</div>
              <div className="text-xs text-[#98a4b8] mt-0.5">{report.relic.description}</div>
            </div>
          )}

          {report.duplicateRelicShardBonus > 0 && (
            <div className="text-xs text-[#98a4b8]">
              All artifacts already discovered (+{report.duplicateRelicShardBonus} bonus Cores).
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-lg bg-[#d4a24c] text-[#0b0f17] font-semibold text-sm hover:bg-[#e8be6c] transition-colors"
        >
          Continue
        </button>
      </div>
    </div>
  );
}

/* ---------- Cloud Account & Settings Modal ---------- */
export function AccountSettingsModal({
  user,
  cloudState,
  lastCloudSaveAtMs,
  cloudError,
  settings,
  onClose,
  onSignIn,
  onSignOut,
  onSaveNow,
  onUpdateSettings,
  onHardReset,
}: {
  user: User | null;
  cloudState: CloudSyncState;
  lastCloudSaveAtMs: number | null;
  cloudError: string | null;
  settings: GameSettings;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveNow: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onHardReset: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);

  const cloudLabel: Record<CloudSyncState, string> = {
    guest: 'Saved locally only',
    connecting: 'Connecting...',
    loading: 'Loading save...',
    synced: 'Cloud synced',
    saving: 'Saving to cloud...',
    error: 'Cloud error',
    offline: 'Offline (saved locally)',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070a10]/80 backdrop-blur-sm">
      <div className="max-w-lg w-full rounded-2xl bg-[#121a28] border border-white/15 p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display text-2xl font-semibold text-[#f4efe6]">
            Cloud Save &amp; Settings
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

        {/* Cloud Save Section */}
        <section className="rounded-xl bg-[#0b0f17]/80 border border-white/10 p-5 mb-6">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#f4efe6] mb-1">
            {cloudState === 'synced' ? (
              <CloudCheck className="w-4 h-4 text-[#56b4d3]" />
            ) : (
              <Cloud className="w-4 h-4 text-[#d4a24c]" />
            )}
            <span>{cloudLabel[cloudState]}</span>
          </div>

          {user ? (
            <div className="space-y-3 mt-3">
              <div className="text-xs text-[#9aa4b5]">
                Signed in as{' '}
                <strong className="text-[#f4efe6]">{user.displayName || user.email}</strong>
                {lastCloudSaveAtMs && (
                  <span className="block mt-1 font-mono-num text-[#7e899c]">
                    Last saved: {new Date(lastCloudSaveAtMs).toLocaleTimeString('en-US')}
                  </span>
                )}
              </div>

              {cloudError && (
                <p className="text-xs text-[#d9845b] bg-[#d9845b]/10 rounded-lg p-2.5">
                  {cloudError}
                </p>
              )}

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onSaveNow}
                  disabled={cloudState === 'saving'}
                  className="px-4 py-2 rounded-lg bg-[#d4a24c] text-[#0b0f17] text-xs font-semibold hover:bg-[#e8be6c] transition-colors"
                >
                  {cloudState === 'saving' ? 'Saving...' : 'Save Now'}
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
            <div className="space-y-3 mt-2">
              <p className="text-xs text-[#9aa4b5] leading-relaxed">
                Sign in with Google to automatically back up your progress in the cloud and sync across devices.
              </p>
              {cloudError && (
                <p className="text-xs text-[#d9845b] bg-[#d9845b]/10 rounded-lg p-2.5">
                  {cloudError}
                </p>
              )}
              <button
                type="button"
                onClick={onSignIn}
                className="px-5 py-2.5 rounded-lg bg-[#d4a24c] text-[#0b0f17] text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#e8be6c] transition-colors"
              >
                <LogIn className="w-4 h-4" />
                Sign in with Google
              </button>
            </div>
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
                Are you sure you want to permanently delete all progress (including Cores, Skill Tree, and cloud save)?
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
