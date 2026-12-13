import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { practiceGrade, practiceQuestion } from '../../shared/api';
import type { PracticeGrade, PracticeQuestion } from '../../shared/types';
import Citations from './components/Citations';
import { VISIT } from './scenario';
import './staff.css';

interface Done { q: PracticeQuestion; answer: string; grade: PracticeGrade }

function Score({ n }: { n: number }) {
  return (
    <div className="s-score">
      <span className="dots" aria-hidden>{[1, 2, 3].map(i => <i key={i} className={i <= n ? 'on' : ''} />)}</span>
      <b>{n} / 3 分</b>
    </div>
  );
}

/** /staff/practice AI 扮演顧客出題 → 店員回答 → 評分（附出處），共 3 題 */
export default function Practice() {
  const [index, setIndex] = useState(1);
  const [q, setQ] = useState<PracticeQuestion | null>(null);
  const [answer, setAnswer] = useState('');
  const [grade, setGrade] = useState<PracticeGrade | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done[]>([]);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    let alive = true;
    setQ(null); setAnswer(''); setGrade(null);
    practiceQuestion(VISIT.scenarioId, index).then(r => { if (alive) setQ(r); });
    return () => { alive = false; };
  }, [index]);

  const submit = async () => {
    if (!q || !answer.trim() || busy) return;
    setBusy(true);
    const g = await practiceGrade(q.question, answer.trim());
    setGrade(g); setBusy(false);
    setDone(d => [...d, { q, answer: answer.trim(), grade: g }]);
  };
  const next = () => {
    if (!q) return;
    if (index >= q.total) setFinished(true);
    else setIndex(i => i + 1);
  };
  const restart = () => { setDone([]); setFinished(false); setIndex(1); setQ(null); };

  return (
    <main className="s-page">
      <p className="s-eyebrow"><Link to="/staff">← 回事前準備</Link>｜店員端</p>
      <div className="s-head"><h1>AI 模擬練習：{VISIT.topic}</h1><span className="s-owner">AI 扮演顧客，練習怎麼回答</span></div>

      <div className="s-practice">
        {finished ? summary() : (
          <section className="s-card">
            <h2>這一題 <small>第 {index} / {q?.total ?? 3} 題</small></h2>
            {!q && <p className="s-loading">AI 出題中</p>}
            {q && (
              <>
                <div className="s-persona">
                  <small>AI 扮演：{q.persona}</small>
                  <p>{q.question}</p>
                </div>
                <p className="muted" style={{ fontSize: 13, margin: '14px 0 6px' }}>你的回答</p>
                <textarea className="s-textarea" value={answer} onChange={e => setAnswer(e.target.value)} disabled={!!grade}
                  placeholder="打字練習你會怎麼回答" aria-label="你的回答" />
                {!grade && (
                  <div className="s-actions">
                    <button className="btn btn-primary" onClick={submit} disabled={busy || !answer.trim()}>{busy ? 'AI 評分中…' : '送出評分'}</button>
                  </div>
                )}
              </>
            )}

            {grade && (
              <div className="s-answer" style={{ background: 'var(--teal-soft)' }}>
                <Score n={grade.score} />
                <p className="a">{grade.feedback}</p>
                <div className="s-ref">
                  <p className="muted" style={{ fontSize: 13, margin: 0 }}>參考答案</p>
                  <p className="a">{grade.reference_answer}</p>
                </div>
                {grade.citations.length > 0
                  ? <Citations items={grade.citations} />
                  : <p className="s-meta">參考答案沒有找到出處，請向專員確認。</p>}
                <div className="s-actions">
                  <button className="btn btn-primary" onClick={next}>{q && index >= q.total ? '看總結' : '下一題'}</button>
                </div>
              </div>
            )}
            <p className="s-note">知識庫查不到出處時，AI 會回答「不確定，請問專員」，不自己編答案。</p>
          </section>
        )}
      </div>
    </main>
  );

  function summary() {
    const total = done.reduce((s, d) => s + d.grade.score, 0);
    const weak = done.filter(d => d.grade.score < 3);
    return (
      <section className="s-card">
        <h2>練習總結 <small>{done.length} 題・共 {total} / {done.length * 3} 分</small></h2>
        <ol className="s-summary" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {done.map((d, i) => (
            <li key={i}><span>{i + 1}. {d.q.question}</span><b style={{ whiteSpace: 'nowrap' }}>{d.grade.score} / 3</b></li>
          ))}
        </ol>
        {weak.length > 0 && (
          <>
            <p style={{ margin: '14px 0 4px', fontWeight: 700 }}>下次要記得</p>
            <ul className="s-list" style={{ marginTop: 0 }}>{weak.map((d, i) => <li key={i}>{d.grade.feedback}</li>)}</ul>
          </>
        )}
        <div className="s-actions">
          <button className="btn btn-primary" onClick={restart}>再練一次</button>
          <Link to="/staff" className="btn btn-ghost s-link-btn">回事前準備</Link>
        </div>
      </section>
    );
  }
}
