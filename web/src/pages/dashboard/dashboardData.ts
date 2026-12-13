// 門市看板的示意資料（非真實營運數據）。
// 預約戶數取計畫書表 7 基準情境（邀請 2,000 戶、預約約 200 戶）；技師產能取表 9 基準情境 315 戶。
// 金額不在這裡寫死：由 shared/pricing.ts 依戶數與台數計算。
export const DASHBOARD = {
  store: '民族店',
  season: '2027 年淡季（2/1–3/31）',
  invited: 2000,
  capacity: 315,               // 淡季技師產能（戶），計畫書表 9 基準情境
  unitsPerHousehold: 2,        // 每戶平均保養台數（示意）
  // 每週新增預約戶數（示意）
  weeks: [
    { label: '2/1', booked: 12 }, { label: '2/8', booked: 19 }, { label: '2/15', booked: 26 },
    { label: '2/22', booked: 31 }, { label: '3/1', booked: 29 }, { label: '3/8', booked: 25 },
    { label: '3/15', booked: 22 }, { label: '3/22', booked: 19 }, { label: '3/29', booked: 15 },
  ],
  groupsFormed: 41,            // 揪厝邊成團數（每團 3 戶，示意）
  channel: { line: 0.62, app: 0.38 }, // 線上成交管道占比（示意）
  tradeIns: [                  // 健檢後到店換機（示意）
    { item: '熱水器', count: 4 }, { item: '冰箱', count: 3 }, { item: '洗衣機', count: 1 },
  ],
};
