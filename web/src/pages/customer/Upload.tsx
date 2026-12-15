import { Link } from 'react-router-dom';
import { uploadUrl } from '../../shared/floorplan';
import { useDemo } from '../../shared/demoStore';
import TopBar from './components/TopBar';
import './customer.css';

/** /app/upload 預約到店前，顧客拍家中影片／照片上傳，系統做成 3D 平面圖給店員事前準備（表 6 ① 預約：上傳家中空間照片） */
export default function Upload() {
  const { household } = useDemo();
  return (
    <>
      <TopBar title="上傳家中影片或照片" sub={`到店前先傳，${household.store.name}店員事前準備用`} back="/app" />
      <main className="c-page c-stack">
        <section className="card" style={{ fontSize: 14 }}>
          <b style={{ fontSize: 15 }}>拍什麼</b>
          <p style={{ margin: '4px 0 0' }}>
            要換熱水器的話，拍浴室外牆和舊機銘牌；繞房間拍一段 30–60 秒的影片效果最好。上傳後會自動做成住家 3D 平面圖，店員到店前先看空間、量尺寸，再幫您挑候選機型。
          </p>
        </section>
        <div className="c-embed">
          <iframe src={uploadUrl()} title="住家 3D 平面圖：上傳照片或影片" allow="fullscreen" loading="lazy" />
        </div>
        <p className="muted" style={{ fontSize: 12, margin: 0 }}>
          上傳與 3D 重建由團隊另一台主機處理（原型示意）。上傳後店員端「事前準備」可以選這個檔案查看。
        </p>
        <Link to="/staff" className="btn btn-ghost c-cta">看店員端收到的樣子</Link>
      </main>
    </>
  );
}
