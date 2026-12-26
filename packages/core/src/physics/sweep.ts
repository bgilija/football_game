export interface Hit {
  /** Fraction of the movement completed before contact, 0-1. */
  time: number;
  /** Unit normal pointing from the obstacle to the ball. */
  nx: number;
  ny: number;
  nz: number;
}

export interface Segment {
  readonly ax: number;
  readonly ay: number;
  readonly az: number;
  readonly bx: number;
  readonly by: number;
  readonly bz: number;
}

/**
 * First contact of a point moving from p by d with a capsule of the given radius
 * around a segment. Exact for any speed, so nothing can tunnel. Writes into `out`
 * and returns true only for a contact earlier than out.time.
 */
export function sweepCapsule(
  px: number,
  py: number,
  pz: number,
  dx: number,
  dy: number,
  dz: number,
  s: Segment,
  radius: number,
  out: Hit,
): boolean {
  const ex = s.bx - s.ax;
  const ey = s.by - s.ay;
  const ez = s.bz - s.az;
  const lengthSquared = ex * ex + ey * ey + ez * ez;
  const rx = px - s.ax;
  const ry = py - s.ay;
  const rz = pz - s.az;
  const along = (rx * ex + ry * ey + rz * ez) / lengthSquared;
  const alongStep = (dx * ex + dy * ey + dz * ez) / lengthSquared;

  let time = Infinity;
  const consider = (t: number): void => {
    if (t >= 0 && t < time) time = t;
  };

  const nearest = along < 0 ? 0 : along > 1 ? 1 : along;
  const ox = rx - nearest * ex;
  const oy = ry - nearest * ey;
  const oz = rz - nearest * ez;
  if (ox * ox + oy * oy + oz * oz < radius * radius) {
    // Already touching or overlapping: a contact only while moving further in.
    if (ox * dx + oy * dy + oz * dz < 0) time = 0;
  } else {
    // Side of the capsule: movement perpendicular to the axis.
    consider(
      enterTime(
        rx - along * ex,
        ry - along * ey,
        rz - along * ez,
        dx - alongStep * ex,
        dy - alongStep * ey,
        dz - alongStep * ez,
        radius,
      ),
    );
    const at = along + time * alongStep;
    if (!(at >= 0 && at <= 1)) time = Infinity;
    // Rounded ends.
    consider(enterTime(rx, ry, rz, dx, dy, dz, radius));
    consider(enterTime(rx - ex, ry - ey, rz - ez, dx, dy, dz, radius));
  }
  if (time > 1 || time >= out.time) return false;

  const raw = along + time * alongStep;
  const at = raw < 0 ? 0 : raw > 1 ? 1 : raw;
  const nx = rx + time * dx - at * ex;
  const ny = ry + time * dy - at * ey;
  const nz = rz + time * dz - at * ez;
  const size = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (size === 0) return false; // exactly on the axis: no direction to push towards
  out.time = time;
  out.nx = nx / size;
  out.ny = ny / size;
  out.nz = nz / size;
  return true;
}

/** Time at which r + t * d enters a sphere of the given radius, Infinity if never. */
function enterTime(
  rx: number,
  ry: number,
  rz: number,
  dx: number,
  dy: number,
  dz: number,
  radius: number,
): number {
  const a = dx * dx + dy * dy + dz * dz;
  const b = rx * dx + ry * dy + rz * dz;
  if (a === 0 || b >= 0) return Infinity;
  const c = rx * rx + ry * ry + rz * rz - radius * radius;
  const discriminant = b * b - a * c;
  if (discriminant < 0) return Infinity;
  const t = (-b - Math.sqrt(discriminant)) / a;
  return t < 0 ? 0 : t;
}
