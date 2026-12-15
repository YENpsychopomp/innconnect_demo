// 住家 3D 平面圖服務（另一台主機）：顧客上傳照片／影片 → 3D 平面圖；店員端選檔檢視。
// 上傳頁：FLOORPLAN_URL + '#/'；檢視某個檔案：FLOORPLAN_URL + '#/view/<job_id>'。
// 清單由我們後端轉接（/api/floorplan/jobs），因為對方沒開 CORS。
import { url } from './api';

export const FLOORPLAN_URL = 'https://eric47.iai.nkust.edu.tw/f45b7453-4532-4acb-a9fd-75943ba1e014/';

export interface FloorplanJob { job_id: string; finished?: number | null; mtime?: number | null; rooms?: number; warnings?: number }

export const uploadUrl = (base = FLOORPLAN_URL) => `${base}#/`;
export const viewUrl = (id: string, base = FLOORPLAN_URL) => `${base}#/view/${encodeURIComponent(id)}`;

export async function floorplanJobs(): Promise<{ ok: boolean; base: string; jobs: FloorplanJob[] }> {
  try {
    const r = await fetch(url('/api/floorplan/jobs'));
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } catch {
    return { ok: false, base: FLOORPLAN_URL, jobs: [] };
  }
}

/** 顯示用時間：完成時間（秒）優先，沒有就用 job_id 裡的 YYYYMMDD-HHMMSS */
export function jobTime(j: FloorplanJob): string {
  const t = j.finished || j.mtime;
  if (t) {
    const d = new Date(t * 1000);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  const m = j.job_id.match(/^\d{4}(\d{2})(\d{2})-(\d{2})(\d{2})/);
  return m ? `${+m[1]}/${+m[2]} ${m[3]}:${m[4]}` : j.job_id;
}
