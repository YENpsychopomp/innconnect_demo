import { Link } from 'react-router-dom';
import { maintainUnits, useDemo, warrantyLabel } from '../../shared/demoStore';
import { PRICE, ntd } from '../../shared/pricing';
import FridgeTrend from './components/FridgeTrend';
import RiceCookerPlug from './components/RiceCookerPlug';
import TopBar from './components/TopBar';
import { ageOf, atLeast, fullDate, reportTag, shortDate } from './components/story';
import './customer.css';

/** /app/report 家電報平安報告（計畫書圖 5 第 3 張） */
export default function Report() {
  const { state, household, appliances } = useDemo();
  const store = household.store.name;

  if (state.stage !== 'visited') {
    const booked = atLeast(state.stage, 'booked');
    return (
      <>
        <TopBar title="家電報平安報告" sub={`${store}・技師到府後產生`} back="/app" />
        <main className="c-page c-stack">
          <section className="card">
            <b style={{ fontSize: 17 }}>{booked ? `技師尚未到府，預約日 ${shortDate(state.bookingDate)}` : '還沒有預約今年的淡季保養'}</b>
            <p className="muted" style={{ margin: '6px 0 0' }}>
              {booked
                ? `${household.technician.name}會在 ${state.bookingDate} 上午到府，逐台核對家的履歷，完成後報告會傳到這裡和 LINE。`
                : '預約後，技師到府保養並健檢全家家電，完成後報告會傳到這裡和 LINE。'}
            </p>
          </section>
          <p className="muted" style={{ fontSize: 13, margin: '0 2px' }}>上次健檢：{household.last_checkup.replace(/-/g, '/')}</p>
          <Link to={booked ? '/app' : '/app/booking'} className="btn btn-primary c-cta">{booked ? '回家電管家' : '預約淡季保養'}</Link>
        </main>
      </>
    );
  }

  const checked = appliances.filter(a => a.visit_result);
  const heater = appliances.find(a => a.category === 'water_heater');
  const earned = maintainUnits.length * PRICE.creditPerUnitPerYear;

  return (
    <>
      <TopBar title="家電報平安報告" sub={`${fullDate(state.bookingDate)}・${store}技師${household.technician.name}到府`} back="/app" />
      <main className="c-page c-stack">
        <section className="card" style={{ fontSize: 15 }}>
          技師留言：冷氣清洗完成，{household.user.nickname}一切都好。
          {heater && `${heater.name}已用 ${ageOf(heater, household.now_year)} 年，入冬前建議更換。`}
        </section>

        {checked.map(a => {
          const tag = reportTag(a);
          return (
            <section key={a.id} className="c-result">
              <header><b>{a.name}</b><span className={`tag ${tag.cls}`}>{tag.text}</span></header>
              <p>{a.visit_result}{a.maintain && `；保固延長至 ${warrantyLabel(a, 'visited')}`}</p>
            </section>
          );
        })}

        <FridgeTrend />
        <RiceCookerPlug compact />

        <section className="c-credit">
          <b>換機金 {ntd(state.tradeInCredit)} 可折抵</b>
          <p>
            冷氣每台每年未用到保固，累積 {ntd(PRICE.creditPerUnitPerYear)}（這次 {maintainUnits.length} 台 +{ntd(earned)}）；只能用在全國電子的新購。
          </p>
        </section>

        <Link to="/staff" className="btn btn-primary c-cta">預約到店看{heater?.name ?? '熱水器'}</Link>
        <Link to="/app/upload" className="btn btn-ghost c-cta">先拍家中影片上傳（做成 3D 平面圖）</Link>
        <p className="muted" style={{ fontSize: 12, margin: '0 2px' }}>預約後可先傳浴室外牆與舊機銘牌的影片或照片，店員到店前先看 3D 平面圖、幫您整理候選機型。</p>
      </main>
    </>
  );
}
