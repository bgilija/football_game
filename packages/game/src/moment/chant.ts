/** Beats per minute of a relaxed terrace chant. */
const TEMPO = 108;
const BEAT = 60 / TEMPO;
/** Eight bars: four sung, two with drum and claps, two with claps alone. Then it repeats. */
const BEATS = 32;
export const CHANT_SECONDS = BEATS * BEAT;

const SINGERS = 22;
const CLAPPERS = 14;
/** Formants of "oh", which make a buzzing tone sound like an open mouth. */
const OH = [
  { frequency: 520, share: 1 },
  { frequency: 950, share: 0.7 },
  { frequency: 2300, share: 0.12 },
] as const;

const G = 196;
const A = 220;
const C = 261.6;
const D = 293.7;

/** Start and length in beats, and pitch. An own tune of four notes, not a known song. */
const TUNE: readonly (readonly [number, number, number])[] = [
  [0, 0.9, C],
  [1, 0.9, C],
  [2, 1.7, A],
  [4, 0.9, C],
  [5, 0.9, C],
  [6, 1.7, G],
  [8, 0.9, C],
  [9, 0.9, D],
  [10, 1.7, C],
  [12, 0.9, A],
  [13, 0.9, A],
  [14, 1.7, G],
];

/** "Clap clap, clap clap clap" within two bars. */
const CLAPS = [0, 1, 2, 2.5, 3, 4, 5, 6, 6.5, 7] as const;

const spread = (size: number): number => (Math.random() * 2 - 1) * size;

/**
 * Renders the chant once into a loop. Playing one buffer costs a phone almost nothing,
 * and its rhythm cannot stumble when the game is busy.
 */
export async function renderChant(): Promise<AudioBuffer> {
  // Half the usual rate is enough for voices and takes half the time to render.
  const sampleRate = 22_050;
  const context = new OfflineAudioContext(1, Math.round(CHANT_SECONDS * sampleRate), sampleRate);
  const stand = context.createGain();
  stand.connect(context.destination);
  // Two short echoes put the singers at the other side of a stadium.
  for (const [seconds, share] of [
    [0.09, 0.32],
    [0.19, 0.2],
  ] as const) {
    const delay = context.createDelay(0.5);
    delay.delayTime.value = seconds;
    const echo = context.createGain();
    echo.gain.value = share;
    stand.connect(delay).connect(echo).connect(context.destination);
  }

  const mouth = context.createGain();
  for (const { frequency, share } of OH) {
    const formant = context.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.value = frequency;
    formant.Q.value = 3;
    const gain = context.createGain();
    gain.gain.value = share;
    mouth.connect(formant).connect(gain).connect(stand);
  }
  for (let singer = 0; singer < SINGERS; singer++) sing(context, mouth, singer);

  for (let beat = 0; beat < 24; beat += 2) drum(context, stand, beat * BEAT, 1);
  for (let beat = 16; beat < 24; beat += 2) drum(context, stand, (beat + 1) * BEAT, 0.6);
  const palm = context.createBiquadFilter();
  palm.type = 'bandpass';
  palm.frequency.value = 1050;
  palm.Q.value = 1.4;
  const claps = context.createGain();
  claps.gain.value = 0.34;
  palm.connect(claps).connect(stand);
  const sounds = clapSounds(context);
  for (const start of [16, 24]) {
    for (const clap of CLAPS) {
      const last = start + clap;
      for (let i = 0; i < CLAPPERS; i++) {
        hands(context, palm, sounds[i % sounds.length], last * BEAT);
      }
    }
  }
  return context.startRendering();
}

/** One supporter with an own voice, slightly out of tune and out of time. */
function sing(context: BaseAudioContext, output: AudioNode, singer: number): void {
  const detune = 2 ** (spread(28) / 1200);
  const octave = singer % 4 === 0 ? 0.5 : 1;
  const late = 0.03 + spread(0.03);
  const voice = context.createOscillator();
  voice.type = 'sawtooth';
  const wobble = context.createOscillator();
  wobble.frequency.value = 4.5 + spread(1);
  const depth = context.createGain();
  depth.gain.value = 2.2;
  wobble.connect(depth).connect(voice.frequency);
  const level = context.createGain();
  level.gain.value = 0;
  voice.connect(level).connect(output);
  const loud = (1.5 + Math.random() * 1.1) / SINGERS;
  for (const [beat, length, pitch] of TUNE) {
    const start = beat * BEAT + late;
    const end = start + length * BEAT;
    const note = pitch * detune * octave;
    // Crowds slide up into a note.
    voice.frequency.setValueAtTime(note * 0.94, start);
    voice.frequency.linearRampToValueAtTime(note, start + 0.09);
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(loud, start + 0.06);
    level.gain.setValueAtTime(loud * 0.85, Math.max(start + 0.07, end - 0.14));
    level.gain.linearRampToValueAtTime(0, end);
  }
  voice.start(0);
  wobble.start(0);
}

function drum(context: BaseAudioContext, output: AudioNode, start: number, volume: number): void {
  // The upper tone is what a small speaker can play.
  for (const [from, to, share] of [
    [120, 65, 0.16],
    [330, 190, 0.24],
  ] as const) {
    const skin = context.createOscillator();
    skin.type = 'triangle';
    skin.frequency.setValueAtTime(from, start);
    skin.frequency.exponentialRampToValueAtTime(to, start + 0.16);
    const level = context.createGain();
    level.gain.setValueAtTime(share * volume, start);
    level.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
    skin.connect(level).connect(output);
    skin.start(start);
    skin.stop(start + 0.25);
  }
}

/** A few recorded-like claps are enough: they are mixed at different times and pitches. */
function clapSounds(context: BaseAudioContext): AudioBuffer[] {
  return Array.from({ length: 6 }, () => {
    const buffer = context.createBuffer(
      1,
      Math.round(0.035 * context.sampleRate),
      context.sampleRate,
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = spread(1) * (1 - i / data.length) ** 3;
    return buffer;
  });
}

function hands(
  context: BaseAudioContext,
  output: AudioNode,
  sound: AudioBuffer | undefined,
  beat: number,
): void {
  if (!sound) return;
  const source = context.createBufferSource();
  source.buffer = sound;
  source.playbackRate.value = 1 + spread(0.2);
  source.connect(output);
  source.start(Math.max(0, beat + 0.02 + spread(0.02)));
}
