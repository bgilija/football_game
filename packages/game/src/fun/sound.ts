import type { FunEvent } from '@pk/core';

/** Short synthesised sounds of the small games. No supporters sing here. */
export class FunSound {
  #context: AudioContext | null = null;
  #master: GainNode | null = null;
  #noise: AudioBuffer | null = null;
  #motor: { source: OscillatorNode; second: OscillatorNode; gain: GainNode } | null = null;
  muted = false;

  /** Browsers allow sound only after a touch. */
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
    const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.#context = context;
    this.#master = master;
    this.#noise = noise;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.#master) this.#master.gain.value = muted ? 0 : 0.5;
  }

  setHidden(hidden: boolean): void {
    if (hidden) void this.#context?.suspend();
    else void this.#context?.resume();
  }

  /** The motor of a kart: 0 for standing to 1 for full speed. Null turns it off. */
  motor(speed: number | null): void {
    if (!this.#context || !this.#master) return;
    if (speed === null) {
      if (!this.#motor) return;
      this.#motor.source.stop();
      this.#motor.second.stop();
      this.#motor = null;
      return;
    }
    const now = this.#context.currentTime;
    if (!this.#motor) {
      const gain = this.#context.createGain();
      gain.gain.value = 0.035;
      const filter = this.#context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      gain.connect(filter).connect(this.#master);
      const [source, second] = [this.#context.createOscillator(), this.#context.createOscillator()];
      source.type = 'sawtooth';
      second.type = 'square';
      for (const each of [source, second]) {
        each.connect(gain);
        each.start();
      }
      this.#motor = { source, second, gain };
    }
    const pitch = 52 + speed * 96;
    this.#motor.source.frequency.setTargetAtTime(pitch, now, 0.05);
    this.#motor.second.frequency.setTargetAtTime(pitch * 0.5, now, 0.05);
  }

  play(event: FunEvent): void {
    switch (event.type) {
      case 'light':
        this.#tone('square', 440, 440, 0.12, 0.08);
        return;
      case 'go':
        this.#tone('square', 880, 880, 0.4, 0.09);
        return;
      case 'bump':
        this.#burst(300, 0.12, 0.5);
        return;
      case 'grass':
        this.#burst(500, 0.25, 0.25);
        return;
      case 'boost':
        this.#tone('sawtooth', 300, 1100, 0.35, 0.08);
        return;
      case 'overtake':
        this.#tone('triangle', 620, 930, 0.12, 0.12);
        return;
      case 'finish':
      case 'spare':
        this.#rise([523, 659, 784]);
        return;
      case 'strike':
        this.#rise([523, 659, 784, 1047]);
        return;
      case 'roll':
        this.#burst(160, 1.6, 0.35);
        return;
      case 'gutter':
        this.#tone('sine', 160, 70, 0.4, 0.3);
        return;
      case 'pin':
        this.#burst(1500, 0.05, 0.4);
        this.#tone('triangle', 700 + Math.random() * 500, 400, 0.08, 0.14);
        return;
      case 'cast':
        this.#burst(2600, 0.22, 0.12);
        return;
      case 'splash':
        this.#burst(900, 0.22, 0.3);
        return;
      case 'nibble':
        this.#tone('sine', 500, 420, 0.06, 0.12);
        return;
      case 'bite':
        this.#tone('square', 760, 760, 0.09, 0.09);
        this.#tone('square', 950, 950, 0.12, 0.09, 0.1);
        return;
      case 'hooked':
        this.#burst(1200, 0.12, 0.3);
        return;
      case 'escape':
        this.#tone('triangle', 330, 200, 0.35, 0.14);
        return;
      case 'snap':
        this.#burst(3000, 0.06, 0.5);
        this.#tone('triangle', 300, 150, 0.4, 0.14, 0.06);
        return;
      case 'landed':
        this.#rise(event.grams > 2000 ? [523, 659, 784, 1047] : [523, 659]);
        return;
      case 'kick':
        this.#tone('sine', 190, 60, 0.12, 0.6);
        return;
      case 'combo':
        this.#tone('triangle', 780, 980, 0.1, 0.09, 0.03);
        return;
      case 'star':
        this.#rise([784, 988, 1175]);
        return;
      case 'swing':
        this.#burst(2200, 0.06, 0.08);
        return;
      case 'drop':
        this.#tone('sine', 130, 60, 0.12, 0.4);
        this.#tone('triangle', 300, 190, 0.3, 0.12, 0.1);
        return;
      case 'throw':
        this.#burst(1400, 0.1, 0.12);
        return;
      case 'ring':
        this.#tone('square', 310, 240, 0.18, 0.08);
        this.#burst(700, 0.08, 0.25);
        return;
      case 'bounce':
        this.#tone('sine', 150, 70, 0.12, 0.4);
        return;
      case 'basket':
        this.#burst(3200, 0.2, 0.25);
        this.#rise(event.clean ? [659, 784, 1047] : [587, 740]);
        return;
      case 'cue':
        this.#burst(1900, 0.05, 0.4);
        return;
      case 'click':
        this.#tone('triangle', 1700, 1200, 0.04, 0.2);
        return;
      case 'cushion':
        this.#tone('sine', 220, 120, 0.09, 0.25);
        return;
      case 'potted':
      case 'holed':
        this.#tone('sine', 240, 90, 0.25, 0.35);
        this.#rise([659, 880]);
        return;
      case 'foul':
        this.#tone('triangle', 260, 130, 0.45, 0.2);
        return;
      case 'putt':
        this.#burst(1100, 0.06, 0.45);
        return;
      case 'brick':
        this.#tone('square', 520 + Math.random() * 240, 880, 0.06, 0.06);
        return;
      case 'pour':
        this.#burst(3800, 0.5, 0.12);
        return;
      case 'ready':
        this.#tone('sine', 1320, 1320, 0.12, 0.08);
        return;
      case 'turn':
        this.#burst(2400, 0.12, 0.2);
        return;
      case 'served':
        this.#rise([784, 1047]);
        return;
      case 'plate':
        this.#tone('triangle', 520, 420, 0.12, 0.15);
        return;
      case 'burnt':
        this.#burst(600, 0.6, 0.3);
        this.#tone('sawtooth', 200, 110, 0.35, 0.06);
        return;
      case 'beat':
        this.#tone('triangle', 110, 104, 0.22, 0.14);
        return;
      case 'drum':
        this.#drum(event.drum);
        return;
      case 'oar':
        this.#burst(700, 0.2, 0.28);
        return;
      case 'photo':
        this.#burst(4200, 0.03, 0.5);
        this.#burst(2600, 0.05, 0.4);
        if (event.points >= 9) this.#rise([784, 1047]);
        return;
      case 'over':
        return;
    }
  }

  close(): void {
    void this.#context?.close();
    this.#context = null;
    this.#motor = null;
  }

  /** Bass drum, snare, hi-hat and cymbal. */
  #drum(which: number): void {
    if (which === 0) this.#tone('sine', 150, 42, 0.22, 0.9);
    else if (which === 1) {
      this.#burst(1800, 0.14, 0.6);
      this.#tone('triangle', 220, 150, 0.08, 0.3);
    } else if (which === 2) this.#burst(7000, 0.05, 0.5);
    else this.#burst(5200, 0.6, 0.35);
  }

  #rise(notes: readonly number[]): void {
    notes.forEach((note, i) => this.#tone('triangle', note, note, 0.2, 0.14, i * 0.09));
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
    const source = this.#context.createOscillator();
    const gain = this.#context.createGain();
    source.type = type;
    source.frequency.setValueAtTime(from, start);
    source.frequency.exponentialRampToValueAtTime(to, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(gain).connect(this.#master);
    source.start(start);
    source.stop(start + seconds);
  }

  #burst(frequency: number, seconds: number, volume: number): void {
    if (!this.#context || !this.#master || !this.#noise) return;
    const start = this.#context.currentTime;
    const source = this.#context.createBufferSource();
    source.buffer = this.#noise;
    source.loop = true;
    const filter = this.#context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.8;
    const gain = this.#context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter).connect(gain).connect(this.#master);
    source.start(start);
    source.stop(start + seconds);
  }
}
