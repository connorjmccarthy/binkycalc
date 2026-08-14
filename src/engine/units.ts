/** Small numeric / formatting helpers shared across the engine. */

export const SQRT3 = Math.sqrt(3);

export function round(value: number, dp = 2): number {
  const f = Math.pow(10, dp);
  return Math.round((value + Number.EPSILON) * f) / f;
}

/** Rounds to a number of significant figures. Useful for display only. */
export function sigFig(value: number, figures = 3): number {
  if (value === 0 || !Number.isFinite(value)) return value;
  const magnitude = Math.floor(Math.log10(Math.abs(value)));
  const factor = Math.pow(10, figures - 1 - magnitude);
  return Math.round(value * factor) / factor;
}

export function amps(value: number, dp = 1): string {
  return `${round(value, dp)} A`;
}

export function volts(value: number, dp = 2): string {
  return `${round(value, dp)} V`;
}

export function percent(value: number, dp = 2): string {
  return `${round(value, dp)}%`;
}

export function watts(value: number, dp = 0): string {
  return `${round(value, dp)} W`;
}

export function kilowatts(value: number, dp = 2): string {
  return `${round(value, dp)} kW`;
}

export function mm2(value: number): string {
  // 1.5 -> "1.5 mm²", 2.5 -> "2.5 mm²", 4 -> "4 mm²"
  return `${value} mm²`;
}

export function metres(value: number, dp = 1): string {
  return `${round(value, dp)} m`;
}

export function ohms(value: number, dp = 4): string {
  return `${round(value, dp)} Ω`;
}

export function degC(value: number): string {
  return `${value} °C`;
}

export function factor(value: number, dp = 3): string {
  return round(value, dp).toFixed(dp).replace(/0+$/, '').replace(/\.$/, '');
}

/** Converts a power factor to a phase angle sine, for reactive terms. */
export function sinFromPf(pf: number): number {
  const clamped = Math.min(1, Math.max(0, pf));
  return Math.sqrt(Math.max(0, 1 - clamped * clamped));
}

/** True when `n` is a finite number strictly greater than zero. */
export function isPositive(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0;
}

/** True when `n` is a finite, non-negative number. */
export function isNonNegative(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0;
}

/**
 * Linear interpolation between the bracketing entries of a sorted lookup table.
 * Values outside the table clamp to the nearest endpoint; `clamped` reports it
 * so callers can raise a warning rather than silently extrapolating.
 */
export function interpolate(
  table: ReadonlyArray<readonly [number, number]>,
  x: number,
): { y: number; clamped: boolean } {
  if (table.length === 0) throw new Error('interpolate: empty table');
  const sorted = [...table].sort((a, b) => a[0] - b[0]);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (x <= first[0]) return { y: first[1], clamped: x < first[0] };
  if (x >= last[0]) return { y: last[1], clamped: x > last[0] };
  for (let i = 0; i < sorted.length - 1; i++) {
    const [x0, y0] = sorted[i];
    const [x1, y1] = sorted[i + 1];
    if (x >= x0 && x <= x1) {
      if (x1 === x0) return { y: y0, clamped: false };
      return { y: y0 + ((y1 - y0) * (x - x0)) / (x1 - x0), clamped: false };
    }
  }
  return { y: last[1], clamped: false };
}

/**
 * Step lookup: returns the value of the largest key that is <= x.
 * Used for tables that are "N or more" style rather than interpolated.
 */
export function stepLookup(
  table: ReadonlyArray<readonly [number, number]>,
  x: number,
): number {
  const sorted = [...table].sort((a, b) => a[0] - b[0]);
  let value = sorted[0][1];
  for (const [k, v] of sorted) {
    if (x >= k) value = v;
    else break;
  }
  return value;
}
