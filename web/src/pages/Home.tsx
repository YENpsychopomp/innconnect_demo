import { Link } from 'react-router-dom';

const ROLES: [string, string, string][] = [
  ['/line', '子女・LINE 通知', '從淡季保養提醒開始，走一次預約、揪厝邊、到府健檢的流程'],
  ['/app', '子女・App 家電管家', '家的履歷、預約保養、家電報平安報告、換機金'],
  ['/app/upload', '子女・上傳家中影片', '到店前拍家中影片或照片上傳，自動做成住家 3D 平面圖'],
  ['/staff', '店員端', '顧客到店前的事前準備（選顧客上傳的 3D 平面圖），與 AI 扮演顧客的模擬練習'],
  ['/qr/wh-b-15g', '長輩・產品 QR 碼', '掃描新家電上的 QR 碼，看圖文教學、直接提問'],
  ['/dashboard', '門市看板', '民族店淡季預約量、技師產能與業績歸屬'],
];

export default function Home() {
  return (
    <main style={{ maxWidth: 760, margin: '0 auto', padding: '56px 24px 120px' }}>
      <p className="muted" style={{ margin: 0 }}>2026 InnoConnect+｜五甲少年轉大人</p>
      <h1 style={{ fontSize: 34, margin: '8px 0 4px' }}>揪厝邊・家電報平安</h1>
      <p className="muted" style={{ marginTop: 0, lineHeight: 1.6 }}>
        全國電子 App「家電管家」模組與 LINE 通知的可點擊原型。請選擇要體驗的身分；底部控制列可推進劇情或重置。
      </p>
      <ol style={{ listStyle: 'none', padding: 0, marginTop: 32, borderTop: '1px solid var(--line)' }}>
        {ROLES.map(([to, title, desc], i) => (
          <li key={to} style={{ borderBottom: '1px solid var(--line)' }}>
            <Link to={to} style={{ display: 'grid', gridTemplateColumns: '40px 1fr', padding: '18px 0', textDecoration: 'none' }}>
              <span className="muted">{String(i + 1).padStart(2, '0')}</span>
              <span><strong style={{ fontSize: 18 }}>{title}</strong><br /><span className="muted">{desc}</span></span>
            </Link>
          </li>
        ))}
      </ol>
    </main>
  );
}
