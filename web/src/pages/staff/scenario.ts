// 3/14 到店諮詢的情境：顧客在預約時填寫／上傳的資料（原型示意）。
// 家的履歷、換機金、健檢結果不放這裡，一律從 useDemo() 取。
export const VISIT = {
  when: '3/14（六）14:00',
  topic: '熱水器更換',
  staff: '陳店員',
  category: 'water_heater',
  scenarioId: 'heater-tainan',
  photos: ['浴室外牆', '舊機銘牌'],
  budget: { min: 10000, max: 20000, label: '1–2 萬' },
  notes: ['浴室外牆空間小'],
};

export const ASK_EXAMPLES = [
  '即熱式跟儲熱式的電源需求差在哪？',
  '即熱式電熱水器需要什麼電源？',
  '颱風天停電後熱水器要怎麼處理？', // 說明書沒寫：展示「不確定，請問專員」
];
