/**
 * Deterministic elementary functions.
 *
 * ECMAScript lets every engine approximate Math.sin, Math.exp and friends in its
 * own way, so Android (V8) and iOS (JavaScriptCore) may disagree in the last bit.
 * These versions use only IEEE-754 basic operations and Math.sqrt, which are
 * exactly specified. Algorithms and coefficients follow fdlibm (see docs/LICENSES.md).
 */

export const PI = 3.141592653589793;

const view = new DataView(new ArrayBuffer(8));

const LN2_HI = 6.9314718036912381649e-1;
const LN2_LO = 1.90821492927058770002e-10;

/** 2^k for integer k in the normal exponent range. */
function pow2(k: number): number {
  view.setUint32(0, (k + 1023) << 20);
  view.setUint32(4, 0);
  return view.getFloat64(0);
}

function kernelSin(x: number, tail: number): number {
  const z = x * x;
  const v = z * x;
  const r =
    8.33333333332248946124e-3 +
    z *
      (-1.98412698298579493134e-4 +
        z *
          (2.75573137070700676789e-6 +
            z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)));
  return x - (z * (0.5 * tail - v * r) - tail - v * -1.66666666666666324348e-1);
}

function kernelCos(x: number, tail: number): number {
  const z = x * x;
  const r =
    z *
    (4.16666666666666019037e-2 +
      z *
        (-1.38888888888741095749e-3 +
          z *
            (2.48015872894767294178e-5 +
              z *
                (-2.75573143513906633035e-7 +
                  z * (2.0875723212981748279e-9 + z * -1.13596475577881948265e-11)))));
  const hz = 0.5 * z;
  const w = 1 - hz;
  return w + (1 - w - hz + (z * r - x * tail));
}

/** Largest angle for which the range reduction below keeps full precision. */
const MAX_ANGLE = 1e5;

function sinQuadrant(x: number, shift: number): number {
  if (!(x <= MAX_ANGLE && x >= -MAX_ANGLE)) {
    throw new RangeError(`angle out of range: ${x}`);
  }
  const n = Math.round(x * 0.6366197723675814);
  const a = x - n * 1.57079632673412561417;
  const w = n * 6.07710050650619224932e-11;
  const r = a - w;
  const tail = a - r - w;
  switch ((n + shift) & 3) {
    case 0:
      return kernelSin(r, tail);
    case 1:
      return kernelCos(r, tail);
    case 2:
      return -kernelSin(r, tail);
    default:
      return -kernelCos(r, tail);
  }
}

export function sin(x: number): number {
  return sinQuadrant(x, 0);
}

export function cos(x: number): number {
  return sinQuadrant(x, 1);
}

export function exp(x: number): number {
  if (x !== x) return x;
  if (x > 709.782712893384) return Infinity;
  if (x < -708) return 0;
  const k = Math.round(x * 1.4426950408889634);
  const hi = x - k * LN2_HI;
  const lo = k * LN2_LO;
  const r = hi - lo;
  const t = r * r;
  const c =
    r -
    t *
      (1.66666666666666019037e-1 +
        t *
          (-2.77777777770155933842e-3 +
            t *
              (6.61375632143793436117e-5 +
                t * (-1.6533902205465251539e-6 + t * 4.13813679705723846039e-8))));
  const y = 1 - (lo - (r * c) / (2 - c) - hi);
  // 2^1024 is not representable, so the top of the range is scaled in two steps.
  return k > 1023 ? y * pow2(1023) * 2 : y * pow2(k);
}

export function log(x: number): number {
  if (x !== x || x < 0) return NaN;
  if (x === 0) return -Infinity;
  if (x === Infinity) return x;
  let k = 0;
  let value = x;
  if (value < 2.2250738585072014e-308) {
    value *= 18014398509481984; // 2^54 lifts subnormals into the normal range
    k = -54;
  }
  view.setFloat64(0, value);
  const high = view.getUint32(0);
  k += (high >>> 20) - 1023;
  view.setUint32(0, (high & 0xfffff) | 0x3ff00000);
  let m = view.getFloat64(0);
  if (m > 1.4142135623730951) {
    m *= 0.5;
    k += 1;
  }
  const f = m - 1;
  const s = f / (2 + f);
  const z = s * s;
  const r =
    z *
    (6.66666666666673513e-1 +
      z *
        (3.999999999940941908e-1 +
          z *
            (2.857142874366239149e-1 +
              z *
                (2.222219843214978396e-1 +
                  z *
                    (1.818357216161805012e-1 +
                      z * (1.531383769920937332e-1 + z * 1.479819860511658591e-1))))));
  const half = 0.5 * f * f;
  return k * LN2_HI - (half - (s * (half + r) + k * LN2_LO) - f);
}

/** base^exponent for base >= 0. */
export function pow(base: number, exponent: number): number {
  if (exponent === 0) return 1;
  if (base === 0) return exponent > 0 ? 0 : Infinity;
  if (base < 0) return NaN;
  return exp(exponent * log(base));
}

const ATAN_HI = [
  0, 4.63647609000806093515e-1, 7.85398163397448278999e-1, 9.82793723247329054082e-1,
  1.570796326794896558,
] as const;
const ATAN_LO = [
  0, 2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17,
  6.12323399573676603587e-17,
] as const;
const ATAN_COEFFICIENTS = [
  1.62858201153657823623e-2, -3.6531572744216915527e-2, 4.97687799461593236017e-2,
  -5.83357013379057348645e-2, 6.66107313738753120669e-2, -7.69187620504482999495e-2,
  9.09088713343650656196e-2, -1.1111110405462355788e-1, 1.42857142725034663711e-1,
  -1.99999999998764832476e-1, 3.33333333333329318027e-1,
] as const;

export function atan(x: number): number {
  if (x < 0) return -atan(-x);
  let segment: 0 | 1 | 2 | 3 | 4 = 0;
  let t = x;
  if (x >= 2.4375) {
    segment = 4;
    t = -1 / x;
  } else if (x >= 1.1875) {
    segment = 3;
    t = (x - 1.5) / (1 + 1.5 * x);
  } else if (x >= 0.6875) {
    segment = 2;
    t = (x - 1) / (x + 1);
  } else if (x >= 0.4375) {
    segment = 1;
    t = (2 * x - 1) / (2 + x);
  }
  const z = t * t;
  let sum = 0;
  for (const coefficient of ATAN_COEFFICIENTS) sum = sum * z + coefficient;
  return ATAN_HI[segment] - (t * z * sum - ATAN_LO[segment] - t);
}

/** Angle of the vector (x, y) in (-PI, PI]. atan2(0, 0) is 0. */
export function atan2(y: number, x: number): number {
  if (x === 0) return y === 0 ? 0 : y > 0 ? PI / 2 : -PI / 2;
  const base = atan(y / x);
  if (x > 0) return base;
  return y >= 0 ? base + PI : base - PI;
}

/** Vector length. Math.hypot is implementation-defined, Math.sqrt is not. */
export function length(x: number, y: number, z = 0): number {
  return Math.sqrt(x * x + y * y + z * z);
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}
