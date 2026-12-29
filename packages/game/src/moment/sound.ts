import { renderChant } from './chant.ts';
import { Crowd } from './crowd.ts';

/** Synthesised placeholder sounds. M11 replaces them, the interface stays. */
export type SoundName =
  | 'whistle'
  | 'touch'
  | 'kick'
  | 'bounce'
  | 'post'
  | 'net'
  | 'save'
  | 'tackle'
  | 'feint'
  | 'goal'
  /** The opponents have scored. */
  | 'against'
  | 'fulltime'
  | 'success'
  | 'call'
  | 'miss';

export class Sound {
  #context: AudioContext | null = null;
  #noise: AudioBuffer | null = null;
  #crowd: Crowd | null = null;
  #master: GainNode | null = null;
  readonly #createContext: () => AudioContext;
  readonly #chant: Promise<AudioBuffer>;
  muted = false;

  constructor(createContext = () => new AudioContext()) {
    this.#createContext = createContext;
    // Prepared while the game loads. Doing it at the first touch made the picture stop.
    this.#chant =
      typeof OfflineAudioContext === 'undefined' ? new Promise(() => {}) : renderChant();
  }

  /** Browsers allow sound only after a touch, so call this from a pointer event. */
  unlock(): void {
    if (this.#context) {
      if (this.#context.state === 'suspended') void this.#context.resume();
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    const context = this.#createContext();
    const master = context.createGain();
    master.gain.value = this.muted ? 0 : 0.5;
    master.connect(context.destination);
    const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.#context = context;
    this.#master = master;
    this.#noise = noise;
    this.#crowd = new Crowd(context, master, this.#chant);
  }

  /** Silence while the game is in the background, where the supporters would go on singing. */
  setHidden(hidden: boolean): void {
    if (hidden) void this.#context?.suspend();
    else void this.#context?.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.#master) this.#master.gain.value = muted ? 0 : 0.5;
  }

  /** Resolves when the crowd sings. Used to measure the sound. */
  get ready(): Promise<void> {
    return this.#crowd?.ready ?? Promise.resolve();
  }

  /** 0-1: how much the crowd holds its breath and murmurs. */
  tension(level: number): void {
    this.#crowd?.tension(level);
  }

  play(name: SoundName, strength = 1): void {
    const s = Math.min(1, Math.max(0, strength));
    switch (name) {
      case 'whistle':
        this.#tone('square', 2350, 2350, 0.16, 0.05);
        this.#tone('square', 2480, 2480, 0.16, 0.04);
        return;
      case 'touch':
        this.#tone('sine', 150, 90, 0.05, 0.12);
        return;
      case 'kick':
        this.#tone('sine', 130 + 90 * s, 45, 0.14, 0.4 + 0.5 * s);
        this.#burst(1800 + 1500 * s, 0.045, 0.15 + 0.3 * s);
        return;
      case 'bounce':
        this.#tone('sine', 120, 60, 0.07, 0.1 + 0.25 * s);
        return;
      case 'post':
        this.#tone('triangle', 910, 880, 0.5, 0.35 * s + 0.1);
        this.#tone('sine', 2140, 2100, 0.28, 0.18 * s + 0.05);
        return;
      case 'net':
        this.#burst(1300, 0.16, 0.22);
        return;
      case 'save':
        this.#burst(900, 0.07, 0.5);
        this.#tone('sine', 170, 80, 0.09, 0.4);
        return;
      case 'tackle':
        this.#burst(600, 0.13, 0.45);
        return;
      case 'feint':
        this.#burst(2600, 0.08, 0.14);
        return;
      case 'goal':
        this.#crowd?.goal();
        // A short rising figure in a soft tone.
        for (const [i, note] of [392, 523, 659, 784].entries()) {
          this.#tone('triangle', note, note, 0.22, 0.12, i * 0.1);
        }
        return;
      case 'against':
        this.#crowd?.groan();
        // The figure of a goal turned round: it falls.
        for (const [i, note] of [330, 277, 208].entries()) {
          this.#tone('triangle', note, note * 0.97, 0.34, 0.13, i * 0.17);
        }
        return;
      case 'fulltime':
        // Two short blasts and a long one, as referees do.
        this.#blast(0, 0.28);
        this.#blast(0.42, 0.28);
        this.#blast(0.84, 1.15);
        return;
      case 'success':
        this.#crowd?.applaud();
        this.#tone('triangle', 523, 523, 0.16, 0.12);
        this.#tone('triangle', 659, 659, 0.2, 0.12, 0.11);
        return;
      case 'call':
        this.#tone('sine', 620, 760, 0.14, 0.2);
        return;
      case 'miss':
        this.#crowd?.miss();
        return;
    }
  }

  close(): void {
    void this.#context?.close();
    this.#context = null;
    this.#crowd = null;
  }

  #tone(
    type: OscillatorType,
    from: number,
    to: number,
    seconds: number,
    volume: number,
    delay = 0,
  ): void {
    if (!this.#context || !this.#master) return;
    const start = this.#context.currentTime + delay;
    const oscillator = this.#context.createOscillator();
    const gain = this.#context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(gain).connect(this.#master);
    oscillator.start(start);
    oscillator.stop(start + seconds);
  }

  /** A referee's whistle: two close notes and a pea that makes them tremble. */
  #blast(delay: number, seconds: number): void {
    if (!this.#context || !this.#master) return;
    const context = this.#context;
    const start = context.currentTime + delay;
    const end = start + seconds;
    const volume = context.createGain();
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.28, start + 0.02);
    volume.gain.setValueAtTime(0.28, end - 0.05);
    volume.gain.exponentialRampToValueAtTime(0.0001, end);
    const tremble = context.createGain();
    tremble.gain.value = 0.65;
    const pea = context.createOscillator();
    pea.frequency.value = 34;
    const depth = context.createGain();
    depth.gain.value = 0.35;
    pea.connect(depth).connect(tremble.gain);
    tremble.connect(volume).connect(this.#master);
    const notes = [2420, 2610].map((frequency) => {
      const note = context.createOscillator();
      note.type = 'triangle';
      note.frequency.setValueAtTime(frequency * 0.94, start);
      note.frequency.exponentialRampToValueAtTime(frequency, start + 0.04);
      note.connect(tremble);
      return note;
    });
    for (const source of [pea, ...notes]) {
      source.start(start);
      source.stop(end);
    }
  }

  #burst(frequency: number, seconds: number, volume: number): void {
    if (!this.#context || !this.#master || !this.#noise) return;
    const start = this.#context.currentTime;
    const source = this.#context.createBufferSource();
    source.buffer = this.#noise;
    const filter = this.#context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.8;
    const gain = this.#context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter).connect(gain).connect(this.#master);
    source.start(start, 0.3);
    source.stop(start + seconds);
  }
}
