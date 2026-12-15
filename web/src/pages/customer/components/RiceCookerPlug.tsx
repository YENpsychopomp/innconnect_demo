import { useEffect, useState } from 'react';
import { url } from '../../../shared/api';

interface Day { date: string; kwh: number; cook_min: number; warm_h: number }
interface RiceData {
  placeholder?: boolean;
  source: { house: string | number | null };
  summary: { days: number; kwh_mean: number; cook_min_mean: number; warm_h_mean: number };
  days: Day[];
}

const md = (d: string) => (/^\d{4}-\d{2}-\d{2}/.test(d) ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : d);

/** 電鍋插座：每日用電長條圖。只顯示每天加總，不顯示幾點使用（插座只記錄家電、不記錄作息）。 */
export default function RiceCookerPlug({ compact }: { compact?: boolean }) {
  const [d, setD] = useState<RiceData | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => { fetch(url('/data/ricecooker_enertalk.json')).then(r => (r.ok ? r.json() : null)).then(setD).catch(() => {}); }, []);
  if (!d || !d.days.length) return null;

  const days = d.days, s = d.summary;
  const max = Math.max(...days.map(x => x.kwh)) * 1.1 || 1;
  const W = 340, H = compact ? 110 : 140, L = 30, R = 6, T = 8, B = 20, pw = W - L - R, ph = H - T - B;
  const band = pw / days.length, bw = Math.max(Math.min(band - 2, 8), 2);
  const y = (v: number) => T + ph - (v / max) * ph;
  const step = Math.max(1, Math.ceil(days.length / 5));

  return (
    <section className="card">
      <b>電鍋每日用電（智慧插座）</b>
      <p className="muted" style={{ margin: '2px 0 8px', fontSize: 13 }}>
        {s.days} 天平均每天 {s.kwh_mean.toFixed(2)} kWh：煮飯約 {Math.round(s.cook_min_mean)} 分鐘、保溫約 {s.warm_h_mean.toFixed(1)} 小時
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="c-plot" role="img" aria-label={`電鍋每日用電 ${s.days} 天，平均 ${s.kwh_mean.toFixed(2)} kWh`}>
        <line x1={L} x2={L + pw} y1={y(s.kwh_mean)} y2={y(s.kwh_mean)} className="mean" />
        <text x={L - 4} y={y(s.kwh_mean)} className="ax" textAnchor="end" dominantBaseline="middle">{s.kwh_mean.toFixed(1)}</text>
        <text x={L - 4} y={T + 4} className="ax" textAnchor="end" dominantBaseline="middle">kWh</text>
        {days.map((p, i) => {
          const cx = L + band * i + band / 2, top = y(p.kwh);
          return (
            <g key={p.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={L + band * i} y={T} width={band} height={ph} fill="transparent" />
              <rect x={cx - bw / 2} y={top} width={bw} height={Math.max(y(0) - top, 1)} rx={Math.min(2, bw / 2)} className={`c-bar${hover === i ? ' on' : ''}`} />
              {((i % step === 0 && days.length - 1 - i >= step / 2) || i === days.length - 1) && <text x={cx} y={H - 5} className="ax" textAnchor="middle">{md(p.date)}</text>}
            </g>
          );
        })}
        {hover !== null && (() => {
          const p = days[hover]; const cx = L + band * hover + band / 2; const tx = Math.min(Math.max(cx - 70, L), L + pw - 140);
          return (
            <g pointerEvents="none" className="tip">
              <rect x={tx} y={T} width={140} height={36} rx={6} />
              <text x={tx + 8} y={T + 15}>{md(p.date)}　{p.kwh.toFixed(2)} kWh</text>
              <text x={tx + 8} y={T + 29} className="sub">煮飯 {Math.round(p.cook_min)} 分、保溫 {p.warm_h.toFixed(1)} 小時</text>
            </g>
          );
        })()}
      </svg>
      <p className="muted" style={{ fontSize: 12, margin: '6px 0 0' }}>
        只顯示每天加總，不顯示幾點使用（插座只記錄家電，不記錄作息）。
        資料來源：ENERTALK 開放資料集（Shin et al., 2019）{d.source.house != null ? `第 ${d.source.house} 戶電鍋實測` : ''}，用來示範插座曲線。
      </p>
    </section>
  );
}
