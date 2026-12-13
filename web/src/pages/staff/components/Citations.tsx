import type { Citation } from '../../../shared/types';

export const SOURCE_LABEL: Record<Citation['source'], string> = { manual: '說明書', course: '廠商課程', store_qa: '門市問答' };

export function citeText(c: Citation) {
  return `${SOURCE_LABEL[c.source] ?? c.source}｜${c.title}${c.page ? ` p.${c.page}` : ''}`;
}

/** AI 回答下方的出處清單。沒有出處時不顯示任何東西（呼叫端自己決定語氣）。 */
export default function Citations({ items, compact, numbered = true }: { items: Citation[]; compact?: boolean; numbered?: boolean }) {
  if (!items.length) return null;
  if (compact) {
    return <p className="s-cite-inline">依據：{items.map(citeText).join('；')}</p>;
  }
  return (
    <ol className="s-cites" aria-label="出處">
      {items.map((c, i) => (
        <li key={`${c.doc_id}-${c.page ?? i}`}>
          {numbered && <span className="n">[{i + 1}]</span>}
          <span>
            <b>{citeText(c)}</b>
            {c.snippet && <q>{c.snippet}</q>}
          </span>
        </li>
      ))}
    </ol>
  );
}
