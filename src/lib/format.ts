import { NumberFormatMode } from '../types/game';

const EN_SUFFIXES = [
  { value: 1e33, label: 'Dc' },
  { value: 1e30, label: 'No' },
  { value: 1e27, label: 'Oc' },
  { value: 1e24, label: 'Sp' },
  { value: 1e21, label: 'Sx' },
  { value: 1e18, label: 'Qi' },
  { value: 1e15, label: 'Qa' },
  { value: 1e12, label: 'T' },
  { value: 1e9, label: 'B' },
  { value: 1e6, label: 'M' },
  { value: 1e3, label: 'K' },
];

export function formatNumber(value: number, mode: NumberFormatMode = 'de', decimals = 2): string {
  if (!Number.isFinite(value)) return '∞';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';

  if (abs < 1000) {
    if (abs === 0) return '0';
    if (abs < 10 && !Number.isInteger(value)) {
      return sign + value.toFixed(1);
    }
    return sign + Math.floor(value).toLocaleString('en-US');
  }

  if (mode === 'sci') {
    if (abs < 1e6) {
      return sign + Math.floor(value).toLocaleString('en-US');
    }
    const exp = Math.floor(Math.log10(abs));
    const mantissa = abs / Math.pow(10, exp);
    return `${sign}${mantissa.toFixed(2)}e${exp}`;
  }

  for (const s of EN_SUFFIXES) {
    if (abs >= s.value) {
      const scaled = abs / s.value;
      const d = scaled >= 100 ? 0 : scaled >= 10 ? 1 : decimals;
      return `${sign}${scaled.toFixed(d)}${s.label}`;
    }
  }

  return sign + Math.floor(value).toLocaleString('en-US');
}

export function formatRate(value: number, mode: NumberFormatMode = 'de'): string {
  if (value === 0) return '0/s';
  if (value < 10) {
    return `${value.toFixed(1)}/s`;
  }
  return `${formatNumber(value, mode)}/s`;
}

export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (mins < 60) {
    return remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`;
  }
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 48) {
    return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function formatPercent(ratio: number, includePlus = false): string {
  const pct = Math.round(ratio * 100);
  return `${includePlus && pct > 0 ? '+' : ''}${pct}%`;
}

export function formatMultiplier(mult: number): string {
  if (mult >= 1000) return `×${formatNumber(mult, 'de', 1)}`;
  if (mult >= 100) return `×${Math.round(mult)}`;
  return `×${mult.toFixed(mult % 1 === 0 ? 0 : 2)}`;
}
