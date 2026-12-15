import { useEffect, useState } from 'react';
import { FLOORPLAN_URL, floorplanJobs, jobTime, uploadUrl, viewUrl, type FloorplanJob } from '../../../shared/floorplan';

/** 店員事前準備：顧客上傳的影片／照片做成的 3D 平面圖，店員選要看哪個檔案 */
export default function FloorplanPanel() {
  const [jobs, setJobs] = useState<FloorplanJob[] | null>(null);
  const [base, setBase] = useState(FLOORPLAN_URL);
  const [ok, setOk] = useState(true);
  // 網址 ?job=<job_id> 可直接選好某個檔案（展示、截圖用）
  const [sel, setSel] = useState<string | null>(() => new URLSearchParams(window.location.search).get('job'));

  const load = () => {
    setJobs(null);
    floorplanJobs().then(r => {
      setOk(r.ok); setBase(r.base || FLOORPLAN_URL); setJobs(r.jobs);
      setSel(s => s ?? r.jobs[0]?.job_id ?? null);
    });
  };
  useEffect(load, []);

  return (
    <section className="s-card s-floor" id="floorplan">
      <h2>
        顧客上傳的住家 3D 平面圖
        <small><button className="s-chip" onClick={load}>重新整理清單</button></small>
      </h2>
      <div className="s-floor-grid">
        <div>
          <p className="s-note" style={{ marginTop: 0 }}>顧客到店前從 App 拍影片或照片上傳，自動做成 3D 平面圖。選一個檔案查看：</p>
          {!jobs && <p className="s-loading">讀取檔案清單中</p>}
          {jobs && jobs.length === 0 && (
            <p className="muted" style={{ fontSize: 14 }}>
              {ok ? '還沒有顧客上傳的檔案。' : '讀不到檔案清單（3D 平面圖主機沒有回應）。右邊仍可直接操作。'}
            </p>
          )}
          <ul className="s-files" role="listbox" aria-label="顧客上傳的檔案">
            {jobs?.map((j, i) => (
              <li key={j.job_id}>
                <button role="option" aria-selected={sel === j.job_id} className={sel === j.job_id ? 'on' : ''} onClick={() => setSel(j.job_id)}>
                  <b>檔案 {jobs.length - i}・{jobTime(j)}</b>
                  <span>{j.rooms ?? '?'} 個空間{j.warnings ? `・${j.warnings} 則提醒` : ''}</span>
                  <span className="id">{j.job_id}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="s-note">平面圖用來事前看浴室外牆空間與管線位置；實際尺寸仍以技師到府量測為準。</p>
        </div>
        <div className="s-embed">
          <iframe key={sel ?? 'upload'} src={sel ? viewUrl(sel, base) : uploadUrl(base)} title={sel ? `3D 平面圖：${sel}` : '3D 平面圖'} allow="fullscreen" loading="lazy" />
        </div>
      </div>
    </section>
  );
}
