import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import household from '../data/household.json';
import type { Appliance, Stage } from './types';
import { PRICE } from './pricing';

interface DemoState {
  stage: Stage;
  bookingDate: string | null;   // e.g. "2/28（六）"
  groupCount: number;           // 同社區已預約戶數（含自己）
  tradeInCredit: number;
}

const INITIAL: DemoState = { stage: 'reminder', bookingDate: null, groupCount: 0, tradeInCredit: household.trade_in_credit_initial };
const KEY = 'juchobian-demo-v1';

function load(): DemoState {
  try { const s = localStorage.getItem(KEY); return s ? { ...INITIAL, ...JSON.parse(s) } : INITIAL; } catch { return INITIAL; }
}

const appliances = household.appliances as Appliance[];
export const maintainUnits = appliances.filter(a => a.maintain);

/** 依目前階段推出每台家電的保固顯示文字 */
export function warrantyLabel(a: Appliance, stage: Stage): string | null {
  if (!a.free_warranty_until) return null;
  if (a.maintain && stage === 'visited') return '2028/03/31';
  return a.free_warranty_until.replace('-', '/');
}

function useDemoValue() {
  const [state, setState] = useState<DemoState>(load);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 預覽環境可能沒有 storage */ } }, [state]);

  const actions = useMemo(() => ({
    book: (date: string) => setState(s => ({ ...s, stage: 'booked', bookingDate: date, groupCount: 2 })),
    joinGroup: () => setState(s => ({ ...s, stage: s.stage === 'reminder' ? 'reminder' : 'grouped', groupCount: PRICE.groupSize })),
    completeVisit: () => setState(s => s.stage === 'visited' ? s : ({
      ...s, stage: 'visited', bookingDate: s.bookingDate ?? '2/28（六）', groupCount: Math.max(s.groupCount, PRICE.groupSize),
      tradeInCredit: s.tradeInCredit + maintainUnits.length * PRICE.creditPerUnitPerYear,
    })),
    reset: () => setState(INITIAL),
  }), []);

  // 網址參數 ?stage=reminder|booked|grouped|visited：直接跳到該劇情階段（截圖、現場展示用）
  useEffect(() => {
    const st = new URLSearchParams(window.location.search).get('stage');
    if (!st) return;
    actions.reset();
    if (st !== 'reminder') actions.book('2/28（六）');
    if (st === 'grouped') actions.joinGroup();
    if (st === 'visited') actions.completeVisit();
  }, [actions]);

  return { state, actions, household, appliances };
}

type Demo = ReturnType<typeof useDemoValue>;
const Ctx = createContext<Demo | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const v = useDemoValue();
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

export function useDemo(): Demo {
  const v = useContext(Ctx);
  if (!v) throw new Error('useDemo must be inside DemoProvider');
  return v;
}
