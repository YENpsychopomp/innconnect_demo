// 子女端共用的劇情小工具。金額與保固日期仍一律由 shared/pricing.ts、shared/demoStore.tsx 計算。
import { warrantyLabel } from '../../../shared/demoStore';
import type { Appliance, Stage } from '../../../shared/types';

export const STAGES: Stage[] = ['reminder', 'booked', 'grouped', 'visited'];
/** stage 是否已經走到 target（含） */
export const atLeast = (stage: Stage, target: Stage) => STAGES.indexOf(stage) >= STAGES.indexOf(target);

/** 淡季保養發生在隔年 2–3 月（計畫書圖 5：報告日 2027/02/28） */
export const SEASON_YEAR = 2027;
/** 可選的淡季日期（2–3 月週六） */
export const SEASON_DATES = ['2/21（六）', '2/28（六）', '3/7（六）'];
export const DEFAULT_DATE = '2/28（六）';

/** "2/28（六）" → "2027/02/28" */
export function fullDate(d: string | null): string {
  const m = (d ?? DEFAULT_DATE).match(/(\d+)\/(\d+)/);
  if (!m) return d ?? '';
  return `${SEASON_YEAR}/${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}`;
}

/** "2/28（六）" → "2/28" */
export const shortDate = (d: string | null) => (d ?? DEFAULT_DATE).replace(/（.*）/, '');

export const ageOf = (a: Appliance, nowYear: number) => nowYear - a.year;

export interface TagInfo { text: string; cls: string }

/** 家的履歷每一列右側的標籤。健檢結果（建議換機／更換）要等技師到府後才出現。 */
export function applianceTag(a: Appliance, stage: Stage): TagInfo {
  const w = warrantyLabel(a, stage);
  if (w) return { text: `保固至 ${w}`, cls: 'tag-ok' };
  if (stage === 'visited' && a.status === 'replace') return { text: '建議更換', cls: 'tag-bad' };
  if (stage === 'visited' && a.status === 'evaluate') return { text: '建議評估換機', cls: 'tag-warn' };
  if (!a.bought_at_quanguo) return { text: '非全國購買', cls: 'c-tag-plain' };
  return { text: '無保固', cls: 'c-tag-plain' };
}

/** 報告頁的逐台結果標籤 */
export function reportTag(a: Appliance): TagInfo {
  if (a.maintain) return { text: '合格・保固延長', cls: 'tag-ok' };
  if (a.status === 'replace') return { text: '建議更換', cls: 'tag-bad' };
  if (a.status === 'evaluate') return { text: '建議評估換機', cls: 'tag-warn' };
  return { text: '正常', cls: 'tag-ok' };
}
