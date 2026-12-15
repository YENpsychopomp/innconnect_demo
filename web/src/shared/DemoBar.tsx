import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useDemo } from './demoStore';

const PAGES: [string, string][] = [
  ['/line', 'LINE'], ['/app', 'App'], ['/app/report', '報告'], ['/app/upload', '上傳影片'], ['/staff', '店員端'],
  ['/staff/practice', '練習'], ['/qr/wh-b-15g', 'QR'], ['/dashboard', '看板'],
];

/** 展示者用的控制列：跳頁、推進劇情、重置。評審操作時可按「隱藏」。 */
export default function DemoBar() {
  const { state, actions } = useDemo();
  const loc = useLocation();
  const [hidden, setHidden] = useState(false);
  if (new URLSearchParams(loc.search).has('clean')) return null; // ?clean=1：截圖時不顯示控制列
  if (hidden) return <button className="demobar" style={{ left: 'auto', width: 'auto' }} onClick={() => setHidden(false)}>展示控制</button>;
  return (
    <div className="demobar">
      <Link to="/"><button>首頁</button></Link>
      {PAGES.map(([p, label]) => <Link key={p} to={p}><button aria-current={loc.pathname === p}>{label}</button></Link>)}
      <span style={{ opacity: .6 }}>｜階段：{state.stage}</span>
      <button onClick={actions.joinGroup} disabled={state.stage !== 'booked'}>第 3 戶加入</button>
      <button onClick={actions.completeVisit}>技師完成到府</button>
      <button onClick={actions.reset}>重置</button>
      <button className="hide" onClick={() => setHidden(true)}>隱藏</button>
    </div>
  );
}
