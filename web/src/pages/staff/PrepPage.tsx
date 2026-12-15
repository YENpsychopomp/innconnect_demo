import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { kbQuery, kbRecommend } from '../../shared/api';
import { useDemo, warrantyLabel } from '../../shared/demoStore';
import { ntd } from '../../shared/pricing';
import type { Appliance, Candidate, KbAnswer } from '../../shared/types';
import Citations from './components/Citations';
import FloorplanPanel from './components/FloorplanPanel';

type Household = ReturnType<typeof useDemo>['household'];
import { ASK_EXAMPLES, VISIT } from './scenario';
import './staff.css';

/** /staff 店員端事前準備頁（計畫書圖 6） */
export default function PrepPage() {
  const { state, household, appliances } = useDemo();
  const heater = appliances.find(a => a.category === VISIT.category);
  const visited = state.stage === 'visited';

  return (
    <main className="s-page">
      <p className="s-eyebrow">店員端｜事前準備（AI 只在後台使用，不在顧客面前操作）</p>
      <div className="s-head">
        <h1>{VISIT.when}｜{household.payer.name}與媽媽・{VISIT.topic}</h1>
        <span className="s-owner">負責：{VISIT.staff}｜{household.store.name}</span>
      </div>

      <div className="s-grid">
        <div className="s-col">
          <section className="s-card">
            <h2>顧客提供的資料</h2>
            <a href="#floorplan" className="s-upload-link">顧客已上傳家中影片／照片 → 看下方 3D 平面圖</a>
            <ul className="s-list">
              <li>{household.user.age} 歲{household.user.living}長輩使用（{household.user.city}）</li>
              <li>預算 {VISIT.budget.label}</li>
              {heater && <li>舊機：電{heater.name}，{heater.year} 年，{heater.bought_at_quanguo ? '全國購買' : '非全國購買'}</li>}
              {VISIT.notes.map(n => <li key={n}>{n}</li>)}
            </ul>
          </section>

          <section className="s-card">
            <h2>家的履歷 <small>{household.label}</small></h2>
            <p style={{ margin: 0 }}>{historyLine(appliances, state.stage)}</p>
            <p className="s-amber" style={{ margin: '10px 0 0' }}>換機金 {ntd(state.tradeInCredit)} 可折抵</p>
            {visited && heater?.visit_result
              ? <p className="s-note">{state.bookingDate ?? ''} 健檢：{heater.name}{heater.visit_result.replace(/^已用 \d+ 年，/, '')}</p>
              : <p className="s-note">尚無今年淡季健檢紀錄（展示時可按控制列「技師完成到府」）。</p>}
          </section>
        </div>

        <Candidates household={household} heater={heater} />
        <AskAI />
      </div>
      <div style={{ marginTop: 16 }}><FloorplanPanel /></div>
    </main>
  );
}

function Candidates({ household, heater }: { household: Household; heater?: Appliance }) {
  const [items, setItems] = useState<Candidate[] | null>(null);
  useEffect(() => {
    let alive = true;
    kbRecommend(VISIT.category, {
      household_id: household.household_id, users: household.user.living === '獨居' ? 1 : 2, age: household.user.age,
      budget_max: VISIT.budget.max, old_unit: heater ? `電${heater.name} ${heater.year}` : undefined, notes: VISIT.notes,
    }).then(r => { if (alive) setItems(r.candidates); });
    return () => { alive = false; };
  }, []);

  return (
    <section className="s-card">
      <h2>AI 整理的候選機型（店員確認後使用）</h2>
      {!items && <p className="s-loading">AI 依顧客資料比對商品表與安裝條件中</p>}
      {items && items.length === 0 && <p className="muted">找不到符合條件的機型，請問專員。</p>}
      {items?.map(c => (
        <article key={c.product_id} className="s-cand">
          <header><b>{c.name}</b><span>{ntd(c.price)}</span></header>
          <p>{c.reason}</p>
          {c.cautions.length > 0 && <p className="warn">注意：{c.cautions.join('；')}</p>}
          {c.citations.length > 0
            ? <Citations items={c.citations} compact />
            : <p className="s-cite-inline">沒有找到出處，請店員自行確認。</p>}
        </article>
      ))}
      <p className="s-note">型號與價格取自全國電子網站（2026/12/15）；理由與注意事項依原廠說明書，店員確認後才向顧客說明。</p>
    </section>
  );
}

/** 家的履歷摘要（熱水器是這次的主題，另外列） */
function historyLine(appliances: Appliance[], stage: Parameters<typeof warrantyLabel>[1]): string {
  const acs = appliances.filter(a => a.category === 'air_conditioner');
  const parts: string[] = [];
  if (acs.length) {
    const w = warrantyLabel(acs[0], stage);
    parts.push(`冷氣 ${acs.length} 台（${acs[0].year}${w ? `，保固至 ${w}` : ''}）`);
  }
  for (const a of appliances) {
    if (a.category === 'air_conditioner' || a.category === VISIT.category) continue;
    const note = stage === 'visited' && a.status === 'evaluate' ? '，建議評估換機' : '';
    parts.push(`${a.name}（${a.year}${note}）`);
  }
  return parts.join('、');
}

function AskAI() {
  const [q, setQ] = useState('');
  const [asked, setAsked] = useState('');
  const [ans, setAns] = useState<KbAnswer | null>(null);
  const [busy, setBusy] = useState(false);

  const ask = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true); setAsked(t); setAns(null);
    const r = await kbQuery(t, 'staff');
    setAns(r); setBusy(false);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); ask(q); };

  return (
    <section className="s-card">
      <h2>店員問 AI <Link to="/staff/practice" className="btn btn-ghost s-link-btn" style={{ padding: '6px 12px', fontSize: 13 }}>開始模擬練習</Link></h2>
      <div className="s-chips">
        {ASK_EXAMPLES.map(x => <button key={x} className="s-chip" onClick={() => { setQ(x); ask(x); }}>{x}</button>)}
      </div>
      <form className="s-ask" onSubmit={submit}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="輸入問題，例如：即熱式要改電嗎？" aria-label="問 AI 的問題" />
        <button className="btn btn-primary" disabled={busy || !q.trim()}>問 AI</button>
      </form>

      {busy && <p className="s-loading">查詢知識庫中</p>}
      {ans && ans.found && ans.citations.length > 0 && (
        <div className="s-answer">
          <p className="q">問：{asked}</p>
          <p className="a">{ans.answer}</p>
          <Citations items={ans.citations} />
          {ans.latency_ms > 0 && <p className="s-meta">回應時間 {(ans.latency_ms / 1000).toFixed(1)} 秒</p>}
        </div>
      )}
      {ans && (!ans.found || ans.citations.length === 0) && (
        <div className="s-unsure" role="status">
          <b>不確定，請問專員</b>
          <p>知識庫裡找不到「{asked}」的出處，AI 不自己推測。</p>
        </div>
      )}
      <p className="s-note">知識庫查不到出處時，AI 會回答「不確定，請問專員」，不自己編答案。</p>
    </section>
  );
}
