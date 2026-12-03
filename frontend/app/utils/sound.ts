import type { Answer } from "./story";

const STORE_KEY = "tq-muted";

type Tone = { frequency: number; at?: number; length?: number; type?: OscillatorType; volume?: number; glide?: number };

class SoundDesk {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private hum: { stop: () => void } | null = null;
  muted: boolean;

  constructor() {
    this.muted = readMuted();
  }

  private ready(): AudioContext | null {
    if (this.muted || typeof window === "undefined" || !("AudioContext" in window)) return null;
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === "suspended") void this.context.resume();
    return this.context;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      window.localStorage.setItem(STORE_KEY, muted ? "1" : "0");
    } catch {
      return;
    }
    if (muted) this.stopThinking();
  }

  private tone({ frequency, at = 0, length = 0.25, type = "sine", volume = 0.5, glide }: Tone): void {
    const context = this.ready();
    if (!context || !this.master) return;
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (glide) oscillator.frequency.exponentialRampToValueAtTime(glide, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + length + 0.05);
  }

  private noise(length: number, from: number, to: number, volume = 0.35, at = 0): void {
    const context = this.ready();
    if (!context || !this.master) return;
    const start = context.currentTime + at;
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * length), context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + length * 0.3);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(start);
  }

  click(): void {
    this.tone({ frequency: 1800, length: 0.05, type: "triangle", volume: 0.18 });
  }

  submit(): void {
    this.noise(0.35, 500, 2600, 0.22);
  }

  startThinking(): void {
    const context = this.ready();
    if (!context || !this.master || this.hum) return;
    const oscillator = context.createOscillator();
    const wobble = context.createOscillator();
    const depth = context.createGain();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 92;
    wobble.frequency.value = 3.2;
    depth.gain.value = 6;
    wobble.connect(depth).connect(oscillator.frequency);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.3);
    oscillator.connect(gain).connect(this.master);
    oscillator.start();
    wobble.start();
    this.hum = {
      stop: () => {
        const now = context.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
        oscillator.stop(now + 0.3);
        wobble.stop(now + 0.3);
      },
    };
  }

  stopThinking(): void {
    this.hum?.stop();
    this.hum = null;
  }

  answer(answer: Answer): void {
    if (answer === "yes") {
      this.tone({ frequency: 523, length: 0.35, volume: 0.35 });
      this.tone({ frequency: 784, at: 0.12, length: 0.5, volume: 0.3 });
    } else if (answer === "no") {
      this.tone({ frequency: 392, length: 0.3, volume: 0.32 });
      this.tone({ frequency: 262, at: 0.14, length: 0.45, volume: 0.3 });
    } else if (answer === "sometimes") {
      this.tone({ frequency: 440, length: 0.5, volume: 0.25 });
      this.tone({ frequency: 466, length: 0.5, volume: 0.2 });
    } else {
      this.tone({ frequency: 330, length: 0.6, type: "triangle", volume: 0.2, glide: 300 });
      this.noise(0.4, 3000, 1200, 0.08);
    }
  }

  wrong(): void {
    this.tone({ frequency: 140, length: 0.5, type: "sawtooth", volume: 0.16, glide: 70 });
    this.noise(0.25, 300, 120, 0.25);
  }

  unlock(): void {
    [659, 880, 1175].forEach((frequency, index) => this.tone({ frequency, at: index * 0.09, length: 0.5, volume: 0.22 }));
  }

  clue(): void {
    this.noise(1.2, 200, 1800, 0.12);
    this.tone({ frequency: 587, at: 0.5, length: 1.2, volume: 0.22 });
    this.tone({ frequency: 880, at: 0.6, length: 1.1, volume: 0.15 });
  }

  victory(): void {
    this.noise(1.6, 180, 4000, 0.14);
    [392, 523, 659, 784].forEach((frequency, index) =>
      this.tone({ frequency, at: 0.5 + index * 0.12, length: 1.8, volume: 0.2 }));
  }

  defeat(): void {
    this.tone({ frequency: 110, length: 2.4, type: "sawtooth", volume: 0.1, glide: 82 });
    this.tone({ frequency: 165, at: 0.3, length: 2, volume: 0.12, glide: 123 });
  }
}

const readMuted = (): boolean => {
  try {
    return window.localStorage.getItem(STORE_KEY) === "1";
  } catch {
    return false;
  }
};

export const sound = new SoundDesk();
