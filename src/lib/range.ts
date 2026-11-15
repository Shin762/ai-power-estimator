// Low / mid / high scenarios. "low" and "high" always refer to the result
// (energy or cost), not to the individual parameter values that produce it.

export type Scenario = 'low' | 'mid' | 'high';
export const SCENARIOS: Scenario[] = ['low', 'mid', 'high'];
export const SCENARIO_LABELS: Record<Scenario, string> = { low: '低位', mid: '中位', high: '高位' };

export interface Range {
  low: number;
  mid: number;
  high: number;
}

/** Multipliers applied to a central value to get its low and high values. */
export interface Band {
  low: number;
  high: number;
}

/** Evaluate `f` for each scenario. low/high are reordered so that low <= mid <= high. */
export function range(f: (s: Scenario) => number): Range {
  const l = f('low');
  const m = f('mid');
  const h = f('high');
  return { low: Math.min(l, m, h), mid: m, high: Math.max(l, m, h) };
}

export function mapRange(r: Range, f: (v: number) => number): Range {
  return range((s) => f(r[s]));
}

export function applyBand(mid: number, band: Band, s: Scenario): number {
  return s === 'mid' ? mid : mid * band[s];
}
