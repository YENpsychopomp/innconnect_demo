import { Link, useParams } from 'react-router-dom';
import { useDemo, warrantyLabel } from '../../shared/demoStore';
import { PRICE, ntd } from '../../shared/pricing';
import FridgePlug from './components/FridgePlug';
import RiceCookerPlug from './components/RiceCookerPlug';
import TopBar from './components/TopBar';
import { ageOf, applianceTag, fullDate, reportTag } from './components/story';
import './customer.css';

/** /app/appliance/:id 單台家電履歷 */
export default function ApplianceDetail() {
  const { id } = useParams();
  const { state, household, appliances } = useDemo();
  const a = appliances.find(x => x.id === id);

  if (!a) {
    return (
      <>
        <TopBar title="找不到這台家電" back="/app" />
        <main className="c-page"><Link to="/app" className="btn btn-primary c-cta">回家的履歷</Link></main>
      </>
    );
  }

  const visited = state.stage === 'visited';
  const tag = applianceTag(a, state.stage);
  const w = warrantyLabel(a, state.stage);
  const records: [string, string][] = [];
  if (visited && a.visit_result) records.push([fullDate(state.bookingDate), `${a.maintain ? '清洗＋健檢' : '健檢'}：${a.visit_result}`]);
  records.push([household.last_checkup.replace(/-/g, '/'), '淡季健檢']);
  const result = visited && a.visit_result ? reportTag(a) : null;
  const needsChange = visited && (a.status === 'replace' || a.status === 'evaluate');

  return (
    <>
      <TopBar title={a.name} sub={`${household.label}・家的履歷`} back="/app" />
      <main className="c-page c-stack">
        <section className="card c-price" style={{ rowGap: 8 }}>
          <span className="muted">購買年份</span><span>{a.year} 年（已用 {ageOf(a, household.now_year)} 年）</span>
          <span className="muted">購買通路</span><span>{a.bought_at_quanguo ? '全國電子' : '其他通路'}</span>
          <span className="muted">保固</span><span>{w ? `至 ${w}` : '無'}</span>
          <span className="muted">目前狀態</span><span><span className={`tag ${tag.cls}`}>{tag.text}</span></span>
        </section>

        {result && (
          <section className="c-result">
            <header><b>{fullDate(state.bookingDate)} 健檢結果</b><span className={`tag ${result.cls}`}>{result.text}</span></header>
            <p>{a.visit_result}{a.maintain && `；保固延長至 ${warrantyLabel(a, 'visited')}`}</p>
          </section>
        )}

        {a.plug && a.category === 'fridge' && <FridgePlug inWarranty={!!w} />}

        {!a.plug && (
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            這台沒有接智慧插座，所以沒有用電圖表（目前只有冰箱、電鍋加購插座）。
          </p>
        )}

        {a.plug && a.id === 'rice-cooker' && <RiceCookerPlug />}

        {a.plug && a.category !== 'fridge' && a.id !== 'rice-cooker' && (
          <section className="card">
            <b>智慧插座：監測中</b>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: 14 }}>
              只記錄這台家電的用電強度與異常用電，不記錄家人的作息。只判斷「比平常吃力」，不判斷是哪個零件故障，也不預測壽命。
            </p>
          </section>
        )}

        <section className="card">
          <b>保養與健檢紀錄</b>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 14 }}>
            {records.map(([d, t]) => <li key={d + t}><span className="muted">{d}</span>　{t}</li>)}
          </ul>
        </section>

        {needsChange && (
          <>
            <section className="c-credit">
              <b>換機金 {ntd(state.tradeInCredit)} 可折抵</b>
              <p>換購全國電子的新機時折抵；每台每年未用到保固累積 {ntd(PRICE.creditPerUnitPerYear)}。</p>
            </section>
            <Link to="/staff" className="btn btn-primary c-cta">預約到店看{a.name}</Link>
          </>
        )}
        {!a.maintain && !w && a.year >= household.now_year - PRICE.warrantyMaxAgeYears && (
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>使用未滿 {PRICE.warrantyMaxAgeYears} 年、健檢合格的家電，可在淡季保養時加購一年保固。</p>
        )}
      </main>
    </>
  );
}
