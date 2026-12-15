import { useState } from 'react';
import { Link } from 'react-router-dom';
import { url } from '../../shared/api';
import { maintainUnits, useDemo, warrantyLabel } from '../../shared/demoStore';
import { PRICE, bookingQuote, ntd } from '../../shared/pricing';
import TopBar from './components/TopBar';
import { SEASON_DATES, atLeast } from './components/story';
import './customer.css';

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return; } catch { /* http 或舊瀏覽器改用下面的方式 */ }
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); } finally { ta.remove(); }
}

/** /app/booking 預約淡季保養（計畫書圖 5 第 2 張） */
export default function Booking() {
  const { state, actions } = useDemo();
  const booked = atLeast(state.stage, 'booked');
  const grouped = state.stage === 'grouped' || state.stage === 'visited';
  const [picked, setPicked] = useState<string | null>(state.bookingDate);
  const [copied, setCopied] = useState(false);

  const units = maintainUnits.length;
  const q = bookingQuote(units, grouped);
  const ifGrouped = bookingQuote(units, true);
  const chosen = booked ? state.bookingDate : picked;
  const left = Math.max(PRICE.groupSize - state.groupCount, 0);

  const share = async () => {
    await copyText(`${location.origin}${url('/app/join')}?d=${encodeURIComponent(state.bookingDate ?? '')}&n=${state.groupCount}`);
    setCopied(true);
  };

  return (
    <>
      <TopBar title="預約淡季保養" back="/app" />
      <main className="c-page c-stack">
        <section className="card">
          <p className="c-label">保養項目</p>
          <b style={{ fontSize: 16 }}>{maintainUnits.map(a => a.name).join('、')}（{units} 台）</b>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: 14 }}>
            清洗＋全家家電健檢；健檢合格的冷氣，保固自動延長到 {warrantyLabel(maintainUnits[0], 'visited')}
          </p>
        </section>

        <section>
          <p className="c-label" style={{ margin: '6px 2px 6px' }}>選日期（2–3 月淡季）</p>
          <div className="c-dates" role="group" aria-label="選擇保養日期">
            {SEASON_DATES.map(d => (
              <button key={d} className="c-date" aria-pressed={chosen === d} disabled={booked} onClick={() => setPicked(d)}>{d}</button>
            ))}
          </div>
        </section>

        <section className="c-group">
          <h3>揪厝邊：同社區同一天 {PRICE.groupSize} 戶，每台再折 {ntd(PRICE.groupDiscountPerUnit)}</h3>
          {!booked && <p style={{ margin: '8px 0 0', fontSize: 14 }}>確認預約後，就能分享連結給同社區的鄰居，約同一天到府。</p>}
          {booked && (
            <>
              <div className="c-dots" aria-label={`已有 ${state.groupCount} 戶，共需 ${PRICE.groupSize} 戶`}>
                {Array.from({ length: PRICE.groupSize }, (_, i) => <i key={i} className={i < state.groupCount ? 'on' : ''} />)}
                <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--teal)', marginLeft: 4, lineHeight: '8px' }}>{state.groupCount} / {PRICE.groupSize} 戶</span>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: 14 }}>
                {grouped ? `已成團！每台折 ${ntd(PRICE.groupDiscountPerUnit)} 已自動套用。` : `這天同社區已有 ${state.groupCount} 戶，再 ${left} 戶就成團`}
              </p>
              {!grouped && (
                <>
                  <button className="btn btn-ghost" style={{ borderRadius: 999, padding: '10px 18px', fontSize: 15 }} onClick={share}>
                    {copied ? '已複製揪團連結' : '分享揪團連結'}
                  </button>
                  <Link to={`/app/join?d=${encodeURIComponent(state.bookingDate ?? '')}&n=${state.groupCount}`} style={{ display: 'block', marginTop: 8, fontSize: 13, color: 'var(--teal)' }}>
                    看鄰居收到的揪團頁
                  </Link>
                </>
              )}
            </>
          )}
        </section>

        <section className="card c-price">
          <span>淡季保養＋一年保固 × {units} 台</span><span>{ntd(q.subtotal)}</span>
          {grouped
            ? <><span className="teal">揪厝邊折扣（已成團）</span><span className="teal">−{ntd(q.discount)}</span></>
            : <><span className="muted">揪厝邊折扣（成團後）</span><span className="muted">−{ntd(q.potentialDiscount)}</span></>}
          <span className="total">{grouped ? '成團後應付' : '應付'}</span><span className="total">{ntd(q.total)}</span>
          {!grouped && <span className="muted" style={{ gridColumn: '1 / -1', fontSize: 13 }}>成團後只要 {ntd(ifGrouped.total)}，折扣自動套用。</span>}
        </section>

        {!booked && (
          <button className="btn btn-primary c-cta" disabled={!picked} onClick={() => picked && actions.book(picked)}>
            {picked ? `確認預約 ${picked}` : '請先選日期'}
          </button>
        )}
        {booked && state.stage !== 'visited' && (
          <>
            <p style={{ margin: '4px 2px 0', fontSize: 14, color: 'var(--teal)', fontWeight: 600 }}>
              已預約 {state.bookingDate} 上午，技師出發前會用 LINE 通知您。
            </p>
            <Link to="/line" className="btn btn-primary c-cta">看 LINE 通知</Link>
          </>
        )}
        {state.stage === 'visited' && <Link to="/app/report" className="btn btn-primary c-cta">保養已完成，看報告</Link>}
      </main>
    </>
  );
}
