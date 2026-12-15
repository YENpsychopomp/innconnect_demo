import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import productsSeed from '../../data/products.json';
import { kbQuery, url } from '../../shared/api';
import { useDemo } from '../../shared/demoStore';
import type { Citation, KbAnswer } from '../../shared/types';
import { SEASON_YEAR } from '../customer/components/story';
import { citeText } from '../staff/components/Citations';
import { VISIT } from '../staff/scenario';
import './qr.css';

interface Manual { doc_id: string; title: string; site: string; url: string; page: string }
interface Product { product_id: string; category: string; name: string; doc_ids?: string[]; manual?: Manual }

const CATEGORY_LABEL: Record<string, string> = { water_heater: '熱水器', air_conditioner: '冷氣', fridge: '冰箱' };
const COMMON = ['怎麼調溫度？', '螢幕出現 E1、E5、E6 是什麼意思？', '多久要保養一次？', '停電後設定的溫度會不會跑掉？'];
/** 查不到時推薦的相近問題（都是說明書答得出來的題目，已在知識庫評估中測過） */
const SUGGEST = [...COMMON, '外殼髒了要怎麼清？', '安全閥有滴水正常嗎？', '很久不用或停水的時候要怎麼做？',
  '保固多久？', '水壓太高怎麼辦？', '紅色的燈亮著是什麼意思？', '熱水出不來怎麼辦？', '可以用地下水或山泉水嗎？'];

const grams = (t: string) => { const s = t.replace(/[\s？?！!，,。]/g, ''); const g = new Set<string>(); for (let i = 0; i < s.length - 1; i++) g.add(s.slice(i, i + 2)); return g; };
/** 依字面相近程度挑 3 題（雙字組重疊）；都不像就給前 3 題常見操作 */
function similar(q: string): string[] {
  const a = grams(q);
  const scored = SUGGEST.filter(x => x !== q).map(x => { const b = grams(x); let n = 0; b.forEach(t => { if (a.has(t)) n++; }); return { x, n: n / Math.sqrt(b.size || 1) }; });
  const hit = scored.filter(s => s.n > 0).sort((p, q2) => q2.n - p.n).map(s => s.x);
  return [...hit, ...COMMON.filter(x => !hit.includes(x))].slice(0, 3);
}

