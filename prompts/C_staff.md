# Claude C 開工

## 0. 取得程式碼（第一步）
Git repo：https://github.com/YENpsychopomp/innconnect_demo.git

如果目前資料夾還不是這個 repo，請執行：

```bash
git clone https://github.com/YENpsychopomp/innconnect_demo.git demo-c
cd demo-c
git checkout c-staff
```

如果已經 clone 過，就執行 `git fetch origin && git checkout c-staff && git pull`。
確認 `git branch --show-current` 顯示 `c-staff` 之後才開始改程式。
你只能 push 到 `c-staff`：`git push origin c-staff`。不要 push 到 main，不要 force push，不要合併其他人的 branch。
需要拿到別人的最新進度時（例如要接真實 API），用 `git fetch origin && git merge origin/main`；main 由人負責合併。

啟動：`cd web && npm install && npm run dev`

---

你是 Claude C，負責「揪厝邊・家電報平安」DEMO 的店員端與長輩端 QR 頁。請先完整讀 `CONTRACT.md`，再看 `ref/fig6_staff_prep.png`（計畫書圖 6，店員事前準備頁）。

## 你的範圍
只能新增或修改：`web/src/pages/staff/`、`web/src/pages/qr/`。
需要共用元件就放在你自己的目錄（例如 `pages/staff/components/`）。
**不要改** `web/src/shared/`、`web/src/App.tsx`、`web/src/data/`、`kb/`、其他人的目錄。
所有後端呼叫只能透過 `shared/api.ts`（`kbQuery`、`kbRecommend`、`practiceQuestion`、`practiceGrade`）。後端還沒好時它會自動回 mock，你可以直接開工。
在 git branch `c-staff` 上工作，小步 commit，完成一項就 `git push origin c-staff`。不要 push 到 main，不要 force push。

## 依序完成
P0
1. `staff/PrepPage.tsx`（/staff，寬版，1280px 設計）：照圖 6。
   - 頂部：「3/14（六）14:00｜林志豪與媽媽・熱水器更換」，負責：陳店員｜民族店；註明「AI 只在後台使用，不在顧客面前操作」。
   - 左欄：顧客提供的資料（兩張照片佔位：浴室外牆、舊機銘牌；64 歲獨居、預算 1–2 萬、舊機電熱水器 2015 非全國購買）＋家的履歷（從 `useDemo()` 的 appliances 與 state 取，不要寫死）＋換機金。
   - 中欄：AI 候選機型（`kbRecommend('water_heater', context)`），每台顯示 reason、cautions、價格與「依據：」出處；載入中要有狀態；底部註明「型號與價格為示意」。
   - 右欄：店員問 AI（`kbQuery(q, 'staff')`），答案下方列出出處；`found=false` 時清楚顯示「不確定，請問專員」。右欄上方放「開始模擬練習」連到 /staff/practice。
2. `staff/Practice.tsx`（/staff/practice）：`practiceQuestion` 出題（顯示「AI 扮演：顧客的媽媽」）→ 店員輸入 → `practiceGrade` 顯示分數（1–3）、回饋、參考答案與出處 →「下一題」，共 3 題，最後顯示總結。

P1
3. `qr/ProductHelp.tsx`（/qr/:productId，手機）：給 64 歲長輩用。
   - 產品名稱（從 `web/src/data/products.json` 依 productId 取）＋「這是您 2027/3/14 在民族店購買的熱水器」。
   - 3–4 個常見操作的圖文步驟（調溫度、開關機、出現錯誤燈怎麼辦），內容用 `kbQuery(..., 'customer', { product_id })` 取得，載入失敗時用 mock。
   - 一個大輸入框「直接問問題」＋送出；答案用大字、分步驟，下方小字列出處。
   - `found=false` 時顯示「這題我們請門市回覆您」與「一鍵請門市聯絡我」按鈕（按下顯示已通知民族店，示意即可）。
   - 字級至少 18px，按鈕高度至少 48px，對比要夠。

P2（P1 都完成才做）：冰箱插座公開資料集，規格見 CONTRACT.md 第 10 節
你在 P2 另外擁有 `analysis/` 與 `web/public/data/`。原始資料放 `analysis/raw/`（已在 .gitignore），只提交處理後的 JSON 和腳本。

4. `analysis/prep_enertalk.py` → 覆蓋 `web/public/data/fridge_enertalk.json`
   - 資料：ENERTALK（figshare collection 10.6084/m9.figshare.c.4502780）。每戶一個壓縮檔（約 3 GB），裡面是按日分資料夾的 Parquet 檔。先看論文或 metadata，挑**有冰箱、且量測期間最長**的一戶，只下載那一戶。下載前先跟人確認，並請人確認授權條款。
   - 先打開幾個 Parquet 檔看實際的欄位和檔名，不要假設格式。
   - 計算每天的用電量（kWh），以及壓縮機運轉比例（功率高於運轉門檻的時間比例；門檻用這台冰箱運轉時功率的分佈決定，並寫進 JSON）。判斷這台是定頻還是變頻：定頻用 duty，變頻用 kwh。
   - 基準：用前 28 天的平均值與標準差。規則：超過基準 k 個標準差、而且連續 N 天，就標 flag（預設 k=2、N=3，可以調，但要寫進 JSON）。
   - 輸出時 `placeholder` 改成 `false`，`source.house` 填實際的戶號。**不要為了讓畫面好看而修改數值或插入假異常**。如果整段期間沒有任何 flag，就照實輸出，並在回報裡說明。
5. `analysis/validate_refit.py` → 覆蓋 `web/public/data/refit_validation.json`
   - 資料：REFIT Cleaned（Zenodo record 5063428，授權 CC BY 4.0），以及 Strathclyde 的「Annotated load anomalies from the REFIT dataset」（Houses 1、10、16、18、20）。只下載有冰箱類通道的那幾戶。
   - 先讀 REFIT 的 ReadMe，確認每一戶哪一路是冰箱或冰箱冷凍櫃；再讀標註檔，弄清楚異常的時間格式和類別。
   - 套用跟第 4 點相同的規則，但基準優先用「前一年同月份」，沒有才用前 28 天。
   - 在其中 1 戶調參數，其他戶只測試，不能再調；`tuned_on` 和 `tested_on` 都要寫清楚。
   - 輸出：標註異常事件數、被抓到的事件數、recall、每月誤報次數，以及 `limitations`（例如英國氣候與台灣不同、標註本身是規則產生的、以「天」為單位可能抓不到短時間的異常）。
   - 數字是多少就寫多少，不要挑對結果比較好看的設定。

- 不要加任何新套件；樣式用 `shared/tokens.css` 的變數。
- 每個 AI 回答都要看得到出處；沒有出處的答案不要顯示成確定的語氣。
- 每完成一項就跑 `cd web && npm run build`。

## 完成後回報
完成哪些、沒完成哪些、已知問題、需要人決定的事。照 CONTRACT.md 第 8 節走一次步驟 5、6，分別在「後端關閉（mock）」與「後端開啟」兩種情況下說明結果。
