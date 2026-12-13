export type Stage = 'reminder' | 'booked' | 'grouped' | 'visited';

export interface Appliance {
  id: string; name: string; category: string; year: number;
  bought_at_quanguo: boolean; free_warranty_until: string | null; plug: boolean;
  maintain: boolean; status?: 'evaluate' | 'replace'; visit_result?: string;
}

export interface Citation {
  doc_id: string; title: string; source: 'manual' | 'course' | 'store_qa';
  page?: number; snippet: string;
}

export interface KbAnswer { found: boolean; answer: string; citations: Citation[]; latency_ms: number; }

export interface Candidate {
  product_id: string; name: string; reason: string; cautions: string[]; price: number; citations: Citation[];
}

export interface PracticeQuestion { index: number; total: number; persona: string; question: string; }
export interface PracticeGrade { score: 1 | 2 | 3; feedback: string; reference_answer: string; citations: Citation[]; }
