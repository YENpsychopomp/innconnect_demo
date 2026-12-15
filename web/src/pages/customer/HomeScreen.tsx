import { useState } from 'react';
import { Link } from 'react-router-dom';
import { maintainUnits, useDemo, warrantyLabel } from '../../shared/demoStore';
import { PRICE, bookingQuote, ntd } from '../../shared/pricing';
import TopBar from './components/TopBar';
import { ageOf, applianceTag, fullDate, shortDate } from './components/story';
import './customer.css';

/** /app 家電管家首頁（計畫書圖 5 第 1 張） */
export default function HomeScreen() {
  const { state, household, appliances } = useDemo();
  const [addHint, setAddHint] = useState(false);
  const units = maintainUnits.length;
  const extended = warrantyLabel(maintainUnits[0], 'visited');

  return (
    <>
      <TopBar title="家電管家" sub={household.label} back="/" />
      <main className="c-page">
        {reminderCard()}

        <div className="c-tiles" style={{ marginTop: 10 }}>
          <Link to="/app/upload" className="c-tile"><b>到店諮詢</b><span>先傳影片</span></Link>
          <Link to="/app/report" className="c-tile">
            <b>健檢報告</b>
            <span>{state.stage === 'visited' ? fullDate(state.bookingDate) : `上次 ${household.last_checkup.replace(/-/g, '/')}`}</span>
          </Link>
          <div className="c-tile amber" aria-label="換機金"><b>換機金</b><span>{ntd(state.tradeInCredit)}</span></div>
        </div>

        <div className="c-section"><h2>家的履歷</h2><span>{appliances.length} 台家電</span></div>
        {appliances.map(a => {
          const tag = applianceTag(a, state.stage);
          return (
            <Link key={a.id} to={`/app/appliance/${a.id}`} className="c-row">
              <div>
                <b>{a.name}</b>
                <span className="sub">{a.year} 年購買・已用 {ageOf(a, household.now_year)} 年{a.plug ? '・插座監測中' : ''}</span>
              </div>
              <span className={`tag ${tag.cls}`}>{tag.text}</span>
            </Link>
          );
        })}

        <button className="c-dashed" onClick={() => setAddHint(v => !v)} aria-expanded={addHint}>＋ 拍銘牌新增家電（非全國購買也可以）</button>
        {addHint && (
          <p className="muted" style={{ fontSize: 14, margin: '8px 4px 0' }}>
            拍下家電背面的銘牌，系統帶入品牌、型號與年份，加進家的履歷；下次淡季保養時技師會一併健檢。（原型示意）
          </p>
        )}

        <p className="muted" style={{ fontSize: 12, marginTop: 20 }}>
          淡季保養每台 {ntd(PRICE.perUnit)}（清洗＋一年保固）；同社區同一天 {PRICE.groupSize} 戶成團，每台再折 {ntd(PRICE.groupDiscountPerUnit)}。
          健檢合格且未滿 {PRICE.warrantyMaxAgeYears} 年的冷氣保固延至 {extended}；一年沒用到保固，每台累積換機金 {ntd(PRICE.creditPerUnitPerYear)}。
          {units > 0 && state.stage === 'reminder' && ` 這次 ${units} 台成團後 ${ntd(bookingQuote(units, true).total)}。`}
        </p>
      </main>
    </>
  );

  function reminderCard() {
    const date = shortDate(state.bookingDate);
    const left = Math.max(PRICE.groupSize - state.groupCount, 0);
    switch (state.stage) {
      case 'reminder':
        return (
          <section className="c-hero">
            <p className="c-label">本季提醒</p>
            <p className="lead">{units} 台冷氣該做淡季保養了，3 月 31 日前預約享淡季價，保固再延一年</p>
            <Link to="/app/booking" className="c-pill">預約保養</Link>
          </section>
        );
      case 'booked':
        return (
          <section className="c-hero">
            <p className="c-label">已預約</p>
            <p className="lead">{date} 淡季保養已預約。揪厝邊 {state.groupCount}/{PRICE.groupSize} 戶，再 {left} 戶就成團</p>
            <Link to="/app/booking" className="c-pill">查看預約</Link>
          </section>
        );
      case 'grouped':
        return (
          <section className="c-hero">
            <p className="c-label">揪厝邊成團</p>
            <p className="lead">{date} 技師到府，同社區 {state.groupCount} 戶成團，每台折 {ntd(PRICE.groupDiscountPerUnit)} 已套用</p>
            <Link to="/app/booking" className="c-pill">查看預約</Link>
          </section>
        );
      case 'visited':
        return (
          <section className="c-hero">
            <p className="c-label">報告已送達</p>
            <p className="lead">{date} 技師已到府完成保養，{units} 台冷氣健檢合格，保固延至 {extended}</p>
            <Link to="/app/report" className="c-pill">看報告</Link>
          </section>
        );
    }
  }
}
