import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { url } from '../../../shared/api';

// 格式見 CONTRACT.md 第 10 節（欄位名稱不可改）
interface Day { date: string; kwh: number; duty: number; flag: boolean }
interface FridgeData {
  placeholder?: boolean;
  source: { dataset: string; house: string | number | null; appliance?: string; citation?: string };
  fridge_type: 'fixed_speed' | 'inverter';
  metric: 'duty' | 'kwh';
  baseline: { method: string; days: number; mean: number; std: number };
  rule: { k_sigma: number; consecutive_days: number };
  days: Day[];
}
interface Validation { placeholder?: boolean; recall: number | null; false_alarms_per_month: number | null; tested_on: unknown[] }

const md = (d: string) => (/^\d{4}-\d{2}-\d{2}/.test(d) ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : d);
const fmt = (m: FridgeData['metric'], v: number) => (m === 'duty' ? `${Math.round(v * 100)}%` : `${v.toFixed(2)} kWh`);

/** 冰箱插座：每日運轉比例（定頻）或每日用電（變頻）＋基準 ±kσ 範圍；flag 的日子標警示色 */
export default function FridgePlug({ inWarranty }: { inWarranty: boolean }) {
  const [d, setD] = useState<FridgeData | null>(null);
  const [v, setV] = useState<Validation | null>(null);
  const [err, setErr] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    fetch(url('/data/fridge_enertalk.json')).then(r => (r.ok ? r.json() : Promise.reject())).then(setD).catch(() => setErr(true));
    fetch(url('/data/refit_validation.json')).then(r => (r.ok ? r.json() : null)).then(setV).catch(() => {});
  }, []);

  if (err) return <section className="card"><b>智慧插座資料</b><p className="muted" style={{ margin: '4px 0 0' }}>資料讀取失敗。</p></section>;
  if (!d) return <section className="card"><p className="muted" style={{ margin: 0 }}>讀取插座資料中…</p></section>;

  const m = d.metric;
  const vals = d.days.map(x => x[m]);
  const { mean, std } = d.baseline;
  const k = d.rule.k_sigma;
  const lo = mean - k * std, hi = mean + k * std;
  const min = Math.min(lo, ...vals), max = Math.max(hi, ...vals);
  const pad = (max - min) * 0.12 || 0.01;
  const W = 340, H = 170, L = 40, R = 8, T = 10, B = 24;
  const pw = W - L - R, ph = H - T - B;
  const x = (i: number) => L + (d.days.length === 1 ? pw / 2 : (i / (d.days.length - 1)) * pw);
  const y = (val: number) => T + ph - ((val - (min - pad)) / (max - min + 2 * pad)) * ph;
  const last = d.days[d.days.length - 1];
  const flagged = d.days.filter(x => x.flag).length;
  const labelEvery = Math.max(1, Math.ceil(d.days.length / 6));
  const path = d.days.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[m]).toFixed(1)}`).join(' ');
  const metricName = m === 'duty' ? '每日壓縮機運轉比例' : '每日用電量';
  const validated = v && !v.placeholder && v.recall !== null;

  return (
    <section className="card">
      <b>智慧插座：{metricName}</b>
      <p className="c-note">這台冰箱有加購智慧插座，所以看得到用電圖表；家裡其他家電沒有接插座，不會顯示。</p>
      <p className="muted" style={{ margin: '2px 0 8px', fontSize: 13 }}>
        {d.fridge_type === 'inverter' ? '變頻冰箱看每日用電量' : '定頻冰箱看運轉時間比例'}；灰色帶是過去 {d.baseline.days} 天的平常範圍（平均 ± {k} 個標準差）
      </p>
      {d.placeholder && <p className="c-placeholder">示意資料，待替換</p>}

      {!last?.flag && (
        <p className="c-ok" role="status">
          {flagged === 0
            ? `這 ${d.days.length} 天沒有連續 ${d.rule.consecutive_days} 天高於平常範圍（比平常吃力），不需要提醒。`
            : `最近幾天在平常範圍內；先前有 ${flagged} 天連續偏高（紅點）。`}
        </p>
      )}
      {last?.flag && (
        <div className="c-alert" role="status">
          <b>⚠ 冰箱這幾天比平常吃力</b>
          <p>建議安排檢查{inWarranty ? '（保固內）' : ''}。連續 {d.rule.consecutive_days} 天超出平常範圍才提醒。</p>
          <Link to="/app/booking" className="btn btn-primary c-cta" style={{ marginTop: 10 }}>預約技師</Link>
        </div>
      )}

      <svg viewBox={`0 0 ${W} ${H}`} className="c-plot" role="img" aria-label={`${metricName}，共 ${d.days.length} 天，${flagged} 天超出平常範圍`}>
        <rect x={L} y={y(hi)} width={pw} height={Math.max(y(lo) - y(hi), 1)} className="band" />
        <line x1={L} x2={L + pw} y1={y(mean)} y2={y(mean)} className="mean" />
        <text x={L - 6} y={y(mean)} className="ax" textAnchor="end" dominantBaseline="middle">{fmt(m, mean)}</text>
        <text x={L - 6} y={y(hi)} className="ax" textAnchor="end" dominantBaseline="middle">{fmt(m, hi)}</text>
        <path d={path} className="line" />
        {d.days.map((p, i) => (
          <g key={p.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} tabIndex={0} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
            aria-label={`${p.date}：${fmt(m, p[m])}${p.flag ? '，比平常吃力' : ''}`}>
            <rect x={x(i) - pw / d.days.length / 2} y={T} width={pw / d.days.length} height={ph} fill="transparent" />
            {(p.flag || hover === i || d.days.length <= 31) && <circle cx={x(i)} cy={y(p[m])} r={p.flag ? 4.5 : 3} className={p.flag ? 'pt flag' : 'pt'} />}
            {(i % labelEvery === 0 || i === d.days.length - 1) && <text x={x(i)} y={H - 6} className="ax" textAnchor="middle">{md(p.date)}</text>}
          </g>
        ))}
        {hover !== null && (() => {
          const p = d.days[hover]; const tx = Math.min(Math.max(x(hover) - 62, L), L + pw - 124);
          return (
            <g pointerEvents="none" className="tip">
              <rect x={tx} y={T} width={124} height={40} rx={6} />
              <text x={tx + 8} y={T + 16}>{md(p.date)}　{fmt(m, p[m])}</text>
              <text x={tx + 8} y={T + 32} className="sub">{p.flag ? '比平常吃力' : '在平常範圍'}</text>
            </g>
          );
        })()}
      </svg>
      <p className="c-legend"><i className="dot" /> 每日數值　<i className="dot flag" /> 比平常吃力（連續 {d.rule.consecutive_days} 天超過 +{k}σ）</p>

      <details className="c-table">
        <summary>看表格</summary>
        <table>
          <thead><tr><th>日期</th><th>運轉比例</th><th>用電</th><th>判讀</th></tr></thead>
          <tbody>{d.days.map(p => <tr key={p.date}><td>{p.date}</td><td>{Math.round(p.duty * 100)}%</td><td>{p.kwh.toFixed(2)}</td><td>{p.flag ? '吃力' : ''}</td></tr>)}</tbody>
        </table>
      </details>

      <p className="muted" style={{ fontSize: 12, margin: '10px 0 0', lineHeight: 1.5 }}>
        只判斷「比平常吃力」，不判斷是哪個零件故障，也不預測壽命。
        資料來源：ENERTALK 開放資料集（Shin et al., 2019）{d.source.house != null ? `第 ${d.source.house} 戶冰箱實測` : ''}，用來示範插座曲線。
        {validated && `判讀規則驗證：REFIT（Murray et al., 2017）與異常標註子集（Rashid et al., ICASSP 2019），命中率 ${Math.round((v!.recall as number) * 100)}%、每月誤報 ${v!.false_alarms_per_month} 次。`}
      </p>
    </section>
  );
}
