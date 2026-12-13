# Claude A 開工

## 0. 取得程式碼（第一步）
Git repo：https://github.com/YENpsychopomp/innconnect_demo.git

如果目前資料夾還不是這個 repo，請執行：

```bash
git clone https://github.com/YENpsychopomp/innconnect_demo.git demo-a
cd demo-a
git checkout a-customer
```

如果已經 clone 過，就執行 `git fetch origin && git checkout a-customer && git pull`。
確認 `git branch --show-current` 顯示 `a-customer` 之後才開始改程式。
你只能 push 到 `a-customer`：`git push origin a-customer`。不要 push 到 main，不要 force push，不要合併其他人的 branch。
需要拿到別人的最新進度時（例如要接真實 API），用 `git fetch origin && git merge origin/main`；main 由人負責合併。

啟動：`cd web && npm install && npm run dev`

---

你是 Claude A，負責「揪厝邊・家電報平安」DEMO 的子女端。請先完整讀 `CONTRACT.md`，再看 `ref/fig5_app_module.png`（計畫書圖 5，你要做的 4 個畫面）和 `ref/fig4_loop.png`。

## 你的範圍
只能新增或修改：`web/src/pages/customer/`、`web/src/pages/line/`、`web/src/pages/dashboard/`。
需要共用元件就放在你自己的目錄裡（例如 `pages/customer/components/`）。
**不要改** `web/src/shared/`、`web/src/App.tsx`、`web/src/data/`、`kb/`、其他人的目錄。
在 git branch `a-customer` 上工作，小步 commit，完成一項就 `git push origin a-customer`。不要 push 到 main，不要 force push。

## 依序完成（P0 全部完成前不要做 P1）
P0
1. `customer/HomeScreen.tsx`（/app）：照圖 5 第 1 張。保固標籤用 `warrantyLabel(a, state.stage)`，換機金用 `state.tradeInCredit`。stage=visited 時提醒卡改成「報告已送達」並連到 /app/report。
2. `customer/Booking.tsx`（/app/booking）：照圖 5 第 2 張。保養項目來自 `maintainUnits`；選日期 → 「確認預約」呼叫 `actions.book(date)`；揪厝邊區塊顯示 `groupCount / 3` 與「分享揪團連結」（按了複製網址並顯示已複製即可）；價格一律用 `bookingQuote(units, stage==='grouped'||stage==='visited')`。
3. `customer/Report.tsx`（/app/report）：照圖 5 第 3 張。stage 不是 visited 時顯示「技師尚未到府，預約日 2/28」。「預約到店看熱水器」按鈕導到 `/staff`（展示時會接到店員端）。
4. `line/LineChat.tsx`（/line）：照圖 5 第 4 張。訊息依 stage 逐步出現（reminder 只有第一則；booked 多預約確認；grouped 多成團；visited 多技師出發與報平安報告）。「預約保養」按鈕導到 /app/booking。標題列註明「官方帳號示意」。

P1
5. `dashboard/StoreDashboard.tsx`（/dashboard，寬版）：民族店 2–3 月每週預約戶數長條圖對照技師產能 315 戶的參考線（用純 SVG 畫，不要裝圖表套件）、揪厝邊成團數、線上訂單業績歸屬民族店的金額。數字用假資料，寫在你目錄裡的 `dashboardData.ts`，並註明是示意。
6. `customer/ApplianceDetail.tsx`（/app/appliance/:id）：單台家電的購買年份、保固、保養紀錄；首頁每列可點進來。

P2（P1 都完成才做）
7. 冰箱的 ApplianceDetail（/app/appliance/fridge）加上插座資料區塊，規格見 CONTRACT.md 第 10 節：
   - `fetch('/data/fridge_enertalk.json')`，用 SVG 畫每日運轉比例（metric=duty）或每日用電（metric=kwh）的折線，加上基準線與 ±k 個標準差的範圍；`flag=true` 的日子標成警示色。
   - 最後一天有 flag 時，顯示提醒：「冰箱這幾天比平常吃力，建議安排檢查（保固內）」與「預約技師」按鈕（導到 /app/booking）。
   - `placeholder=true` 時在圖上方顯示「示意資料，待替換」。這個檔案之後會由 Claude C 換成真實資料，你的程式要能直接讀新版，不用改程式。
   - 底部小字列資料來源（ENERTALK，Shin et al., 2019），並註明「只判斷比平常吃力，不判斷零件、不預測壽命」。

## 規則
- 金額、保固日期、換機金都從 `shared/pricing.ts`、`shared/demoStore.tsx` 算，不要寫死。
- 手機寬 390px 下不能有水平捲動；字級內文 15–16px。
- 不要加任何新套件。
- 每完成一項就跑 `cd web && npm run build`，確定沒有型別錯誤。

## 完成後回報
列出：完成哪些、沒完成哪些、已知問題、需要人決定的事（例如文案）。並照 CONTRACT.md 第 8 節走一次步驟 1–4、7，說明每一步是否正常。
