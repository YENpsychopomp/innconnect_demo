import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { maintainUnits, useDemo, warrantyLabel } from '../../shared/demoStore';
import { PRICE, ntd } from '../../shared/pricing';
import { ageOf, atLeast, shortDate } from '../customer/components/story';
import '../customer/customer.css';

/** /line LINE 官方帳號模擬（計畫書圖 5 第 4 張）。訊息依 stage 逐步出現。 */
export default function LineChat() {
  const { state, household, appliances } = useDemo();
  const endRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  // 新訊息出現時捲到最下面：桌機捲手機外框內部，手機捲整頁（不要動到外層頁面）
  useEffect(() => {
    const behavior: ScrollBehavior = first.current ? 'auto' : 'smooth';
    first.current = false;
    const box = endRef.current?.closest('.phone-inner') as HTMLElement | null;
    if (box && box.scrollHeight > box.clientHeight) box.scrollTo({ top: box.scrollHeight, behavior });
    else window.scrollTo({ top: document.documentElement.scrollHeight, behavior });
  }, [state.stage]);

  const units = maintainUnits.length;
  const acAge = ageOf(maintainUnits[0], household.now_year);
  const heater = appliances.find(a => a.category === 'water_heater');
  const date = state.bookingDate ?? '2/28（六）';
  const city = household.user.city;

  return (
    <div className="c-line">
      <header className="c-line-head">
        <h1>家電管家（官方帳號示意）</h1>
        <p>服務通知與促銷分開發送，服務通知不放廣告</p>
      </header>

      <div className="c-msgs">
        <span className="c-chip">2 月 10 日</span>
        <div className="c-msg c-flex">
          <div className="bar">重要通知｜保養提醒</div>
          <div className="body">
            <p>媽媽家（{city}）的 {units} 台冷氣已使用 {acAge} 年，夏天前建議清洗。3/31 前預約淡季保養，健檢合格保固再延一年。</p>
            <Link to="/app/booking" className="btn btn-primary">{atLeast(state.stage, 'booked') ? '查看預約' : '預約保養'}</Link>
          </div>
        </div>

        {atLeast(state.stage, 'booked') && (
          <div className="c-msg c-enter">
            <div className="title">預約確認</div>
            <p>{date}上午｜{maintainUnits.map(a => a.name).join('、')}</p>
            <p>揪厝邊：同社區已有 {PRICE.groupSize - 1} 戶，再 1 戶就成團</p>
          </div>
        )}

        {atLeast(state.stage, 'grouped') && (
          <>
            <span className="c-chip">2 月 18 日</span>
            <div className="c-msg c-enter">
              <p><b style={{ color: 'var(--teal)' }}>揪厝邊成團！</b>同社區第 {PRICE.groupSize} 戶加入，每台折 {ntd(PRICE.groupDiscountPerUnit)}，已自動套用。</p>
            </div>
          </>
        )}

        {state.stage === 'visited' && (
          <>
            <span className="c-chip">{shortDate(date).replace('/', ' 月 ')} 日</span>
            <div className="c-msg c-enter">
              <p>技師{household.technician.name}已出發，預計 10:30 抵達媽媽家。</p>
            </div>
            <div className="c-msg c-flex c-enter">
              <div className="bar">重要通知｜家電報平安報告</div>
              <div className="body">
                <p>冷氣 {units} 台：清洗完成、健檢合格，保固延至 {warrantyLabel(maintainUnits[0], 'visited')}</p>
                {heater && <p>{heater.name}：已用 {ageOf(heater, household.now_year)} 年，建議入冬前更換</p>}
                <p>換機金：{ntd(state.tradeInCredit)} 可折抵</p>
                <p className="muted" style={{ fontSize: 13 }}>技師留言：{household.user.nickname}一切都好。</p>
                <Link to="/app/report" className="btn btn-primary">看完整報告</Link>
              </div>
            </div>
          </>
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}
