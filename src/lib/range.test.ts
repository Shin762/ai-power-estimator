import { describe, expect, it } from 'vitest';
import { DEFAULT_GRID_ASSUMPTIONS } from '../data/grid';
import { DEFAULT_HARDWARE, IMAGE_BAND, QUERY_PRESETS } from '../data/factors';
import { estimateApi, estimateApiRange, estimateChat, estimateChatRange, scaleHardware } from './calc';
import { NO_MITIGATION, estimateHousehold, estimateHouseholdRange } from './household';
import { applyBand, mapRange, range } from './range';

describe('range helpers', () => {
  it('orders low <= mid <= high even if the scenario function is inverted', () => {
    const r = range((s) => ({ low: 9, mid: 5, high: 1 })[s]);
    expect(r).toEqual({ low: 1, mid: 5, high: 9 });
  });

  it('applies bands only to low/high', () => {
    expect(applyBand(2, { low: 0.5, high: 3 }, 'mid')).toBe(2);
    expect(applyBand(2, { low: 0.5, high: 3 }, 'low')).toBe(1);
    expect(applyBand(2, { low: 0.5, high: 3 }, 'high')).toBe(6);
    expect(mapRange({ low: 1, mid: 2, high: 3 }, (v) => v * 10)).toEqual({ low: 10, mid: 20, high: 30 });
  });
});

describe('presets', () => {
  it('have whLow <= whPerQuery <= whHigh', () => {
    for (const p of QUERY_PRESETS) {
      expect(p.whLow).toBeLessThanOrEqual(p.whPerQuery);
      expect(p.whHigh).toBeGreaterThanOrEqual(p.whPerQuery);
    }
  });
});

describe('estimateChatRange', () => {
  it('mid equals the point estimate and the band brackets it', () => {
    const u = { queriesPerDay: 20, whPerQuery: 0.3, imagesPerDay: 2, whPerImage: 2.907, daysPerMonth: 30 };
    const r = estimateChatRange(u, { low: 0.5, high: 3 }, IMAGE_BAND);
    expect(r.kwhPerMonth.mid).toBeCloseTo(estimateChat(u).kwhPerMonth);
    expect(r.whPerDay.low).toBeCloseTo(20 * 0.15 + 2 * 1.64);
    expect(r.whPerDay.high).toBeCloseTo(20 * 0.9 + 2 * 11.41);
  });
});

describe('estimateApiRange', () => {
  const u = { activeParamsB: 70, inputTokens: 1000, outputTokens: 500, requestsPerMonth: 1000 };

  it('mid equals the point estimate', () => {
    expect(estimateApiRange(u, DEFAULT_HARDWARE).whPerRequest.mid).toBeCloseTo(estimateApi(u, DEFAULT_HARDWARE).whPerRequest);
  });

  it('keeps utilization <= 1, overhead >= 1 and PUE >= 1', () => {
    const hw = scaleHardware({ ...DEFAULT_HARDWARE, prefillUtil: 0.8, serverOverhead: 1, pue: 1 }, 'low');
    expect(hw.prefillUtil).toBe(1);
    expect(hw.serverOverhead).toBe(1);
    expect(hw.pue).toBe(1);
  });

  it('spans roughly an order of magnitude with defaults', () => {
    const r = estimateApiRange(u, DEFAULT_HARDWARE).whPerRequest;
    expect(r.low).toBeLessThan(r.mid);
    expect(r.high).toBeGreaterThan(r.mid);
    expect(r.high / r.low).toBeGreaterThan(5);
    expect(r.high / r.low).toBeLessThan(20);
  });
});

describe('estimateHouseholdRange', () => {
  it('mid equals the point estimate and brackets it', () => {
    const input = { areaId: 'tokyo', year: 2035 as const, householdKwhPerMonth: 260, dcKw: 3_500_000 };
    const r = estimateHouseholdRange(input, DEFAULT_GRID_ASSUMPTIONS, NO_MITIGATION);
    expect(r.yenPerMonth.mid).toBeCloseTo(estimateHousehold(input, DEFAULT_GRID_ASSUMPTIONS, NO_MITIGATION).yenPerMonth);
    expect(r.yenPerMonth.low).toBeLessThan(r.yenPerMonth.mid);
    expect(r.yenPerMonth.high).toBeGreaterThan(r.yenPerMonth.mid);
  });
});
