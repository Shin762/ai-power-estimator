import { COMPARISONS } from '../data/factors';
import { co2Kg, costYen } from '../lib/calc';
import { mapRange, type Range } from '../lib/range';
import type { ReportRow } from './Report';
import { fmt, fmtRange, RangeBar, Stat } from './ui';

/** Derived monthly figures shared by the chat and API tabs. */
export function monthlyFigures(kwhPerMonth: Range, co2Factor: number, yenPerKwh: number) {
  return {
    kwh: kwhPerMonth,
    kwhYear: mapRange(kwhPerMonth, (v) => v * 12),
    co2G: mapRange(kwhPerMonth, (v) => co2Kg(v, co2Factor) * 1000),
    co2KgYear: mapRange(kwhPerMonth, (v) => co2Kg(v * 12, co2Factor)),
    yen: mapRange(kwhPerMonth, (v) => costYen(v, yenPerKwh)),
    yenYear: mapRange(kwhPerMonth, (v) => costYen(v * 12, yenPerKwh)),
    ledHours: mapRange(kwhPerMonth, (v) => (v * 1000) / COMPARISONS.ledBulbW),
    phoneCharges: mapRange(kwhPerMonth, (v) => (v * 1000) / COMPARISONS.smartphoneChargeWh),
  };
}

export function monthlyReportRows(f: ReturnType<typeof monthlyFigures>): ReportRow[] {
  return [
    { label: '月間電力量', unit: 'kWh', range: f.kwh },
    { label: '年間電力量', unit: 'kWh', range: f.kwhYear },
    { label: '月間CO₂', unit: 'g', range: f.co2G },
    { label: '年間CO₂', unit: 'kg', range: f.co2KgYear },
    { label: '電気代換算（月）', unit: '円', range: f.yen, digits: 1 },
    { label: '電気代換算（年）', unit: '円', range: f.yenYear, digits: 0 },
    { label: `LED電球（${COMPARISONS.ledBulbW}W）点灯時間（月）`, unit: '時間', range: f.ledHours, digits: 1 },
    { label: 'スマートフォンのフル充電（月）', unit: '回', range: f.phoneCharges, digits: 1 },
  ];
}

/** Shared result block: monthly/yearly energy, CO2, cost and everyday comparisons, each with a low–high range. */
export function Results(props: { kwhPerMonth: Range; co2Factor: number; yenPerKwh: number }) {
  const f = monthlyFigures(props.kwhPerMonth, props.co2Factor, props.yenPerKwh);
  return (
    <>
      <RangeBar r={f.kwh} unit="kWh/月" />
      <div className="stats">
        <Stat label="月間電力量" value={fmt(f.kwh.mid)} unit="kWh" sub={`幅 ${fmtRange(f.kwh)}／年間 ${fmt(f.kwhYear.mid)} kWh`} />
        <Stat label="月間CO₂" value={fmt(f.co2G.mid)} unit="g" sub={`幅 ${fmtRange(f.co2G)}／年間 ${fmt(f.co2KgYear.mid)} kg`} />
        <Stat
          label="電気代換算（月）"
          value={fmt(f.yen.mid, 1)}
          unit="円"
          sub={`幅 ${fmtRange(f.yen, 1)}／年間 ${fmt(f.yenYear.mid, 0)} 円`}
        />
      </div>
      <p className="compare">
        月間の電力量は、LED電球（{COMPARISONS.ledBulbW}W）を約 <strong>{fmt(f.ledHours.mid, 1)} 時間</strong>（{fmtRange(f.ledHours, 1)}）
        点灯、スマートフォンを約 <strong>{fmt(f.phoneCharges.mid, 1)} 回</strong>（{fmtRange(f.phoneCharges, 1)}）
        フル充電するのと同程度です。
      </p>
    </>
  );
}
