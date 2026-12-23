// Cozy procedural Web Audio sound effects (zero external assets, instant response)

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(v: boolean) {
    this.enabled = v;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.14,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public pop() {
    this.playTone(420, 0.09, 'sine', 0.14, 0, 680);
  }

  public select() {
    this.playTone(520, 0.06, 'triangle', 0.08, 0, 580);
  }

  public merge(level = 2) {
    const base = 360 + Math.min(level, 8) * 58;
    this.playTone(base, 0.14, 'triangle', 0.16, 0, base * 1.25);
    this.playTone(base * 1.5, 0.18, 'sine', 0.13, 0.055, base * 1.65);
  }

  public cookStart() {
    // Cozy warm sizzle-bubble
    this.playTone(300, 0.1, 'triangle', 0.1, 0, 440);
    this.playTone(480, 0.12, 'sine', 0.09, 0.07, 600);
  }

  public cookReady() {
    // Crisp kitchen bell "ding!"
    this.playTone(1046.5, 0.28, 'sine', 0.14, 0);
    this.playTone(1568, 0.32, 'sine', 0.1, 0.06);
  }

  public serveOrder() {
    // Sparkling coin cascade
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.18, 'triangle', 0.14, idx * 0.06);
    });
  }

  public coin() {
    this.playTone(987.77, 0.1, 'sine', 0.12, 0);
    this.playTone(1318.5, 0.18, 'sine', 0.13, 0.05);
  }

  public feverStart() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'triangle', 0.15, idx * 0.055);
    });
  }

  public upgradeStall() {
    const notes = [392, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.25, 'sine', 0.14, idx * 0.07);
    });
  }

  public error() {
    this.playTone(220, 0.12, 'sawtooth', 0.07, 0, 165);
  }
}

export const sound = new SoundEngine();
