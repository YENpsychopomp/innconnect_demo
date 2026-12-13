// 前端唯一的 API 入口。後端掛掉或 VITE_KB_MOCK=1 時自動用 mock（現場斷網備案）。
import mock from '../data/mock_kb.json';
import type { Candidate, KbAnswer, PracticeGrade, PracticeQuestion } from './types';

const FORCE_MOCK = import.meta.env.VITE_KB_MOCK === '1';

async function post<T>(path: string, body: unknown, fallback: () => T, timeoutMs = 15000): Promise<T> {
  if (FORCE_MOCK) return fallback();
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal });
    if (!r.ok) throw new Error(String(r.status));
    return (await r.json()) as T;
  } catch {
    return fallback();
  } finally {
    clearTimeout(t);
  }
}

export function kbQuery(query: string, mode: 'staff' | 'customer', filters: Record<string, string> = {}): Promise<KbAnswer> {
  return post<KbAnswer>('/api/kb/query', { query, mode, filters, top_k: 5 }, () => {
    const q = mock.query;
    if (q.not_found_keywords.some(k => query.includes(k))) return (mode === 'staff' ? q.not_found_staff : q.not_found_customer) as KbAnswer;
    return (mode === 'staff' ? q.default_staff : q.default_customer) as KbAnswer;
  });
}

export function kbRecommend(category: string, context: Record<string, unknown>): Promise<{ candidates: Candidate[] }> {
  return post('/api/kb/recommend', { category, context }, () => mock.recommend as { candidates: Candidate[] });
}

export function practiceQuestion(scenario_id: string, index: number): Promise<PracticeQuestion> {
  return post('/api/kb/practice/question', { scenario_id, index }, () => {
    const qs = mock.practice.questions;
    const q = qs[(index - 1) % qs.length];
    return { index, total: qs.length, ...q };
  });
}

export function practiceGrade(question: string, answer: string): Promise<PracticeGrade> {
  return post('/api/kb/practice/grade', { question, answer }, () => mock.practice.grade as PracticeGrade);
}
