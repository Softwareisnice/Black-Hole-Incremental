class ClockworkAudio {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType, gainPeak: number, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio errors on restricted browsers
    }
  }

  private sweep(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + Math.min(0.18, duration * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    } catch {
      // Ignore audio errors on restricted browsers
    }
  }

  public playClick(comboRatio = 0, isCrit = false) {
    const baseFreq = 310 + comboRatio * 200;
    if (isCrit) {
      this.tone(baseFreq * 1.5, 0.16, 'triangle', 0.07);
      this.tone(baseFreq * 2, 0.22, 'sine', 0.05, 0.03);
    } else {
      this.tone(baseFreq, 0.085, 'sine', 0.045);
      this.tone(baseFreq * 2.01, 0.05, 'triangle', 0.015);
    }
  }

  public playBuy() {
    this.tone(440, 0.12, 'triangle', 0.05);
    this.tone(554.37, 0.14, 'sine', 0.04, 0.04);
  }

  public playSkillUnlock() {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => this.tone(n, 0.32, 'sine', 0.045, i * 0.055));
  }

  public playAchievement() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, 0.35, 'triangle', 0.04, i * 0.06));
  }

  public playComet() {
    const notes = [659.25, 880, 1174.66, 1318.51];
    notes.forEach((n, i) => this.tone(n, 0.4, 'sine', 0.05, i * 0.045));
  }

  public playPrestige() {
    const notes = [196, 293.66, 392, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => this.tone(n, 0.65, 'triangle', 0.05, i * 0.08));
  }

  public playChallengeComplete() {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, 0.48, 'triangle', 0.055, i * 0.075));
  }

  public playCutsceneCollapse() {
    // Deep gravitational implosion rumble -> brief stillness -> warm supernova chord
    this.sweep(190, 42, 2.35, 'sawtooth', 0.045, 0);
    this.sweep(380, 76, 2.2, 'sine', 0.055, 0.1);
    this.sweep(55, 220, 0.45, 'triangle', 0.07, 2.95);
    const chord = [196, 293.66, 392, 587.33, 783.99];
    chord.forEach((n, i) => this.tone(n, 1.3, 'sine', 0.045, 3.05 + i * 0.07));
  }

  public playCutsceneAscension() {
    // Swirling rise -> relativistic twin jet surge -> luminous cyan-white rebirth chord
    this.sweep(90, 520, 1.7, 'sine', 0.048, 0);
    this.sweep(180, 880, 1.5, 'triangle', 0.036, 0.35);
    this.sweep(62, 420, 1.15, 'sawtooth', 0.042, 1.6);
    const chord = [261.63, 392, 523.25, 659.25, 783.99, 1046.5];
    chord.forEach((n, i) => this.tone(n, 1.6, 'sine', 0.045, 2.9 + i * 0.08));
  }
}

export const sound = new ClockworkAudio();
