import { useState } from 'react';
import { DEFAULT_HARDWARE, MODEL_PRESETS, SOURCES, type HardwareAssumptions } from '../data/factors';
import { estimateApiRange, scaleHardware } from '../lib/calc';
import { Report, type ReportData } from './Report';
import { Results, monthlyFigures, monthlyReportRows } from './Results';
import { Breakdown, NumberField, SourceLink, fmt, fmtRange } from './ui';

const hwSummary = (h: HardwareAssumptions) =>
  `prefill ${fmt(h.prefillUtil * 100, 0)}%・decode ${fmt(h.decodeUtil * 100, 0)}%・付帯係数 ${fmt(h.serverOverhead, 2)}・PUE ${fmt(h.pue, 2)}`;

export function ApiEstimator(props: { co2Factor: number; yenPerKwh: number }) {
  const [activeParamsB, setActiveParamsB] = useState(MODEL_PRESETS[1].activeParamsB);
  const [inputTokens, setInputTokens] = useState(1000);
  const [outputTokens, setOutputTokens] = useState(500);
  const [requestsPerMonth, setRequestsPerMonth] = useState(10000);
  const [hw, setHw] = useState<HardwareAssumptions>(DEFAULT_HARDWARE);

  const setHwField = (k: keyof HardwareAssumptions) => (v: number) => setHw((h) => ({ ...h, [k]: v }));
  const r = estimateApiRange({ activeParamsB, inputTokens, outputTokens, requestsPerMonth }, hw);
  const hwLow = scaleHardware(hw, 'low');
  const hwHigh = scaleHardware(hw, 'high');

  const report: ReportData = {
    title: 'AI電力試算レポート（API / トークン単位）',
    inputs: [
      ['アクティブパラメータ数', `${fmt(activeParamsB)} B`],
      ['入力トークン / リクエスト', `${fmt(inputTokens)} tok`],
      ['出力トークン / リクエスト', `${fmt(outputTokens)} tok`],
      ['月間リクエスト数', `${fmt(requestsPerMonth)} 回`],
      ['GPU', `ピーク ${fmt(hw.peakTflops)} TFLOPS・${fmt(hw.gpuWatts)} W`],
      ['利用率・付帯係数・PUE（中位）', hwSummary(hw)],
      ['CO₂排出係数', `${fmt(props.co2Factor)} kg-CO₂/kWh`],
      ['電気料金単価', `${fmt(props.yenPerKwh)} 円/kWh`],
    ],
    results: [
      { label: '1リクエストあたり電力量', unit: 'Wh', range: r.whPerRequest },
      { label: '出力1,000トークンあたり電力量', unit: 'Wh', range: r.whPer1kOutputTokens },
      ...monthlyReportRows(monthlyFigures(r.kwhPerMonth, props.co2Factor, props.yenPerKwh)),
    ],
    scenarioNotes: [
      `低位（電力が少ない側）: ${hwSummary(hwLow)}。利用率 2倍・付帯係数 0.8倍・PUE の上乗せ分 0.8倍（仮定）。`,
      `高位（電力が多い側）: ${hwSummary(hwHigh)}。利用率 0.5倍・付帯係数 1.2倍・PUE の上乗せ分 4倍（仮定）。`,
      'モデル規模・トークン数は入力値をそのまま使い、幅には含めていない。CO₂排出係数・電気料金単価も換算用の固定値。',
    ],
    notes: ['計算式: 1トークン ≈ 2 × アクティブパラメータ数 FLOPs。所要時間 = FLOPs ÷（ピーク性能 × 利用率）、電力量 = 所要時間 × GPU消費電力 × サーバー付帯係数 × PUE。'],
  };

  return (
    <>
    <section className="panel screen-only">
      <div className="inputs">
        <fieldset className="presets">
          <legend>モデル規模</legend>
          {MODEL_PRESETS.map((m) => (
            <label key={m.id} className={`chip ${activeParamsB === m.activeParamsB ? 'on' : ''}`}>
              <input
                type="radio"
                name="model"
                checked={activeParamsB === m.activeParamsB}
                onChange={() => setActiveParamsB(m.activeParamsB)}
              />
              {m.label}
            </label>
          ))}
        </fieldset>
        <div className="grid">
          <NumberField
            label="アクティブパラメータ数"
            value={activeParamsB}
            onChange={setActiveParamsB}
            unit="B"
            hint="MoE はトークンごとに使われる専門家分のみ。商用モデルの規模は非公開のため仮定値。"
          />
          <NumberField label="入力トークン / リクエスト" value={inputTokens} onChange={setInputTokens} unit="tok" step={100} />
          <NumberField label="出力トークン / リクエスト" value={outputTokens} onChange={setOutputTokens} unit="tok" step={100} />
          <NumberField label="月間リクエスト数" value={requestsPerMonth} onChange={setRequestsPerMonth} unit="回" step={1000} />
        </div>

        <details className="advanced">
          <summary>ハードウェア・データセンターの前提</summary>
          <div className="grid">
            <NumberField
              label="GPUピーク性能"
              value={hw.peakTflops}
              onChange={setHwField('peakTflops')}
              unit="TFLOPS"
              hint={<SourceLink source={SOURCES.h100} />}
            />
            <NumberField label="GPU消費電力" value={hw.gpuWatts} onChange={setHwField('gpuWatts')} unit="W" step={50} />
            <NumberField
              label="入力処理（prefill）利用率"
              value={hw.prefillUtil}
              onChange={setHwField('prefillUtil')}
              step={0.05}
              hint="仮定値。まとめて並列計算できるため高め。"
            />
            <NumberField
              label="出力生成（decode）利用率"
              value={hw.decodeUtil}
              onChange={setHwField('decodeUtil')}
              step={0.05}
              hint="仮定値。メモリ帯域律速で低くなりやすい。Epoch AI の推計も約10%を想定。"
            />
            <NumberField
              label="サーバー付帯係数"
              value={hw.serverOverhead}
              onChange={setHwField('serverOverhead')}
              step={0.1}
              hint="ホストCPU・DRAM・待機機器分。Google の内訳ではアクセラレータが全体の約58%。"
            />
            <NumberField label="PUE" value={hw.pue} onChange={setHwField('pue')} step={0.05} hint="データセンター全体の電力 ÷ IT機器の電力。" />
          </div>
          <button type="button" className="reset" onClick={() => setHw(DEFAULT_HARDWARE)}>
            前提を既定値に戻す
          </button>
        </details>
      </div>

      <div className="outputs">
        <p className="headline">
          1リクエストあたり <strong>{fmt(r.whPerRequest.mid)} Wh</strong>
          <span className="muted">
            （幅 {fmtRange(r.whPerRequest)} Wh／出力1,000トークンあたり {fmt(r.whPer1kOutputTokens.mid)} Wh）
          </span>
        </p>
        <Breakdown
          parts={[
            { label: '入力', value: r.mid.inputWh, className: 'c1' },
            { label: '出力', value: r.mid.outputWh, className: 'c2' },
          ]}
        />
        <Results kwhPerMonth={r.kwhPerMonth} co2Factor={props.co2Factor} yenPerKwh={props.yenPerKwh} />
        <p className="note">
          計算式: 1トークン ≈ 2 × アクティブパラメータ数 FLOPs。所要時間 = FLOPs ÷（ピーク性能 × 利用率）、電力量 = 所要時間 × GPU消費電力 ×
          サーバー付帯係数 × PUE。KVキャッシュ・バッチ・量子化などは考慮しない粗い推計です。
        </p>
        <p className="note">
          幅: 低位は {hwSummary(hwLow)}、高位は {hwSummary(hwHigh)} として計算（前提値に対する倍率は仮定）。
        </p>
      </div>
    </section>
    <Report data={report} />
    </>
  );
}
