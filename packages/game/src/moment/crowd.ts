/** Resonances of an open mouth, which turn a buzz into a vowel. Hertz. */
const VOWELS = {
  aah: [760, 1250],
  ooh: [480, 900],
} as const;

const VOICES = 18;
/** Barely there: on its own a murmur sounds like hiss, so the chant carries the background. */
const MURMUR = 0.035;
const CHANT = 1;

/**
 * Supporters without recordings: a rhythmic chant in the background, and for goals many slightly different voices that
 * sing a vowel together. Plain filtered noise sounded like rustling.
 */
export class Crowd {
  readonly #context: BaseAudioContext;
  readonly #output: AudioNode;
  readonly #murmur: GainNode;
  readonly #chant: GainNode;
  /** Resolves when the chant has been rendered and plays. */
  readonly ready: Promise<void>;

  constructor(context: BaseAudioContext, output: AudioNode, chant: Promise<AudioBuffer>) {
    this.#context = context;
    this.#output = output;
    // Brown noise: each sample drifts from the one before, so there is almost no hiss.
    const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
    const data = buffer.getChannelData(0);
    let level = 0;
    for (let i = 0; i < data.length; i++) {
      level = (level + 0.03 * (Math.random() * 2 - 1)) / 1.02;
      // Fades to zero at both ends, so that the loop has no click.
      const edge = Math.min(1, i / 4000, (data.length - 1 - i) / 4000);
      data[i] = level * 4 * edge;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    // Small speakers play almost nothing below 200 Hz, so the murmur sits above that.
    const body = context.createBiquadFilter();
    body.type = 'highpass';
    body.frequency.value = 260;
    const soften = context.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = 700;
    this.#murmur = context.createGain();
    this.#murmur.gain.value = MURMUR;
    source.connect(body).connect(soften).connect(this.#murmur).connect(output);
    source.start();

    this.#chant = context.createGain();
    this.#chant.gain.value = CHANT;
    this.#chant.connect(output);
    this.ready = chant.then((loop) => {
      const singers = context.createBufferSource();
      singers.buffer = loop;
      singers.loop = true;
      singers.connect(this.#chant);
      singers.start();
    });
  }

  /** 0-1: the singing fades and a murmur grows while everybody waits for the shot. */
  tension(level: number): void {
    const { currentTime } = this.#context;
    this.#murmur.gain.setTargetAtTime(MURMUR + 0.12 * level, currentTime, 0.3);
    this.#chant.gain.setTargetAtTime(CHANT * (1 - 0.75 * level), currentTime, 0.35);
  }

  goal(): void {
    this.#sing('aah', { volume: 3, attack: 0.14, hold: 1.3, release: 1.6, glide: 1.12 });
    this.#surge(0.4, 1.5);
    this.#pause(2.6);
  }

  /** Approval that is shorter and lower than for a goal. */
  applaud(): void {
    this.#sing('aah', { volume: 1.7, attack: 0.12, hold: 0.45, release: 0.8, glide: 1.06 });
    this.#pause(1.4);
  }

  /** A long, sinking groan after a goal of the opponents, and then a silence that hurts. */
  groan(): void {
    this.#sing('ooh', { volume: 3.2, attack: 0.18, hold: 0.8, release: 1.5, glide: 0.62 });
    this.#surge(0.2, 0.9);
    this.#pause(3.4);
  }

  miss(): void {
    this.#sing('ooh', { volume: 1.5, attack: 0.1, hold: 0.25, release: 0.7, glide: 0.8 });
    this.#surge(0.14, 0.3);
    this.#pause(1);
  }

  #surge(level: number, seconds: number): void {
    const { gain } = this.#murmur;
    const now = this.#context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(level, now, 0.1);
    gain.setTargetAtTime(MURMUR, now + seconds, 0.7);
  }

  /** The chant stops for a cheer or a groan and then comes back. */
  #pause(seconds: number): void {
    const { gain } = this.#chant;
    const now = this.#context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(0.0001, now, 0.08);
    gain.setTargetAtTime(CHANT, now + seconds, 0.5);
  }

  #sing(
    vowel: keyof typeof VOWELS,
    shape: { volume: number; attack: number; hold: number; release: number; glide: number },
  ): void {
    const context = this.#context;
    const now = context.currentTime;
    const end = now + shape.attack + shape.hold + shape.release + 0.3;
    const mouth = context.createGain();
    const all = context.createGain();
    all.gain.setValueAtTime(0.0001, now);
    all.gain.exponentialRampToValueAtTime(shape.volume, now + shape.attack);
    all.gain.setValueAtTime(shape.volume, now + shape.attack + shape.hold);
    all.gain.exponentialRampToValueAtTime(0.0001, end);
    const soften = context.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = 2600;
    for (const [i, frequency] of VOWELS[vowel].entries()) {
      const formant = context.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.value = frequency;
      formant.Q.value = 3.5;
      const share = context.createGain();
      share.gain.value = i === 0 ? 1 : 0.6;
      mouth.connect(formant).connect(share).connect(soften);
    }
    soften.connect(all).connect(this.#output);

    for (let i = 0; i < VOICES; i++) {
      // Nobody starts together or on the same note.
      const pitch = 165 * 2 ** (Math.random() * 1.3);
      const start = now + Math.random() * 0.22;
      const voice = context.createOscillator();
      voice.type = 'sawtooth';
      voice.frequency.setValueAtTime(pitch * (shape.glide > 1 ? 0.9 : 1.05), start);
      voice.frequency.linearRampToValueAtTime(pitch * shape.glide, start + 0.35);
      voice.frequency.linearRampToValueAtTime(pitch * shape.glide * 0.93, end);
      const wobble = context.createOscillator();
      wobble.frequency.value = 3.5 + Math.random() * 3;
      const depth = context.createGain();
      depth.gain.value = pitch * 0.018;
      wobble.connect(depth).connect(voice.frequency);
      const own = context.createGain();
      own.gain.value = (0.6 + Math.random() * 0.8) / VOICES;
      voice.connect(own).connect(mouth);
      voice.start(start);
      wobble.start(start);
      voice.stop(end);
      wobble.stop(end);
    }
  }
}