/** 商品資料先用前端內建的，後端有更新版（真實型號）時換成後端的 */
function useProduct(id: string | undefined): Product | undefined {
  const [list, setList] = useState<Product[]>(productsSeed as Product[]);
  useEffect(() => {
    let alive = true;
    fetch(url('/api/products')).then(r => (r.ok ? r.json() : null)).then(d => { if (alive && Array.isArray(d) && d.length) setList(d); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return list.find(p => p.product_id === id);
}

/** 答案裡的 [1] 改成小小的上標，長輩讀起來不卡 */
function AnswerText({ text }: { text: string }) {
  const parts = text.split(/\[(\d+)\]/);
  return <p className="q-answer">{parts.map((p, i) => (i % 2 ? <sup key={i}>[{p}]</sup> : p))}</p>;
}

/** 出處：是這台的說明書就連到原廠 PDF 的那一頁 */
function Source({ c, n, manual }: { c: Citation; n: number; manual?: Manual }) {
  const text = `[${n}] ${citeText(c)}`;
  if (!manual || c.doc_id !== manual.doc_id) return <span>{text}</span>;
  return <a href={`${manual.url}${c.page ? `#page=${c.page}` : ''}`} target="_blank" rel="noopener noreferrer">{text}</a>;
}

function Answer({ ans, storeName, manual, asked, onAsk }: { ans: KbAnswer; storeName: string; manual?: Manual; asked?: string; onAsk?: (q: string) => void }) {
  const [notified, setNotified] = useState(false);
  const storeBtn = notified
    ? <div className="q-done">已通知{storeName}，門市會在營業時間內聯絡您。（示意）</div>
    : <button className="btn q-btn" onClick={() => setNotified(true)}>一鍵請門市聯絡我</button>;
  if (!ans.found || ans.citations.length === 0) {
    return (
      <div className="q-store" role="status">
        <b>說明書裡找不到這題</b>
        <p style={{ margin: '6px 0 0' }}>不亂回答。您是不是想問：</p>
        {onAsk && asked !== undefined && (
          <div className="q-suggest">
            {similar(asked).map(x => <button key={x} className="q-chip" onClick={() => onAsk(x)}>{x}</button>)}
          </div>
        )}
        <p style={{ margin: '12px 0 0' }}>都不是的話，按下面的按鈕，{storeName}會打電話給您。</p>
        {storeBtn}
      </div>
    );
  }
  return (
    <>
      <AnswerText text={ans.answer} />
      <p className="q-src">出處：{ans.citations.map((c, i) => <span key={i}>{i > 0 && '；'}<Source c={c} n={i + 1} manual={manual} /></span>)}</p>
      {/技師|電工|服務人員/.test(ans.answer) && <div className="q-store" style={{ marginTop: 12 }}><b>需要技師的話</b>{storeBtn}</div>}
    </>
  );
}

function Op({ q, productId, storeName, manual }: { q: string; productId: string; storeName: string; manual?: Manual }) {
  const [open, setOpen] = useState(false);
  const [ans, setAns] = useState<KbAnswer | null>(null);
  const toggle = () => {
    setOpen(o => !o);
    if (!ans) kbQuery(q, 'customer', { product_id: productId }).then(setAns);
  };
  return (
    <section className="q-op">
      <button onClick={toggle} aria-expanded={open}>{q}<span aria-hidden>{open ? '－' : '＋'}</span></button>
      {open && <div className="q-body">{ans ? <Answer ans={ans} storeName={storeName} manual={manual} /> : <p className="q-loading">查說明書中…</p>}</div>}
    </section>
  );
}

/** /qr/:productId 長輩掃新家電上的 QR 碼 */
export default function ProductHelp() {
  const { productId } = useParams();
  const { household } = useDemo();
  const product = useProduct(productId);
  const store = household.store.name;
  const [q, setQ] = useState('');
  const [asked, setAsked] = useState('');
  const [ans, setAns] = useState<KbAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  // 直接提問拿到回覆後，捲到最底下讓答案整個露出來（桌機捲手機外框內部，手機捲整頁）
  useEffect(() => {
    if (!ans) return;
    requestAnimationFrame(() => {
      const box = mainRef.current?.closest('.phone-inner') as HTMLElement | null;
      if (box && box.scrollHeight > box.clientHeight) box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
      else window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
    });
  }, [ans]);

  if (!product || !productId) {
    return (
      <main className="q-page">
        <h1 className="q-title">找不到這個產品</h1>
        <p className="q-sub">QR 碼可能貼錯了。請打電話給{store}，我們幫您查。</p>
      </main>
    );
  }

  const label = CATEGORY_LABEL[product.category] ?? '家電';
  const bought = `${SEASON_YEAR}/${VISIT.when.match(/\d+\/\d+/)?.[0] ?? ''}`;
  const ask = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    setQ(t);
    setBusy(true); setAsked(t); setAns(null);
    setAns(await kbQuery(t, 'customer', { product_id: productId }));
    setBusy(false);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); ask(q); };

  return (
    <main className="q-page" ref={mainRef}>
      <p className="q-brand">全國電子・使用教學</p>
      <p className="q-proto">團隊提案原型，非全國電子官方頁面</p>
      <h1 className="q-title">{product.name}</h1>
      <p className="q-sub">這是您 {bought} 在{store}購買的{label}</p>
      {product.manual && (
        <a className="btn btn-ghost q-manual" href={product.manual.url} target="_blank" rel="noopener noreferrer">
          看原廠說明書（{product.manual.site} PDF）
        </a>
      )}

      <h2 className="q-h2">常見操作</h2>
      {COMMON.map(x => <Op key={x} q={x} productId={productId} storeName={store} manual={product.manual} />)}

      <h2 className="q-h2">直接問問題</h2>
      <form className="q-ask" onSubmit={submit}>
        <textarea value={q} onChange={e => setQ(e.target.value)} placeholder="例如：水太燙怎麼辦？" aria-label="輸入您的問題" />
        <button className="btn btn-primary q-btn" disabled={busy || !q.trim()}>{busy ? '查詢中…' : '送出問題'}</button>
      </form>
      {ans && (
        <div className="q-card">
          <p className="muted" style={{ margin: '0 0 6px', fontSize: 16 }}>您問：{asked}</p>
          <Answer key={asked} ans={ans} storeName={store} manual={product.manual} asked={asked} onAsk={ask} />
        </div>
      )}

      <p className="q-foot">
        答案都來自這台{label}的原廠說明書{product.manual && <>（<a href={product.manual.page} target="_blank" rel="noopener noreferrer">{product.manual.site}產品頁</a>）</>}；
        查不到的問題，會轉給{store}回覆，不會亂猜。點出處可以打開說明書的那一頁。
      </p>
    </main>
  );
}
