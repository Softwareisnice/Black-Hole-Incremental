import React, { useState } from 'react';
import {
  Award,
  FastForward,
  KeyRound,
  Lock,
  RotateCcw,
  Shield,
  Sparkles,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import { formatNumber } from '../lib/format';
import {
  clearLocalAdminPassphrase,
  getAdminLockSource,
  setLocalAdminPassphrase,
  verifyAdminPassphrase,
} from '../lib/adminAuth';
import { GameState, NumberFormatMode } from '../types/game';

interface AdminPanelProps {
  state: GameState;
  unlocked: boolean;
  numberFormat: NumberFormatMode;
  onUnlock: () => void;
  onLock: () => void;
  onClose: () => void;
  onAddMass: (amount: number) => void;
  onAddShards: (amount: number) => void;
  onAddEssence: (amount: number) => void;
  onResetCooldowns: () => void;
  onSpawnComet: () => void;
  onInstantExpedition: () => void;
  onAddAllBuildings: (count: number) => void;
  onUnlockAllUpgrades: () => void;
  onUnlockAllRelics: () => void;
  onUnlockAllAchievements: () => void;
  onUnlockAllChallenges: () => void;
  onMaxAllSkills: () => void;
  onPreviewCutscene: (type: 'collapse' | 'ascension') => void;
}

export function AdminPanel({
  state,
  unlocked,
  numberFormat,
  onUnlock,
  onLock,
  onClose,
  onAddMass,
  onAddShards,
  onAddEssence,
  onResetCooldowns,
  onSpawnComet,
  onInstantExpedition,
  onAddAllBuildings,
  onUnlockAllUpgrades,
  onUnlockAllRelics,
  onUnlockAllAchievements,
  onUnlockAllChallenges,
  onMaxAllSkills,
  onPreviewCutscene,
}: AdminPanelProps) {
  const lockSource = getAdminLockSource();
  const isSetupMode = lockSource === 'none';

  const [passInput, setPassInput] = useState('');
  const [confirmInput, setConfirmInput] = useState('');
  const [newPass, setNewPass] = useState('');
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [customMass, setCustomMass] = useState('1e12');
  const [customShards, setCustomShards] = useState('100');
  const [customEssence, setCustomEssence] = useState('10');

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg(null);
    setBusy(true);
    try {
      if (isSetupMode) {
        if (passInput.trim() !== confirmInput.trim()) {
          setAuthMsg('Passphrases do not match.');
          return;
        }
        const res = await setLocalAdminPassphrase(passInput);
        if (!res.ok) {
          setAuthMsg(res.error || 'Could not save passphrase.');
          return;
        }
        setPassInput('');
        setConfirmInput('');
        onUnlock();
      } else {
        const ok = await verifyAdminPassphrase(passInput);
        if (!ok) {
          setAuthMsg('Invalid admin passphrase.');
          return;
        }
        setPassInput('');
        onUnlock();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg(null);
    setBusy(true);
    try {
      const res = await setLocalAdminPassphrase(newPass);
      if (!res.ok) {
        setAuthMsg(res.error || 'Invalid passphrase.');
        return;
      }
      setNewPass('');
      setAuthMsg('Local admin passphrase updated.');
    } finally {
      setBusy(false);
    }
  };

  const handleCustomMass = () => {
    const val = Number(customMass);
    if (Number.isFinite(val) && val > 0) onAddMass(val);
  };

  const handleCustomShards = () => {
    const val = Math.floor(Number(customShards));
    if (Number.isFinite(val) && val > 0) onAddShards(val);
  };

  const handleCustomEssence = () => {
    const val = Math.floor(Number(customEssence));
    if (Number.isFinite(val) && val > 0) onAddEssence(val);
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Owner Admin Panel"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0b101b] border border-[#c49bff]/35 shadow-2xl p-6 sm:p-7">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#c49bff] mb-1">
              <Shield className="w-3.5 h-3.5" />
              {unlocked ? 'Owner Mode Active' : 'Restricted Access'}
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#f4efe6]">
              Admin Panel
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Admin Panel"
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#98a4b8] hover:text-[#f4efe6] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!unlocked ? (
          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            <p className="text-sm text-[#98a4b8] leading-relaxed">
              {isSetupMode
                ? 'No admin passphrase is set yet. Create a local passphrase (stored only as a salted PBKDF2-SHA256 hash in this browser).'
                : lockSource === 'build'
                  ? 'Enter the owner passphrase verified against this build’s hashed lock.'
                  : 'Enter your local admin passphrase to unlock owner tools.'}
            </p>

            <div>
              <label className="block text-xs text-[#98a4b8] mb-1.5">
                {isSetupMode ? 'New Master Passphrase' : 'Admin Passphrase'}
              </label>
              <input
                type="password"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                placeholder="Enter passphrase"
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#05070e] border border-white/15 focus:border-[#c49bff] focus:outline-none text-sm text-[#f4efe6]"
              />
            </div>

            {isSetupMode && (
              <div>
                <label className="block text-xs text-[#98a4b8] mb-1.5">Confirm Passphrase</label>
                <input
                  type="password"
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  placeholder="Repeat passphrase"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#05070e] border border-white/15 focus:border-[#c49bff] focus:outline-none text-sm text-[#f4efe6]"
                />
              </div>
            )}

            {authMsg && <p className="text-xs text-[#d97a54]">{authMsg}</p>}

            <div className="flex items-center justify-between gap-3 pt-2">
              <span className="text-[11px] text-[#7e899c]">
                Shortcut: Ctrl+Shift+A · or tap title 7×
              </span>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 rounded-lg bg-[#c49bff] text-[#05070e] text-sm font-semibold inline-flex items-center gap-2 hover:brightness-110 disabled:opacity-60 transition-all"
              >
                <Unlock className="w-4 h-4" />
                {busy ? 'Checking...' : isSetupMode ? 'Set & Unlock' : 'Unlock'}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-5 space-y-6">
            {/* Current Readout */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono-num text-[#98a4b8] pb-3 border-b border-white/8">
              <span>
                Mass: <strong className="text-[#f4efe6]">{formatNumber(state.aether, numberFormat)}</strong>
              </span>
              <span>·</span>
              <span>
                Cores: <strong className="text-[#f2be6b]">{formatNumber(state.shards, numberFormat)}</strong>
              </span>
              <span>·</span>
              <span>
                Essence: <strong className="text-[#59c0e6]">{formatNumber(state.essence, numberFormat)}</strong>
              </span>
              <span>·</span>
              <span>
                Collapses: <strong className="text-[#f4efe6]">{state.prestigeCount}</strong>
              </span>
            </div>

            {/* Grant Currencies */}
            <section className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#c49bff]">
                Currencies
              </h3>

              <div className="flex flex-wrap gap-2">
                {[1e3, 1e6, 1e9, 1e12, 1e15, 1e18, 1e24].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => onAddMass(amt)}
                    className="px-3 py-1.5 rounded-md bg-white/5 hover:bg-[#e09f45]/20 border border-white/10 text-xs font-mono-num text-[#f4efe6] transition-colors"
                  >
                    +{formatNumber(amt, numberFormat)} Mass
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={customMass}
                    onChange={(e) => setCustomMass(e.target.value)}
                    aria-label="Custom Mass amount"
                    className="w-full px-2.5 py-1.5 rounded-md bg-[#05070e] border border-white/15 text-xs font-mono-num text-[#f4efe6]"
                  />
                  <button
                    type="button"
                    onClick={handleCustomMass}
                    className="px-3 py-1.5 rounded-md bg-[#e09f45] text-[#05070e] text-xs font-semibold shrink-0"
                  >
                    Mass
                  </button>
                </div>

                <div className="flex gap-1.5">
                  <input
                    type="number"
                    value={customShards}
                    onChange={(e) => setCustomShards(e.target.value)}
                    aria-label="Custom Singularity Cores amount"
                    className="w-full px-2.5 py-1.5 rounded-md bg-[#05070e] border border-white/15 text-xs font-mono-num text-[#f4efe6]"
                  />
                  <button
                    type="button"
                    onClick={handleCustomShards}
                    className="px-3 py-1.5 rounded-md bg-[#f2be6b] text-[#05070e] text-xs font-semibold shrink-0"
                  >
                    Cores
                  </button>
                </div>

                <div className="flex gap-1.5">
                  <input
                    type="number"
                    value={customEssence}
                    onChange={(e) => setCustomEssence(e.target.value)}
                    aria-label="Custom Quasar Essence amount"
                    className="w-full px-2.5 py-1.5 rounded-md bg-[#05070e] border border-white/15 text-xs font-mono-num text-[#f4efe6]"
                  />
                  <button
                    type="button"
                    onClick={handleCustomEssence}
                    className="px-3 py-1.5 rounded-md bg-[#59c0e6] text-[#05070e] text-xs font-semibold shrink-0"
                  >
                    Essence
                  </button>
                </div>
              </div>
            </section>

            {/* Quick Actions */}
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#c49bff]">
                Instant Triggers &amp; Unlocks
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={onResetCooldowns}
                  className="px-3 py-2 rounded-lg bg-[#141f32] border border-white/12 hover:border-[#59c0e6]/50 text-xs text-[#f4efe6] inline-flex items-center justify-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5 text-[#59c0e6]" /> Reset Cooldowns
                </button>
                <button
                  type="button"
                  onClick={onSpawnComet}
                  className="px-3 py-2 rounded-lg bg-[#141f32] border border-white/12 hover:border-[#f2be6b]/50 text-xs text-[#f4efe6] inline-flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#f2be6b]" /> Spawn Comet
                </button>
                <button
                  type="button"
                  onClick={onInstantExpedition}
                  className="px-3 py-2 rounded-lg bg-[#141f32] border border-white/12 hover:border-[#59c0e6]/50 text-xs text-[#f4efe6] inline-flex items-center justify-center gap-1.5"
                >
                  <FastForward className="w-3.5 h-3.5 text-[#59c0e6]" /> Finish Expedition
                </button>
                <button
                  type="button"
                  onClick={() => onAddAllBuildings(10)}
                  className="px-3 py-2 rounded-lg bg-[#141f32] border border-white/12 hover:border-[#e09f45]/50 text-xs text-[#f4efe6]"
                >
                  +10 All Sources
                </button>
                <button
                  type="button"
                  onClick={onUnlockAllUpgrades}
                  className="px-3 py-2 rounded-lg bg-[#141f32] border border-white/12 hover:border-[#e09f45]/50 text-xs text-[#f4efe6]"
                >
                  All Upgrades
                </button>
                <button
                  type="button"
                  onClick={onMaxAllSkills}
                  className="px-3 py-2 rounded-lg bg-[#141f32] border border-white/12 hover:border-[#c49bff]/60 text-xs text-[#f4efe6]"
                >
                  Max Skill Tree
                </button>
                <button
                  type="button"
                  onClick={onUnlockAllRelics}
                  className="px-3 py-2 rounded-lg bg-[#141f32] border border-white/12 hover:border-[#f2be6b]/50 text-xs text-[#f4efe6]"
                >
                  All Artifacts
                </button>
                <button
                  type="button"
                  onClick={onUnlockAllAchievements}
                  className="px-3 py-2 rounded-lg bg-[#141f32] border border-white/12 hover:border-[#f2be6b]/50 text-xs text-[#f4efe6] inline-flex items-center justify-center gap-1.5"
                >
                  <Award className="w-3.5 h-3.5 text-[#f2be6b]" /> All Achievements
                </button>
                <button
                  type="button"
                  onClick={onUnlockAllChallenges}
                  className="px-3 py-2 rounded-lg bg-[#141f32] border border-white/12 hover:border-[#d97a54]/50 text-xs text-[#f4efe6]"
                >
                  All Challenges
                </button>
              </div>
            </section>

            {/* Cutscene Previews */}
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#c49bff]">
                Cutscene Previews
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onPreviewCutscene('collapse')}
                  className="px-4 py-2 rounded-lg bg-[#e09f45]/15 border border-[#e09f45]/45 text-xs font-medium text-[#f2be6b] inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Collapse Cutscene
                </button>
                <button
                  type="button"
                  onClick={() => onPreviewCutscene('ascension')}
                  className="px-4 py-2 rounded-lg bg-[#59c0e6]/15 border border-[#59c0e6]/45 text-xs font-medium text-[#86e2ff] inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Quasar Birth Cutscene
                </button>
              </div>
            </section>

            {/* Security Controls */}
            <section className="pt-4 border-t border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#98a4b8] inline-flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#c49bff]" />
                  Lock source:{' '}
                  <strong className="text-[#f4efe6]">
                    {lockSource === 'build' ? 'Build-time hash' : 'Local browser hash'}
                  </strong>
                </span>

                <button
                  type="button"
                  onClick={onLock}
                  className="px-3 py-1.5 rounded-md bg-white/8 hover:bg-white/15 text-xs font-medium text-[#f4efe6] inline-flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" /> Lock Panel
                </button>
              </div>

              {lockSource !== 'build' && (
                <form onSubmit={handleChangePassphrase} className="flex flex-wrap gap-2">
                  <input
                    type="password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="New local passphrase"
                    className="flex-1 min-w-[180px] px-3 py-1.5 rounded-md bg-[#05070e] border border-white/15 text-xs text-[#f4efe6]"
                  />
                  <button
                    type="submit"
                    disabled={busy || newPass.trim().length < 4}
                    className="px-3 py-1.5 rounded-md bg-[#c49bff]/20 border border-[#c49bff]/45 text-xs text-[#f4efe6] disabled:opacity-50"
                  >
                    Update Hash
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearLocalAdminPassphrase();
                      onLock();
                    }}
                    className="px-3 py-1.5 rounded-md bg-[#d97a54]/15 border border-[#d97a54]/40 text-xs text-[#f1b194]"
                  >
                    Reset Lock
                  </button>
                </form>
              )}

              {authMsg && <p className="text-xs text-[#59c0e6]">{authMsg}</p>}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
