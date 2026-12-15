import { Link } from 'react-router-dom';
import { uploadUrl } from '../../shared/floorplan';
import { useDemo } from '../../shared/demoStore';
import './customer.css';

/** /app/upload（網頁版、寬版）預約到店前，顧客拍家中影片／照片上傳，做成 3D 平面圖給店員事前準備（表 6 ① 預約：上傳家中空間照片） */
export default function Upload() {
  const { household } = useDemo();
  return (
    <main className="c-wide">
      <p className="c-wide-eyebrow"><Link to="/app">← 回家電管家</Link>｜全國電子 家電管家・網頁版</p>
      <div className="c-wide-head">
        <h1>上傳家中影片或照片</h1>
        <span className="c-wide-tag">到店前先傳，{household.store.name}店員事前準備用</span>
      </div>
      <section className="c-wide-guide">
        <div><b>拍什麼</b><p>要換熱水器的話，拍浴室外牆和舊機銘牌。</p></div>
        <div><b>怎麼拍</b><p>繞房間拍一段 30–60 秒的影片效果最好，也可以上傳多張照片。</p></div>
        <div><b>之後會怎樣</b><p>自動做成住家 3D 平面圖；店員到店前先看空間、量尺寸，再幫您挑候選機型。</p></div>
      </section>
      <div className="c-wide-embed">
        <iframe src={uploadUrl()} title="住家 3D 平面圖：上傳照片或影片" allow="fullscreen" loading="lazy" />
      </div>
      <p className="muted" style={{ fontSize: 13, margin: '10px 0 0' }}>
        上傳與 3D 重建由團隊另一台主機處理（原型示意）。上傳後，店員端「事前準備」可以選這個檔案查看。
        <Link to="/staff" style={{ color: 'var(--teal)', marginLeft: 6 }}>看店員端收到的樣子 →</Link>
      </p>
    </main>
  );
}
