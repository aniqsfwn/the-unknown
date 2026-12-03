import type { Settings } from "../state/store";
import { bus } from "../state/events";
import { LAYOUT } from "../case/case001";

type Bus = { master: GainNode; music: GainNode; sfx: GainNode };

export const voice = { speaking: false, level: 0 };

class AudioEngine {
  context: AudioContext | null = null;
  buses: Bus | null = null;
  private tension: GainNode | null = null;
  private pad: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private settings: Settings | null = null;
  private started = false;

  start(settings: Settings) {
    this.settings = settings;
    if (this.started) {
      void this.context?.resume();
      return;
    }
    this.started = true;
    const context = new AudioContext();
    this.context = context;
    const master = context.createGain();
    const music = context.createGain();
    const sfx = context.createGain();
    music.connect(master);
    sfx.connect(master);
    master.connect(context.destination);
    this.buses = { master, music, sfx };
    this.noiseBuffer = this.makeNoise(4);
    this.apply(settings);
    this.ambience();
    this.musicBed();
  }

  apply(settings: Settings) {
    this.settings = settings;
    if (!this.buses || !this.context) return;
    const now = this.context.currentTime;
    this.buses.master.gain.setTargetAtTime(settings.master, now, 0.1);
    this.buses.music.gain.setTargetAtTime(settings.music * 0.6, now, 0.1);
    this.buses.sfx.gain.setTargetAtTime(settings.sfx, now, 0.1);
  }

