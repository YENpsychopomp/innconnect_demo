/** 尚未實作的頁面先用這個，負責的 Claude 完成後整個換掉。 */
export default function Placeholder({ title, owner, spec }: { title: string; owner: string; spec: string }) {
  return (
    <div style={{ padding: 24 }}>
      <p className="muted" style={{ fontSize: 13 }}>尚未實作｜負責：{owner}</p>
      <h2 style={{ margin: '4px 0 12px' }}>{title}</h2>
      <p className="muted" style={{ lineHeight: 1.6 }}>{spec}</p>
    </div>
  );
}
