import { Link } from 'react-router-dom';
import '../customer.css';

/** 手機頁頂部：返回鍵＋標題＋副標 */
export default function TopBar({ title, sub, back }: { title: string; sub?: string; back?: string }) {
  return (
    <header className="c-top">
      {back && <Link to={back} className="c-back" aria-label="返回">‹</Link>}
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
    </header>
  );
}