  private makeNoise(seconds: number) {
    const context = this.context!;
    const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let index = 0; index < data.length; index += 1) {
      const white = Math.random() * 2 - 1;
      brown = (brown + 0.02 * white) / 1.02;
      data[index] = white * 0.6 + brown * 2.4;
    }
    return buffer;
  }

  private loopNoise(filter: BiquadFilterType, frequency: number, gainValue: number, destination: AudioNode, q = 0.7) {
    const context = this.context!;
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    source.playbackRate.value = 0.8 + Math.random() * 0.4;
    const shaper = context.createBiquadFilter();
    shaper.type = filter;
    shaper.frequency.value = frequency;
    shaper.Q.value = q;
    const gain = context.createGain();
    gain.gain.value = gainValue;
    source.connect(shaper).connect(gain).connect(destination);
    source.start();
    return gain;
  }

  private panner(position: [number, number, number]) {
    const context = this.context!;
    const panner = context.createPanner();
    panner.panningModel = "HRTF";
    panner.distanceModel = "inverse";
    panner.refDistance = 1.2;
    panner.rolloffFactor = 1.4;
    panner.positionX.value = position[0];
    panner.positionY.value = position[1];
    panner.positionZ.value = position[2];
    panner.connect(this.buses!.sfx);
    return panner;
  }

  private ambience() {
    const context = this.context!;
    const rain = this.panner(LAYOUT.window);
    this.loopNoise("bandpass", 2600, 0.16, rain, 0.4);
    this.loopNoise("lowpass", 420, 0.22, rain);
    const vent = this.panner([0, 3.0, 0.5]);
    this.loopNoise("lowpass", 280, 0.1, vent);
    const hum = context.createOscillator();
    hum.frequency.value = 50;
    const humGain = context.createGain();
    humGain.gain.value = 0.018;
    hum.connect(humGain).connect(this.panner([0, 0.6, -2.35]));
    hum.start();
    const hum2 = context.createOscillator();
    hum2.frequency.value = 100;
    const hum2Gain = context.createGain();
    hum2Gain.gain.value = 0.008;
    hum2.connect(hum2Gain).connect(this.panner([3.9, 1.2, 0.6]));
    hum2.start();
  }

  private musicBed() {
    const context = this.context!;
    const pad = context.createGain();
    pad.gain.value = 0.0;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    pad.connect(filter).connect(this.buses!.music);
    [55, 82.4, 110.2, 164.8].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      oscillator.type = index % 2 ? "sawtooth" : "triangle";
      oscillator.frequency.value = frequency;
      oscillator.detune.value = (index - 1.5) * 6;
      const gain = context.createGain();
      gain.gain.value = 0.05;
      const lfo = context.createOscillator();
      lfo.frequency.value = 0.05 + index * 0.03;
      const depth = context.createGain();
      depth.gain.value = 0.03;
      lfo.connect(depth).connect(gain.gain);
      oscillator.connect(gain).connect(pad);
      oscillator.start();
      lfo.start();
    });
    pad.gain.setTargetAtTime(0.5, context.currentTime, 4);
    this.pad = pad;
    const tension = context.createGain();
    tension.gain.value = 0;
    const pulse = context.createOscillator();
    pulse.frequency.value = 220;
    pulse.type = "sine";
    const tremolo = context.createOscillator();
    tremolo.frequency.value = 2.2;
    const tremoloDepth = context.createGain();
    tremoloDepth.gain.value = 0.5;
    const pulseGain = context.createGain();
    pulseGain.gain.value = 0.5;
    tremolo.connect(tremoloDepth).connect(pulseGain.gain);
    pulse.connect(pulseGain).connect(tension).connect(this.buses!.music);
    pulse.start();
    tremolo.start();
    this.tension = tension;
  }

  setTension(left: number, max: number) {
    if (!this.context || !this.tension) return;
    const level = left <= 5 ? (6 - left) / 6 : 0;
    this.tension.gain.setTargetAtTime(level * 0.05, this.context.currentTime, 1.5);
    if (this.pad) this.pad.gain.setTargetAtTime(left <= 1 ? 0.25 : 0.5, this.context.currentTime, 2);
    void max;
  }

  setListener(x: number, y: number, z: number, fx: number, fy: number, fz: number) {
    const listener = this.context?.listener;
    if (!listener || !listener.positionX) return;
    const now = this.context!.currentTime;
    listener.positionX.setTargetAtTime(x, now, 0.05);
    listener.positionY.setTargetAtTime(y, now, 0.05);
    listener.positionZ.setTargetAtTime(z, now, 0.05);
    listener.forwardX.setTargetAtTime(fx, now, 0.05);
    listener.forwardY.setTargetAtTime(fy, now, 0.05);
    listener.forwardZ.setTargetAtTime(fz, now, 0.05);
    listener.upX.value = 0;
    listener.upY.value = 1;
    listener.upZ.value = 0;
  }

  tone(frequency: number, { at = 0, length = 0.3, type = "sine" as OscillatorType, volume = 0.3, glide = 0, destination }: { at?: number; length?: number; type?: OscillatorType; volume?: number; glide?: number; destination?: AudioNode } = {}) {
    if (!this.context || !this.buses) return;
    const context = this.context;
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (glide) oscillator.frequency.exponentialRampToValueAtTime(glide, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(destination ?? this.buses.sfx);
    oscillator.start(start);
    oscillator.stop(start + length + 0.05);
  }

  burst(from: number, to: number, { length = 0.2, volume = 0.3, at = 0, q = 1, type = "bandpass" as BiquadFilterType, destination }: { length?: number; volume?: number; at?: number; q?: number; type?: BiquadFilterType; destination?: AudioNode } = {}) {
    if (!this.context || !this.buses || !this.noiseBuffer) return;
    const context = this.context;
    const start = context.currentTime + at;
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(to, 30), start + length);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.02, length / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(filter).connect(gain).connect(destination ?? this.buses.sfx);
    source.start(start, Math.random() * 3);
    source.stop(start + length + 0.05);
  }

  footstep(running: boolean) {
    const base = 180 + Math.random() * 90;
    this.burst(base * 2.2, base, { length: running ? 0.11 : 0.14, volume: running ? 0.32 : 0.22, q: 0.9 });
    this.burst(2400, 900, { length: 0.05, volume: 0.05, at: 0.01 });
  }

  click() {
    this.tone(1900, { length: 0.04, type: "triangle", volume: 0.12 });
  }

  paper() {
    this.burst(5200, 1800, { length: 0.28, volume: 0.12, q: 0.5 });
    this.burst(3800, 2200, { length: 0.18, volume: 0.08, at: 0.12, q: 0.5 });
  }

  drawer() {
    this.burst(900, 300, { length: 0.5, volume: 0.22, q: 2 });
    this.tone(90, { length: 0.25, at: 0.45, type: "triangle", volume: 0.25 });
  }

  keys(count = 5) {
    for (let index = 0; index < count; index += 1) {
      this.burst(3200 + Math.random() * 1200, 1500, { length: 0.04, volume: 0.1, at: index * (0.06 + Math.random() * 0.05), q: 3 });
    }
  }

  lockTick() {
    this.tone(2600, { length: 0.03, type: "square", volume: 0.05 });
    this.burst(4000, 2000, { length: 0.03, volume: 0.06 });
  }

  step() {
    this.tone(880, { length: 0.25, volume: 0.07 });
    this.tone(1320, { at: 0.07, length: 0.35, volume: 0.05 });
  }

  clue() {
    [523, 659, 784].forEach((frequency, index) => this.tone(frequency, { at: index * 0.08, length: 0.9, volume: 0.13 }));
    this.tone(1046, { at: 0.26, length: 1.2, volume: 0.06 });
  }

  counterTick() {
    this.tone(1200, { length: 0.05, type: "square", volume: 0.06 });
    this.burst(2000, 600, { length: 0.08, volume: 0.15, at: 0.03, q: 4 });
  }

  hostWake() {
    this.tone(110, { length: 1.6, glide: 220, type: "sawtooth", volume: 0.07 });
    this.tone(330, { at: 0.5, length: 1.4, volume: 0.1 });
    this.tone(495, { at: 0.8, length: 1.4, volume: 0.07 });
    this.burst(800, 6000, { length: 1.2, volume: 0.05, q: 0.6 });
  }

  answer(kind: string) {
    if (kind === "yes") {
      this.tone(392, { length: 0.4, volume: 0.15 });
      this.tone(587, { at: 0.1, length: 0.6, volume: 0.12 });
    } else if (kind === "no") {
      this.tone(330, { length: 0.4, volume: 0.15 });
      this.tone(220, { at: 0.12, length: 0.6, volume: 0.13 });
    } else if (kind === "sometimes") {
      this.tone(440, { length: 0.7, volume: 0.1 });
      this.tone(466, { length: 0.7, volume: 0.08 });
    } else {
      this.tone(300, { length: 0.6, glide: 260, type: "triangle", volume: 0.1 });
      this.burst(4000, 1000, { length: 0.4, volume: 0.06 });
    }
  }

  wrong() {
    this.tone(140, { length: 0.7, glide: 65, type: "sawtooth", volume: 0.14 });
    this.burst(300, 80, { length: 0.4, volume: 0.3, type: "lowpass" });
  }

  unlock() {
    [659, 880, 1175].forEach((frequency, index) => this.tone(frequency, { at: index * 0.09, length: 0.6, volume: 0.1 }));
  }

  thunder() {
    this.burst(220, 40, { length: 3.4, volume: 0.35, type: "lowpass", q: 0.3, at: 0.25 + Math.random() * 0.6 });
  }

  victory() {
    if (!this.buses) return;
    this.burst(150, 5000, { length: 2.2, volume: 0.12, q: 0.4 });
    const notes = [392, 494, 587, 784, 988];
    notes.forEach((frequency, index) => this.tone(frequency, { at: 0.8 + index * 0.16, length: 2.6, volume: 0.09, destination: this.buses!.music }));
    [196, 294, 392].forEach((frequency) => this.tone(frequency, { at: 1.6, length: 5, volume: 0.07, type: "triangle", destination: this.buses!.music }));
  }

  failure() {
    if (!this.buses) return;
    this.tone(98, { length: 5, glide: 73, type: "sawtooth", volume: 0.07, destination: this.buses.music });
    this.tone(147, { at: 0.6, length: 4.5, glide: 110, volume: 0.06, destination: this.buses.music });
    if (this.pad && this.context) this.pad.gain.setTargetAtTime(0.1, this.context.currentTime, 1);
  }

  revive() {
    if (this.pad && this.context) this.pad.gain.setTargetAtTime(0.5, this.context.currentTime, 2);
    this.setTension(20, 20);
  }

  speak(text: string) {
    if (!this.settings?.voice || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = synth.getVoices();
    const preferred = voices.find((item) => /en-GB/i.test(item.lang) && /male|george|ryan|daniel/i.test(item.name))
      ?? voices.find((item) => /en-GB/i.test(item.lang)) ?? voices.find((item) => /^en/i.test(item.lang));
    if (preferred) utterance.voice = preferred;
    utterance.pitch = 0.72;
    utterance.rate = 0.9;
    utterance.volume = Math.min(1, (this.settings?.master ?? 0.8) * 1.1);
    utterance.onstart = () => { voice.speaking = true; };
    utterance.onend = () => { voice.speaking = false; };
    utterance.onerror = () => { voice.speaking = false; };
    utterance.onboundary = () => { voice.level = 1; };
    synth.speak(utterance);
  }

  silence() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    voice.speaking = false;
  }
}

export const audio = new AudioEngine();

bus.on((event) => {
  switch (event.type) {
    case "CLUE_DISCOVERED": audio.clue(); break;
    case "DOCUMENT_READ": audio.paper(); break;
    case "DRAWER_OPENED": audio.drawer(); break;
    case "QUESTION_ASKED": audio.keys(4); break;
    case "HOST_ANSWERED": audio.answer(event.answer); audio.setTension(event.left, 20); break;
    case "QUESTION_SPENT": window.setTimeout(() => audio.counterTick(), 450); audio.setTension(event.left, 20); break;
    case "PUZZLE_SOLVED": audio.unlock(); break;
    case "PUZZLE_FAILED": audio.wrong(); break;
    case "HINT_UNLOCKED": audio.unlock(); break;
    case "WRONG_GUESS": audio.wrong(); break;
    case "CASE_SOLVED": audio.victory(); break;
    case "CASE_FAILED": audio.failure(); break;
    case "CASE_STARTED": audio.revive(); break;
    case "DEDUCTION_FORMED": audio.clue(); break;
    default: break;
  }
});
