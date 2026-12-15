import { useState } from 'react';
import { PRICE, bookingQuote, ntd } from '../../shared/pricing';
import { DASHBOARD as D } from './dashboardData';
import './dashboard.css';

const total = D.weeks.reduce((s, w) => s + w.booked, 0);
const perWeekCap = Math.round(D.capacity / D.weeks.length);
const groupedHouseholds = D.groupsFormed * PRICE.groupSize;
const soloHouseholds = total - groupedHouseholds;
// 線上（LINE／App）成交的保養訂單，金額一律由 pricing.ts 計算
const revenue = groupedHouseholds * bookingQuote(D.unitsPerHousehold, true).total + soloHouseholds * bookingQuote(D.unitsPerHousehold, false).total;
const tradeIns = D.tradeIns.reduce((s, t) => s + t.count, 0);
const BREAK_EVEN = 0.065; // 計畫書財務試算：基準情境打平所需預約率

/** 每週預約戶數長條圖＋每週技師產能參考線（純 SVG） */
function WeeklyChart() {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = 260, L = 36, R = 96, T = 16, B = 32;
  const pw = W - L - R, ph = H - T - B;
  const max = Math.ceil(Math.max(perWeekCap, ...D.weeks.map(w => w.booked)) / 10) * 10 + 5;
  const y = (v: number) => T + ph - (v / max) * ph;
  const band = pw / D.weeks.length;
  const bw = Math.min(24, band * 0.5);
  const ticks = [0, 10, 20, 30, 40].filter(t => t <= max);

  return (
    <div className="d-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`每週新增預約戶數，共 ${total} 戶；每週技師產能約 ${perWeekCap} 戶`}>
        {ticks.map(t => (
          <g key={t}>
            <line x1={L} x2={L + pw} y1={y(t)} y2={y(t)} className="d-grid" />
            <text x={L - 8} y={y(t)} className="d-axis" textAnchor="end" dominantBaseline="middle">{t}</text>
          </g>
        ))}
        {D.weeks.map((w, i) => {
          const cx = L + band * i + band / 2;
          const top = y(w.booked), h = y(0) - top, r = Math.min(4, h);
          return (
            <g key={w.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}
              aria-label={`${w.label} 當週 ${w.booked} 戶`}>
              <rect x={L + band * i} y={T} width={band} height={ph} fill="transparent" />
              <path className={`d-bar${hover === i ? ' on' : ''}`}
                d={`M${cx - bw / 2},${y(0)} V${top + r} Q${cx - bw / 2},${top} ${cx - bw / 2 + r},${top} H${cx + bw / 2 - r} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + r} V${y(0)} Z`} />
              <text x={cx} y={H - 10} className="d-axis" textAnchor="middle">{w.label}</text>
            </g>
          );
        })}
        <line x1={L} x2={L + pw} y1={y(perWeekCap)} y2={y(perWeekCap)} className="d-ref" />
        <text x={L + pw + 6} y={y(perWeekCap) - 7} className="d-ref-label">技師產能</text>
        <text x={L + pw + 6} y={y(perWeekCap) + 9} className="d-ref-label">每週 {perWeekCap} 戶</text>
        <line x1={L} x2={L + pw} y1={y(0)} y2={y(0)} className="d-base" />
        {hover !== null && (() => {
          const w = D.weeks[hover];
          const cx = L + band * hover + band / 2;
          const tx = Math.min(Math.max(cx - 70, L), L + pw - 140);
          return (
            <g className="d-tip" pointerEvents="none">
              <rect x={tx} y={T} width={140} height={44} rx={8} />
              <text x={tx + 10} y={T + 18}>{w.label} 當週：{w.booked} 戶</text>
              <text x={tx + 10} y={T + 35} className="sub">產能剩 {Math.max(perWeekCap - w.booked, 0)} 戶</text>
            </g>
          );
        })()}
      </svg>
      <details className="d-table">
        <summary>看表格</summary>
        <table>
          <thead><tr><th>週（起始日）</th>{D.weeks.map(w => <th key={w.label}>{w.label}</th>)}<th>合計</th></tr></thead>
          <tbody>
            <tr><td>新增預約（戶）</td>{D.weeks.map(w => <td key={w.label}>{w.booked}</td>)}<td>{total}</td></tr>
            <tr><td>技師產能（戶）</td>{D.weeks.map(w => <td key={w.label}>{perWeekCap}</td>)}<td>{D.capacity}</td></tr>
          </tbody>
        </table>
      </details>
    </div>
  );
}

/** /dashboard 民族店淡季看板（寬版） */
export default function StoreDashboard() {
  const used = total / D.capacity;
  const rate = total / D.invited;
  return (
    <main className="d-page">
      <p className="d-eyebrow">門市看板｜{D.season}</p>
      <div className="d-head">
        <h1>{D.store}淡季預約與技師產能</h1>
        <span className="d-flag">示意資料，非真實營運數據</span>
      </div>

      <section className="d-tiles">
        <div className="d-tile">
          <small>淡季預約</small>
          <b>{total} 戶</b>
          <div className="d-meter" aria-hidden><i style={{ width: `${Math.min(used, 1) * 100}%` }} /></div>
          <span>技師產能 {D.capacity} 戶，已排 {Math.round(used * 100)}%</span>
        </div>
        <div className="d-tile">
          <small>預約率</small>
          <b>{(rate * 100).toFixed(1)}%</b>
          <span>邀請 {D.invited.toLocaleString('en-US')} 戶；打平需 {(BREAK_EVEN * 100).toFixed(1)}%</span>
        </div>
        <div className="d-tile">
          <small>揪厝邊成團</small>
          <b>{D.groupsFormed} 團</b>
          <span>{groupedHouseholds} 戶同社區同一天到府，占 {Math.round((groupedHouseholds / total) * 100)}%</span>
        </div>
        <div className="d-tile amber">
          <small>線上訂單計入{D.store}業績</small>
          <b>{ntd(revenue)}</b>
          <span>LINE {Math.round(D.channel.line * 100)}%・App {Math.round(D.channel.app * 100)}%（保養＋保固）</span>
        </div>
      </section>

      <div className="d-grid2">
        <section className="d-card">
          <h2>每週新增預約 vs 技師產能</h2>
          <WeeklyChart />
          <p className="d-note">技師產能取自計畫書財務試算的基準情境：淡季 {D.capacity} 戶，平均每週約 {perWeekCap} 戶。超過時延長淡季檔期或增加外包技師。</p>
        </section>
        <section className="d-card">
          <h2>健檢後到店換機</h2>
          <p className="d-big">{tradeIns} 台</p>
          <ul className="d-list">
            {D.tradeIns.map(t => <li key={t.item}><span>{t.item}</span><b>{t.count} 台</b></li>)}
          </ul>
          <h2 style={{ marginTop: 20 }}>為什麼業績要歸門市</h2>
          <p style={{ margin: 0 }}>透過 LINE 或 App 成交的保養與換機訂單，計入顧客所屬門市。門市獎金與銷售台數連動，店員才有理由主動介紹這項服務。</p>
        </section>
      </div>
    </main>
  );
}
