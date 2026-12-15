import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { url } from '../../../shared/api';

interface Day { date: string; kwh: number; duty: number; flag: boolean }
interface FridgeData {
  placeholder?: boolean;
  source: { dataset: string; house: string | number | null };
  baseline: { days: number };
  rule: { k_sigma: number; consecutive_days: number };
  days: Day[];
}

const md = (d: string) => (/^\d{4}-\d{2}-\d{2}/.test(d) ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : d);

/** 報告頁：冰箱每日用電 vs 自己過去的基準（前 N 天平均 ±kσ）。資料同冰箱頁（CONTRACT 第 10 節）。 */
export default function FridgeTrend() {
  const [d, setD] = useState<FridgeData | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => { fetch(url('/data/fridge_enertalk.json')).then(r => (r.ok ? r.json() : null)).then(setD).catch(() => {}); }, []);
  if (!d || d.days.length < 2) return null;

  const days = d.days;
  const base = days.slice(0, Math.min(d.baseline.days, days.length)).map(x => x.kwh);
  const mean = base.reduce((s, v) => s + v, 0) / base.length;
  const std = Math.sqrt(base.reduce((s, v) => s + (v - mean) ** 2, 0) / base.length);
  const k = d.rule.k_sigma, hi = mean + k * std, lo = Math.max(mean - k * std, 0);
  const vals = days.map(x => x.kwh);
  const min = Math.min(lo, ...vals), max = Math.max(hi, ...vals), pad = (max - min) * 0.1 || 0.05;
  const W = 340, H = 150, L = 36, R = 6, T = 8, B = 20, pw = W - L - R, ph = H - T - B;
  const x = (i: number) => L + (i / (days.length - 1)) * pw;
  const y = (v: number) => T + ph - ((v - (min - pad)) / (max - min + 2 * pad)) * ph;
  const path = days.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.kwh).toFixed(1)}`).join(' ');
  const recent = days.slice(-7).reduce((s, p) => s + p.kwh, 0) / Math.min(7, days.length);
  const diff = Math.round(((recent - mean) / mean) * 100);
  const flagged = days.filter(p => p.flag).length;
  const step = Math.max(1, Math.ceil(days.length / 5));

  return (
    <section className="card">
      <b>冰箱用電趨勢（智慧插座）</b>
      <p className="c-note">只有冰箱有加購智慧插座，所以報告裡只有冰箱有用電圖表；冷氣、熱水器用 220V 專用迴路，接不了插座。</p>
      <p className="muted" style={{ margin: '2px 0 8px', fontSize: 13 }}>
        每日用電 {days.length} 天；灰色帶是它自己前 {base.length} 天的平常範圍（平均 {mean.toFixed(2)} kWh ± {k}σ）
      </p>
      {d.placeholder && <p className="c-placeholder">示意資料，待替換</p>}
      <svg viewBox={`0 0 ${W} ${H}`} className="c-plot" role="img"
        aria-label={`冰箱每日用電 ${days.length} 天，近 7 天平均比基準${diff >= 0 ? '高' : '低'} ${Math.abs(diff)}%`}>
        <rect x={L} y={y(hi)} width={pw} height={Math.max(y(lo) - y(hi), 1)} className="band" />
        <line x1={L} x2={L + pw} y1={y(mean)} y2={y(mean)} className="mean" />
        <text x={L - 5} y={y(mean)} className="ax" textAnchor="end" dominantBaseline="middle">{mean.toFixed(1)}</text>
        <text x={L - 5} y={T + 4} className="ax" textAnchor="end" dominantBaseline="middle">kWh</text>
        <path d={path} className="line" />
        {days.map((p, i) => (
          <g key={p.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x={x(i) - pw / days.length / 2} y={T} width={pw / days.length} height={ph} fill="transparent" />
            {p.flag && <circle cx={x(i)} cy={y(p.kwh)} r={3.5} className="pt flag" />}
            {(i % step === 0 || i === days.length - 1) && <text x={x(i)} y={H - 5} className="ax" textAnchor="middle">{md(p.date)}</text>}
          </g>
        ))}
        {hover !== null && (() => {
          const p = days[hover]; const tx = Math.min(Math.max(x(hover) - 58, L), L + pw - 116);
          return (
            <g pointerEvents="none" className="tip">
              <line x1={x(hover)} x2={x(hover)} y1={T} y2={T + ph} stroke="#9AA19D" strokeWidth={1} />
              <rect x={tx} y={T} width={116} height={36} rx={6} />
              <text x={tx + 8} y={T + 15}>{md(p.date)}　{p.kwh.toFixed(2)} kWh</text>
              <text x={tx + 8} y={T + 29} className="sub">{p.flag ? '比平常吃力' : '在平常範圍'}</text>
            </g>
          );
        })()}
      </svg>
      <p style={{ margin: '8px 0 0', fontSize: 14 }}>
        近 7 天平均 {recent.toFixed(2)} kWh／天，比自己的基準{diff >= 0 ? '高' : '低'} {Math.abs(diff)}%
        {flagged > 0 ? `；有 ${flagged} 天連續高於平常範圍（紅點）。` : `，沒有連續 ${d.rule.consecutive_days} 天高於平常範圍的情形。`}
      </p>
      <p className="muted" style={{ fontSize: 12, margin: '6px 0 0' }}>
        只和這台冰箱自己過去的用電比，判斷「比平常吃力」，不判斷零件、不預測壽命。
        資料來源：ENERTALK 開放資料集（Shin et al., 2019）{d.source.house != null ? `第 ${d.source.house} 戶冰箱實測` : ''}，用來示範插座曲線。
        <Link to="/app/appliance/fridge" style={{ color: 'var(--teal)', marginLeft: 4 }}>看冰箱詳情</Link>
      </p>
    </section>
  );
}
