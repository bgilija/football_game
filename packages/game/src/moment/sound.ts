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
  | 'miss';

export class Sound {
  #context: AudioContext | null = null;
  #noise: AudioBuffer | null = null;
  #crowd: GainNode | null = null;
  #master: GainNode | null = null;
  muted = false;

  /** Browsers allow sound only after a touch, so call this from a pointer event. */
  unlock(): void {
    if (this.#context) {
      if (this.#context.state === 'suspended') void this.#context.resume();
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = this.muted ? 0 : 0.5;
    master.connect(context.destination);
    const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // The crowd is noise in the range of distant voices.
    const crowd = context.createGain();
    crowd.gain.value = 0.02;
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 620;
    band.Q.value = 0.6;
    source.connect(band).connect(crowd).connect(master);
    source.start();
    this.#context = context;
    this.#master = master;
    this.#noise = noise;
    this.#crowd = crowd;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.#master) this.#master.gain.value = muted ? 0 : 0.5;
  }

  /** 0-1: how much the crowd holds its breath and murmurs. */
  tension(level: number): void {
    if (!this.#crowd || !this.#context) return;
    this.#crowd.gain.setTargetAtTime(0.02 + 0.09 * level, this.#context.currentTime, 0.25);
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
        this.#burst(4200, 0.22, 0.25);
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
        this.#swell(1, 2.6);
        for (const [i, note] of [523, 659, 784, 1047].entries()) {
          this.#tone('square', note, note, 0.16, 0.07, i * 0.09);
        }
        return;
      case 'miss':
        this.#swell(0.35, 0.9);
        return;
    }
  }

  close(): void {
    void this.#context?.close();
    this.#context = null;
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

  #swell(volume: number, seconds: number): void {
    if (!this.#crowd || !this.#context) return;
    const now = this.#context.currentTime;
    this.#crowd.gain.cancelScheduledValues(now);
    this.#crowd.gain.setTargetAtTime(volume * 0.6, now, 0.06);
    this.#crowd.gain.setTargetAtTime(0.03, now + seconds, 0.5);
  }
}
