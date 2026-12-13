import type { ReactNode } from 'react';

/** 手機尺寸頁面一律包這個。桌機有外框，手機全螢幕。 */
export default function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="phone-stage">
      <div className="phone"><div className="phone-inner">{children}</div></div>
    </div>
  );
}
