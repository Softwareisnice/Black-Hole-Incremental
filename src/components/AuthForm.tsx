import { FormEvent, useState } from 'react';
import { Eye, EyeOff, Loader2, LogIn, UserPlus } from 'lucide-react';
import { validateUsername } from '../lib/localAccounts';

interface AuthFormProps {
  onRegister: (username: string, password: string) => Promise<void>;
  onLogin: (username: string, password: string) => Promise<void>;
  error: string | null;
  compact?: boolean;
}

export function AuthForm({
  onRegister,
  onLogin,
  error,
  compact = false,
}: AuthFormProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const nameErr = validateUsername(username);
    if (nameErr) {
      setLocalError(nameErr);
      return;
    }
    if (password.length < 4) {
      setLocalError('Password must be at least 4 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await onRegister(username.trim(), password);
      } else {
        await onLogin(username.trim(), password);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = localError || error;

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      <div className="inline-flex p-1 rounded-lg bg-[#05070e] border border-white/10 w-full">
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setLocalError(null);
          }}
          className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 ${
            mode === 'register'
              ? 'bg-[#e09f45] text-[#05070e]'
              : 'text-[#9aa4b5] hover:text-[#f4efe6]'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          Create Profile
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setLocalError(null);
          }}
          className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 ${
            mode === 'login'
              ? 'bg-[#e09f45] text-[#05070e]'
              : 'text-[#9aa4b5] hover:text-[#f4efe6]'
          }`}
        >
          <LogIn className="w-3.5 h-3.5" />
          Sign In
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs text-[#98a4b8] mb-1">Username</label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. NovaPilot"
            autoComplete="username"
            maxLength={20}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#05070e] border border-white/15 focus:border-[#e09f45] focus:outline-none text-sm text-[#f4efe6] placeholder:text-[#4e5b73]"
          />
          {mode === 'register' && (
            <p className="text-[11px] text-[#6f7a8e] mt-1">
              3–20 characters: letters, numbers, _ or - (stored locally, no email needed)
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs text-[#98a4b8] mb-1">Password</label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 4 characters"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-[#05070e] border border-white/15 focus:border-[#e09f45] focus:outline-none text-sm text-[#f4efe6] placeholder:text-[#4e5b73]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7e899c] hover:text-[#f4efe6] p-1"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {displayError && (
          <p className="text-xs text-[#f09b71] bg-[#d9845b]/12 border border-[#d9845b]/30 rounded-lg p-2.5 leading-relaxed">
            {displayError}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 rounded-lg bg-[#e09f45] text-[#05070e] text-sm font-semibold hover:bg-[#f2be6b] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          {mode === 'register' ? 'Create Local Profile' : 'Sign In'}
        </button>
      </form>
    </div>
  );
}
