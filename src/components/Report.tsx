import type { Range } from '../lib/range';
import { fmt } from './ui';

export interface ReportRow {
  label: string;
  unit: string;
  range: Range;
  digits?: number;
}

export interface ReportData {
  title: string;
  inputs: [label: string, value: string][];
  results: ReportRow[];
  /** What the low / high scenarios assume. */
  scenarioNotes: string[];
  notes?: string[];
}

/** Print-only report. Hidden on screen; shown when the page is printed / saved as PDF. */
export function Report({ data }: { data: ReportData }) {
  const created = new Date().toLocaleString('ja-JP', { dateStyle: 'long', timeStyle: 'short' });
  return (
    <section className="report print-only">
      <h2>{data.title}</h2>
      <p className="report-meta">作成日時: {created}</p>

      <h3>入力条件</h3>
      <table>
        <tbody>
          {data.inputs.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>試算結果</h3>
      <table className="report-results">
        <thead>
          <tr>
            <th scope="col">項目</th>
            <th scope="col">低位</th>
            <th scope="col">中位</th>
            <th scope="col">高位</th>
            <th scope="col">単位</th>
          </tr>
        </thead>
        <tbody>
          {data.results.map((r) => (
            <tr key={r.label}>
              <th scope="row">{r.label}</th>
              <td>{fmt(r.range.low, r.digits)}</td>
              <td className="mid">{fmt(r.range.mid, r.digits)}</td>
              <td>{fmt(r.range.high, r.digits)}</td>
              <td>{r.unit}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>幅の前提</h3>
      <ul>
        {data.scenarioNotes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      {data.notes && data.notes.length > 0 && (
        <>
          <h3>補足</h3>
          <ul>
            {data.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
