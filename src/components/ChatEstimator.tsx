import { useState } from 'react';
import { CUSTOM_QUERY_BAND, IMAGE_BAND, IMAGE_WH, QUERY_PRESETS, SOURCES } from '../data/factors';
import { estimateChatRange } from '../lib/calc';
import { Report, type ReportData } from './Report';
import { Results, monthlyFigures, monthlyReportRows } from './Results';
import { Breakdown, NumberField, SourceLink, fmt, fmtRange } from './ui';

export function ChatEstimator(props: { co2Factor: number; yenPerKwh: number }) {
  const [presetId, setPresetId] = useState(QUERY_PRESETS[0].id);
  const [customWh, setCustomWh] = useState(QUERY_PRESETS[0].whPerQuery);
  const [queriesPerDay, setQueriesPerDay] = useState(20);
  const [imagesPerDay, setImagesPerDay] = useState(0);
  const [whPerImage, setWhPerImage] = useState(IMAGE_WH);
  const [daysPerMonth, setDaysPerMonth] = useState(30);

  const preset = QUERY_PRESETS.find((p) => p.id === presetId);
  const whPerQuery = preset ? preset.whPerQuery : customWh;
  const queryBand = preset
    ? { low: preset.whLow / preset.whPerQuery, high: preset.whHigh / preset.whPerQuery }
    : CUSTOM_QUERY_BAND;
  const r = estimateChatRange({ queriesPerDay, whPerQuery, imagesPerDay, whPerImage, daysPerMonth }, queryBand, IMAGE_BAND);

  const queryRangeText = `${fmt(whPerQuery * queryBand.low)}〜${fmt(whPerQuery * queryBand.high)} Wh`;
  const imageRangeText = `${fmt(whPerImage * IMAGE_BAND.low)}〜${fmt(whPerImage * IMAGE_BAND.high)} Wh`;

  const report: ReportData = {
    title: 'AI電力試算レポート（個人のチャット利用）',
    inputs: [
      ['1回あたりの電力量（テキスト）', `${preset ? preset.label : 'カスタム'}：中位 ${fmt(whPerQuery)} Wh（幅 ${queryRangeText}）`],
      ['1日のテキスト質問回数', `${fmt(queriesPerDay)} 回`],
      ['1日の画像生成枚数', `${fmt(imagesPerDay)} 枚`],
      ['画像1枚あたりの電力量', `中位 ${fmt(whPerImage)} Wh（幅 ${imageRangeText}）`],
      ['月あたり利用日数', `${fmt(daysPerMonth)} 日`],
      ['CO₂排出係数', `${fmt(props.co2Factor)} kg-CO₂/kWh`],
      ['電気料金単価', `${fmt(props.yenPerKwh)} 円/kWh`],
    ],
    results: [{ label: '1日あたり電力量', unit: 'Wh', range: r.whPerDay }, ...monthlyReportRows(monthlyFigures(r.kwhPerMonth, props.co2Factor, props.yenPerKwh))],
    scenarioNotes: [
      `テキスト1回あたり: ${preset ? preset.rangeNote : '低位 0.5倍・高位 3倍（仮定）。'}`,
      '画像1枚あたり: 低位は SDXL を標準サイズに揃えた計測（1.64 Wh）、高位は既定設定での計測（11.41 Wh）の比率を中位に掛けたもの。',
      'CO₂排出係数・電気料金単価は換算用の固定値で、幅には含めていない。',
    ],
    notes: [preset?.note ?? 'ユーザー入力値。'],
  };

  return (
    <>
      <section className="panel screen-only">
        <div className="inputs">
          <fieldset className="presets">
            <legend>1回あたりの電力量（テキスト）</legend>
            {QUERY_PRESETS.map((p) => (
              <label key={p.id} className={`chip ${presetId === p.id ? 'on' : ''}`}>
                <input type="radio" name="preset" checked={presetId === p.id} onChange={() => setPresetId(p.id)} />
                {p.label}
              </label>
            ))}
            <label className={`chip ${presetId === 'custom' ? 'on' : ''}`}>
              <input type="radio" name="preset" checked={presetId === 'custom'} onChange={() => setPresetId('custom')} />
              カスタム
            </label>
          </fieldset>
          {preset ? (
            <p className="note">
              {preset.note}
              <br />
              幅: {queryRangeText}。{preset.rangeNote}
              {preset.source && (
                <>
                  <br />
                  出典: <SourceLink source={preset.source} />
                </>
              )}
            </p>
          ) : (
            <NumberField
              label="1回あたりの電力量"
              value={customWh}
              onChange={setCustomWh}
              unit="Wh"
              step={0.01}
              hint={`幅は低位 0.5倍・高位 3倍（仮定）: ${queryRangeText}`}
            />
          )}

          <div className="grid">
            <NumberField label="1日のテキスト質問回数" value={queriesPerDay} onChange={setQueriesPerDay} unit="回/日" />
            <NumberField label="1日の画像生成枚数" value={imagesPerDay} onChange={setImagesPerDay} unit="枚/日" />
            <NumberField
              label="画像1枚あたりの電力量"
              value={whPerImage}
              onChange={setWhPerImage}
              unit="Wh"
              step={0.1}
              hint={
                <>
                  既定値は 88 モデル平均 2.907 kWh/1000枚。幅 {imageRangeText}（SDXL の計測条件による差）。出典: <SourceLink source={SOURCES.luccioni} />
                  、<SourceLink source={SOURCES.aiEnergyScore} />
                </>
              }
            />
            <NumberField label="月あたり利用日数" value={daysPerMonth} onChange={setDaysPerMonth} unit="日" />
          </div>
        </div>

        <div className="outputs">
          <p className="headline">
            1日あたり <strong>{fmt(r.whPerDay.mid)} Wh</strong>
            <span className="muted">（幅 {fmtRange(r.whPerDay)} Wh）</span>
          </p>
          <Breakdown
            parts={[
              { label: 'テキスト', value: r.mid.textWhPerDay, className: 'c1' },
              { label: '画像', value: r.mid.imageWhPerDay, className: 'c2' },
            ]}
          />
          <Results kwhPerMonth={r.kwhPerMonth} co2Factor={props.co2Factor} yenPerKwh={props.yenPerKwh} />
        </div>
      </section>
      <Report data={report} />
    </>
  );
}
