// 所有金額規則集中在這裡（對應計畫書 4.1）。頁面不得寫死金額。
export const PRICE = {
  cleaning: 1899,          // 冷氣清洗（週年慶優惠價）
  warranty: 400,           // 一年全機保固
  perUnit: 2299,           // 清洗＋保固
  groupDiscountPerUnit: 200,
  groupSize: 3,            // 同社區同一天 3 戶成團
  creditPerUnitPerYear: 300, // 未用保固 → 換機金
  warrantyMaxAgeYears: 8,
};

export function bookingQuote(units: number, grouped: boolean) {
  const subtotal = units * PRICE.perUnit;
  const discount = grouped ? units * PRICE.groupDiscountPerUnit : 0;
  return { subtotal, discount, total: subtotal - discount, potentialDiscount: units * PRICE.groupDiscountPerUnit };
}

export const ntd = (n: number) => 'NT$' + n.toLocaleString('en-US');
