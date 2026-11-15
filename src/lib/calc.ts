import type { HardwareAssumptions } from '../data/factors';
import { applyBand, range, type Band, type Range, type Scenario } from './range';

const J_PER_WH = 3600;

export interface ChatUsage {
  queriesPerDay: number;
  whPerQuery: number;
  imagesPerDay: number;
  whPerImage: number;
  daysPerMonth: number;
}

export interface EnergyTotals {
  whPerDay: number;
  kwhPerMonth: number;
  kwhPerYear: number;
}

export function estimateChat(u: ChatUsage): EnergyTotals & { textWhPerDay: number; imageWhPerDay: number } {
  const textWhPerDay = u.queriesPerDay * u.whPerQuery;
  const imageWhPerDay = u.imagesPerDay * u.whPerImage;
  const whPerDay = textWhPerDay + imageWhPerDay;
  const kwhPerMonth = (whPerDay * u.daysPerMonth) / 1000;
  return { textWhPerDay, imageWhPerDay, whPerDay, kwhPerMonth, kwhPerYear: kwhPerMonth * 12 };
}

/** Chat estimate for each scenario: per-query and per-image energy are scaled by their bands. */
export function estimateChatRange(u: ChatUsage, queryBand: Band, imageBand: Band) {
  const at = (s: Scenario) =>
    estimateChat({ ...u, whPerQuery: applyBand(u.whPerQuery, queryBand, s), whPerImage: applyBand(u.whPerImage, imageBand, s) });
  return {
    mid: at('mid'),
    whPerDay: range((s) => at(s).whPerDay),
    kwhPerMonth: range((s) => at(s).kwhPerMonth),
  };
}

/**
 * Energy (Wh) to process `tokens` tokens on a model with `activeParamsB`
 * billion active parameters, assuming ~2 FLOPs per active parameter per token.
 */
export function tokenEnergyWh(
  tokens: number,
  activeParamsB: number,
  util: number,
  hw: HardwareAssumptions,
): number {
  if (tokens <= 0 || util <= 0 || hw.peakTflops <= 0) return 0;
  const flops = 2 * activeParamsB * 1e9 * tokens;
  const seconds = flops / (hw.peakTflops * 1e12 * util);
  const joules = seconds * hw.gpuWatts * hw.serverOverhead * hw.pue;
  return joules / J_PER_WH;
}

export interface ApiUsage {
  activeParamsB: number;
  inputTokens: number;
  outputTokens: number;
  requestsPerMonth: number;
}

export function estimateApi(u: ApiUsage, hw: HardwareAssumptions) {
  const inputWh = tokenEnergyWh(u.inputTokens, u.activeParamsB, hw.prefillUtil, hw);
  const outputWh = tokenEnergyWh(u.outputTokens, u.activeParamsB, hw.decodeUtil, hw);
  const whPerRequest = inputWh + outputWh;
  const kwhPerMonth = (whPerRequest * u.requestsPerMonth) / 1000;
  return {
    inputWh,
    outputWh,
    whPerRequest,
    whPer1kOutputTokens: tokenEnergyWh(1000, u.activeParamsB, hw.decodeUtil, hw),
    kwhPerMonth,
    kwhPerYear: kwhPerMonth * 12,
  };
}

/**
 * Hardware assumptions for a scenario, derived from the user's central values.
 * low energy: utilization ×2, server overhead ×0.8, PUE overhead (PUE−1) ×0.8.
 * high energy: utilization ×0.5, server overhead ×1.2, PUE overhead ×4.
 * These multipliers are assumptions, not sourced figures.
 */
export function scaleHardware(hw: HardwareAssumptions, s: Scenario): HardwareAssumptions {
  if (s === 'mid') return hw;
  const lo = s === 'low';
  return {
    ...hw,
    prefillUtil: Math.min(1, hw.prefillUtil * (lo ? 2 : 0.5)),
    decodeUtil: Math.min(1, hw.decodeUtil * (lo ? 2 : 0.5)),
    serverOverhead: Math.max(1, hw.serverOverhead * (lo ? 0.8 : 1.2)),
    pue: 1 + Math.max(0, hw.pue - 1) * (lo ? 0.8 : 4),
  };
}

export function estimateApiRange(u: ApiUsage, hw: HardwareAssumptions) {
  const at = (s: Scenario) => estimateApi(u, scaleHardware(hw, s));
  return {
    mid: at('mid'),
    whPerRequest: range((s) => at(s).whPerRequest),
    whPer1kOutputTokens: range((s) => at(s).whPer1kOutputTokens),
    kwhPerMonth: range((s) => at(s).kwhPerMonth),
  };
}

export const co2Kg = (kwh: number, kgPerKwh: number) => kwh * kgPerKwh;
export const costYen = (kwh: number, yenPerKwh: number) => kwh * yenPerKwh;

export type { Range };
