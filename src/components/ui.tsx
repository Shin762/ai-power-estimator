import type { ReactNode } from 'react';
import type { Source } from '../data/factors';
import type { Range } from '../lib/range';

export function NumberField(props: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  unit?: string;
  step?: number;
  min?: number;
  hint?: ReactNode;
}) {
  const { label, value, onChange, unit, step = 1, min = 0, hint } = props;
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="field-input">
        <input
          type="number"
          value={Number.isFinite(value) ? value : ''}
          step={step}
          min={min}
          onChange={(e) => {
            const v = e.target.valueAsNumber;
            onChange(Number.isFinite(v) ? Math.max(min, v) : 0);
          }}
        />
        {unit && <span className="unit">{unit}</span>}
      </span>
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}

/** Range slider for a 0-1 share, shown as a percentage. */
export function ShareSlider(props: { label: string; value: number; onChange: (v: number) => void; hint?: ReactNode }) {
  const pct = Math.round(props.value * 100);
  return (
    <label className="field">
      <span className="field-label">
        {props.label} <span className="slider-value">{pct}%</span>
      </span>
      <input
        type="range"
        className="slider"
        min={0}
        max={100}
        step={5}
        value={pct}
        onChange={(e) => props.onChange(e.target.valueAsNumber / 100)}
      />
      {props.hint && <span className="hint">{props.hint}</span>}
    </label>
  );
}

export function SelectField<T extends string | number>(props: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <label className="field">
      <span className="field-label">{props.label}</span>
      <select
        value={String(props.value)}
        onChange={(e) => {
          const opt = props.options.find((o) => String(o.value) === e.target.value);
          if (opt) props.onChange(opt.value);
        }}
      >
        {props.options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Stat(props: { label: string; value: string; unit: string; sub?: string }) {
  return (
    <div className="stat">
      <div className="stat-label">{props.label}</div>
      <div className="stat-value">
        {props.value}
        <span className="stat-unit">{props.unit}</span>
      </div>
      {props.sub && <div className="stat-sub">{props.sub}</div>}
    </div>
  );
}

export function SourceLink({ source }: { source: Source }) {
  return (
    <a href={source.url} target="_blank" rel="noreferrer">
      {source.label}（{source.date}）
    </a>
  );
}

/** Horizontal stacked bar of energy parts. */
export function Breakdown({ parts }: { parts: { label: string; value: number; className: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (total <= 0) return null;
  return (
    <div className="breakdown">
      <div className="bar">
        {parts.map((p) => (
          <div key={p.label} className={`seg ${p.className}`} style={{ width: `${(p.value / total) * 100}%` }} />
        ))}
      </div>
      <ul className="legend">
        {parts.map((p) => (
          <li key={p.label}>
            <span className={`swatch ${p.className}`} />
            {p.label} {fmt(p.value)} Wh（{Math.round((p.value / total) * 100)}%）
          </li>
        ))}
      </ul>
    </div>
  );
}

export function fmt(n: number, digits?: number): string {
  if (!Number.isFinite(n)) return '—';
  const d = digits ?? (Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 10 ? 1 : Math.abs(n) >= 1 ? 2 : 3);
  return n.toLocaleString('ja-JP', { minimumFractionDigits: 0, maximumFractionDigits: d });
}

export function fmtRange(r: Range, digits?: number): string {
  return `${fmt(r.low, digits)}〜${fmt(r.high, digits)}`;
}

/** Low–high band with a marker at the central value, on a linear scale from 0 to high. */
export function RangeBar({ r, unit, digits }: { r: Range; unit: string; digits?: number }) {
  if (!(r.high > 0)) return null;
  const pct = (v: number) => `${(v / r.high) * 100}%`;
  return (
    <div className="range" aria-label={`低位 ${fmt(r.low, digits)} ${unit}、中位 ${fmt(r.mid, digits)} ${unit}、高位 ${fmt(r.high, digits)} ${unit}`}>
      <div className="range-track">
        <div className="range-band" style={{ left: pct(r.low), width: `calc(${pct(r.high)} - ${pct(r.low)})` }} />
        <div className="range-mid" style={{ left: pct(r.mid) }} />
      </div>
      <div className="range-labels">
        <span>低位 {fmt(r.low, digits)}</span>
        <span>中位 {fmt(r.mid, digits)}</span>
        <span>高位 {fmt(r.high, digits)} {unit}</span>
      </div>
    </div>
  );
}
