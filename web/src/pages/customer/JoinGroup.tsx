import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { maintainUnits, useDemo, warrantyLabel } from '../../shared/demoStore';
import { PRICE, bookingQuote, ntd } from '../../shared/pricing';
import TopBar from './components/TopBar';
import { DEFAULT_DATE } from './components/story';
import './customer.css';

/** /app/join 鄰居收到的揪團連結（表 6 第 1 列：預約時可邀鄰居同天預約） */
export default function JoinGroup() {
  const { state, actions, household } = useDemo();
  const [params] = useSearchParams();
  const date = params.get('d') || state.bookingDate || DEFAULT_DATE;
  const have = Number(params.get('n')) || state.groupCount || PRICE.groupSize - 1;
  const left = Math.max(PRICE.groupSize - have, 0);
  const [joined, setJoined] = useState(state.stage === 'grouped' || state.stage === 'visited');
  const per = bookingQuote(1, false).total;
  const perGrouped = bookingQuote(1, true).total;
  const two = bookingQuote(2, true);

  const join = () => {
    if (state.stage === 'booked') actions.joinGroup(); // 展示劇情：第 3 戶加入就成團
    setJoined(true);
  };

  return (
    <>
      <TopBar title="揪厝邊・淡季保養揪團" sub="全國電子 家電管家｜鄰居邀請" />
      <main className="c-page c-stack">
        <section className="c-hero">
          <p className="c-label">誰揪的</p>
          <p className="lead" style={{ marginBottom: 6 }}>
            {household.payer.name}（{household.user.nickname}家，{household.user.city}）邀請同社區的鄰居，一起預約淡季冷氣保養
          </p>
          <p style={{ margin: 0, fontSize: 14, opacity: .9 }}>由{household.store.name}安排技師，同一天到同社區各戶保養</p>
        </section>

        <section className="card">
          <p className="c-label">這是什麼活動</p>
          <p style={{ margin: 0 }}>
            淡季（2–3 月）冷氣清洗＋一年保固，每台 {ntd(per)}；技師到府時順便幫全家家電健檢。
            健檢合格的冷氣，保固延長到 {warrantyLabel(maintainUnits[0], 'visited')}。
          </p>
          <p style={{ margin: '10px 0 0', fontWeight: 700, color: 'var(--teal)' }}>
            同社區同一天 {PRICE.groupSize} 戶以上就成團，每台再折 {ntd(PRICE.groupDiscountPerUnit)}（每台 {ntd(perGrouped)}）
          </p>
        </section>

        <section className="c-group">
          <h3>哪一天：{date} 上午</h3>
          <div className="c-dots" aria-label={`已有 ${have} 戶，共需 ${PRICE.groupSize} 戶`}>
            {Array.from({ length: PRICE.groupSize }, (_, i) => <i key={i} className={i < (joined ? Math.max(have + 1, PRICE.groupSize) : have) ? 'on' : ''} />)}
            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--teal)', marginLeft: 4, lineHeight: '8px' }}>
              {joined ? Math.min(have + 1, PRICE.groupSize) : have} / {PRICE.groupSize} 戶
            </span>
          </div>
          <p style={{ margin: 0, fontSize: 14 }}>
            {joined ? '已成團！每台折扣自動套用。' : `這天同社區已有 ${have} 戶，再 ${left} 戶就成團。`}
          </p>
        </section>

        <section className="card">
          <p className="c-label">怎麼加入</p>
          <ol style={{ margin: 0, paddingLeft: 20 }}>
            <li>按下方「我要加入」，用全國電子 App 或 LINE 登入</li>
            <li>填地址（同社區才會併入這一團）和要保養的冷氣台數</li>
            <li>日期選同一天：{date}</li>
            <li>成團後折扣自動套用，例如 2 台成團價 {ntd(two.total)}</li>
          </ol>
        </section>

        {joined ? (
          <div className="card" style={{ background: 'var(--teal-soft)', color: 'var(--teal)', fontWeight: 700 }}>
            已加入 {date} 的揪團。{household.store.name}會用 LINE 通知技師到府時間。（原型示意）
          </div>
        ) : (
          <button className="btn btn-primary c-cta" onClick={join}>我要加入 {date} 揪團</button>
        )}
        <Link to="/app/booking" className="muted" style={{ fontSize: 13, textAlign: 'center' }}>回到邀請人的預約頁（展示用）</Link>
      </main>
    </>
  );
}
