import type { ReactNode } from 'react';

/** 手機尺寸頁面一律包這個。桌機有外框，手機全螢幕。
 *  aside：放在手機外框旁邊給評審看的說明（桌機在右側，手機寬度時放在頁面最上方）。 */
export default function PhoneFrame({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="phone-stage">
      <div className="phone"><div className="phone-inner">{children}</div></div>
      {aside && !new URLSearchParams(window.location.search).has('clean') && <aside className="phone-aside">{aside}</aside>}
    </div>
  );
}
