# 揪厝邊・家電報平安 DEMO — 共用規格（三個 Claude 都要先讀）

這份文件是三方的「合約」。**任何人都不要改這份文件、`web/src/shared/`、`web/src/App.tsx`、`web/src/data/`**。
真的需要改，停下來在回報裡寫「需要改合約：…」，由人來決定。

## 1. 目標

一個可點擊的網頁原型，對應計畫書 4.1–4.6。評審用手機掃 QR 碼打開，或在電腦上看（自動加手機外框）。
它是「全國電子現有 App 裡的家電管家模組」＋「LINE 官方帳號通知」＋「店員端」的原型，**不是新 App**。

截止：12/16（三）中午 12:00 前交件。12/15（二）晚上 22:00 程式凍結，之後只修 bug。

## 2. 技術與目錄、負責人

| 目錄 | 負責 | 內容 |
|---|---|---|
| `web/src/pages/customer/` `web/src/pages/line/` `web/src/pages/dashboard/` | **Claude A** | 子女端 App 模組、LINE 模擬、門市看板 |
| `kb/` | **Claude B** | 知識庫後端（FastAPI）、資料整理、商品表 |
| `web/src/pages/staff/` `web/src/pages/qr/` | **Claude C** | 店員端事前準備＋AI 練習、長輩端產品 QR 頁 |
| `analysis/` `web/public/data/` | **Claude C**（P2） | 冰箱插座公開資料集處理（ENERTALK、REFIT），輸出前端用 JSON |
| `web/src/shared/` `web/src/App.tsx` `web/src/data/` `CONTRACT.md` | 凍結 | 只能 import，不能改 |

- 前端：Vite + React 18 + TypeScript + react-router-dom 6。**不要加 UI 框架**（no Tailwind/MUI），用 `shared/tokens.css` 的 CSS 變數。
- 後端：Python 3.11 + FastAPI，port 8000。前端開發時 `/api` 由 Vite proxy 轉到 8000。
- LLM／embedding：走 iAI 代理（OpenAI 相容），環境變數 `OPENAI_BASE_URL`、`OPENAI_API_KEY`、`LLM_MODEL`、`EMBED_MODEL`。
- Git：`https://github.com/YENpsychopomp/innconnect_demo.git`。每個 Claude 在自己的 branch（`a-customer`、`b-kb`、`c-staff`）工作，只動自己的目錄，push 到自己的 branch；合併到 `main` 由人處理（開 PR）。**不要 push 到 main，不要 force push。**

## 3. 路由（已在 App.tsx 宣告，頁面元件放在對應檔案即可）

| 路徑 | 檔案 | 負責 | 外框 |
|---|---|---|---|
| `/` | `pages/Home.tsx`（已完成） | — | 寬版 |
| `/app` | `pages/customer/HomeScreen.tsx` | A | 手機 |
| `/app/booking` | `pages/customer/Booking.tsx` | A | 手機 |
| `/app/join` | `pages/customer/JoinGroup.tsx`（揪團連結：誰揪的、哪天、成團折扣、怎麼加入；`?d=日期&n=已預約戶數`） | A | 手機 |
| `/app/upload` | `pages/customer/Upload.tsx`（嵌入 3D 平面圖上傳頁；網頁版） | A | 寬版 |
| `/app/report` | `pages/customer/Report.tsx` | A | 手機 |
| `/app/appliance/:id` | `pages/customer/ApplianceDetail.tsx` | A | 手機 |
| `/line` | `pages/line/LineChat.tsx` | A | 手機 |
| `/dashboard` | `pages/dashboard/StoreDashboard.tsx` | A | 寬版 |
| `/staff` | `pages/staff/PrepPage.tsx` | C | 寬版 |
| `/staff/practice` | `pages/staff/Practice.tsx` | C | 寬版 |
| `/qr/:productId` | `pages/qr/ProductHelp.tsx` | C | 手機 |

手機外框用 `<PhoneFrame>`（shared），寬版直接渲染。

## 4. 展示狀態（shared/demoStore.tsx）

整個 DEMO 用一個狀態機，所有頁面讀同一份狀態，畫面底部有「展示控制列」可以跳階段或重置：

```
stage: "reminder" → "booked" → "grouped" → "visited"
```

| stage | 意義 | 畫面應呈現 |
|---|---|---|
| reminder | 2/10 收到淡季提醒 | 首頁提醒卡、換機金 NT$600、冷氣保固至 2027/03 |
| booked | 選了 2/28，揪厝邊 2/3 戶 | 預約確認、價格 4,598，顯示「再 1 戶就成團」 |
| grouped | 第 3 戶加入 | 價格 4,198（−400），LINE 出現「成團」訊息 |
| visited | 2/28 技師到府完成 | 報告頁、冷氣保固延至 2028/03/31、換機金 NT$1,200、熱水器「建議更換」 |

用法：`const { state, actions } = useDemo();`，`actions.book(date)`、`actions.joinGroup()`、`actions.completeVisit()`、`actions.reset()`。
數字都由 `shared/pricing.ts` 計算，**不要在頁面裡寫死金額**。

## 5. 資料

- `web/src/data/household.json`：秀琴阿姨家的 5 台家電（與計畫書圖 5 一致）
- `web/src/data/products.json`：熱水器候選商品，12/15 起為全國電子網站在售的真實型號（海爾 HR-EI85ZE5、櫻花 EH2010M4、櫻花 SH-9133），與 `kb/data/products.json` 相同；product_id 沿用原本的 `wh-a-instant`／`wh-b-15g`／`wh-c-gas-fe` 不改
- `web/src/data/mock_kb.json`：後端還沒好之前的假回應，C 可以先用。`/query` 的 mock 只在問題含 `staff_keywords`／`customer_keywords` 時回 `default_*`，其他（或含 `not_found_keywords`）一律回 `not_found_*`，離線時不答非所問。前端 `shared/api.ts` 與後端 `KB_MOCK=1` 規則相同。

## 6. API（B 實作，A／C 呼叫；前端一律透過 `shared/api.ts`，它會在後端掛掉時自動用 mock）

### POST `/api/kb/query`
```json
// request
{ "query": "儲熱式跟即熱式哪個省電？", "mode": "staff" | "customer",
  "filters": { "product_id": "wh-b-15g", "category": "water_heater" }, "top_k": 5 }
// response
{ "found": true, "answer": "…",
  "citations": [ { "doc_id": "manual-b-15g", "title": "品牌B 15加侖儲熱式 使用說明書",
                   "source": "manual" | "course" | "store_qa", "page": 12, "snippet": "…" } ],
  "latency_ms": 820 }
```
- `mode=customer`：只能檢索 `audience=public` 的文件；有 `product_id` 時只查該產品；白話、分步驟。
- `mode=staff`：全部文件；可跨機型比較。
- 檢索分數低於門檻 → `found=false`，`answer` 固定為 staff「不確定，請問專員」/ customer「這題我們請門市回覆您」，`citations=[]`。**不准 LLM 自己編答案。**

### POST `/api/kb/recommend`
```json
// request
{ "category": "water_heater",
  "context": { "household_id": "h-tainan-001", "users": 1, "age": 64, "budget_max": 20000,
               "old_unit": "電熱水器 2015", "notes": ["浴室外牆空間小"] } }
// response
{ "candidates": [ { "product_id": "wh-a-instant", "name": "[品牌 A] 即熱式電熱水器",
    "reason": "獨居、浴室外牆空間小", "cautions": ["需確認 220V 專用迴路"],
    "price": 12900, "citations": [ … ] } ] }
```

### POST `/api/kb/practice/question` → `{ "index": 1, "total": 3, "persona": "顧客的媽媽", "question": "…" }`
request：`{ "scenario_id": "heater-tainan", "index": 1 }`

### POST `/api/kb/practice/grade`
request：`{ "question": "…", "answer": "店員打的回答" }`
response：`{ "score": 1-3, "feedback": "…", "reference_answer": "…", "citations": [ … ] }`

### GET `/api/products?category=water_heater` → `Product[]`（欄位同 products.json）

### GET `/api/floorplan/jobs` → `{ ok, base, jobs: [{ job_id, finished, mtime, rooms, warnings }] }`
轉接住家 3D 平面圖服務（`kb/config.py` 的 `FLOORPLAN_URL`）的完成清單，新到舊排序；連不到時 `ok=false, jobs=[]`。

### GET `/api/health` → `{ "ok": true, "mode": "live" | "mock" }`

## 7. 視覺

- 跟計畫書圖 5、圖 6 一致（參考圖在 `ref/`）：主色 `--teal #1D6B66`，強調色（換機金）`--amber #B4581E`，警示 `--red #B3261E`，背景 `--bg #F3F3F1`。
- 字體只用系統字（`-apple-system, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei"`），不要載入網路字型。
- 每個元素都要有資訊，不要裝飾性漸層、陰影、icon 堆疊。
- 長輩端（/qr）字級至少 18px，按鈕高度至少 48px。

## 8. 展示腳本（3 分鐘，所有人做完都要能順著走一次）

1. `/line`：2/10 收到「保養提醒」→ 點「預約保養」
2. `/app`：家的履歷 5 台家電、換機金 600 → 「預約保養」
3. `/app/booking`：選 2/28 → 確認 → 顯示 2/3 戶 → 控制列「第 3 戶加入」→ 4,198
4. 控制列「技師完成到府」→ `/app/report`：保固延到 2028/03/31、換機金 1,200、熱水器建議更換 →「預約到店看熱水器」
5. `/staff`：3/14 事前準備，照片＋履歷＋AI 候選機型（附出處）→ `/staff/practice` 練習 1 題
6. `/qr/wh-b-15g`：長輩掃新熱水器 QR，問「怎麼調溫度」→ 有出處的答案；問一題知識庫沒有的 → 轉門市
7. `/dashboard`：民族店淡季預約 vs 技師產能 315 戶、線上訂單業績歸屬民族店
8. （P2，有做才展示）`/app/appliance/fridge`：冰箱插座的真實資料曲線，與「比平常吃力」提醒

## 9. 完成的定義

- `cd web && npm run build` 無錯誤；`npm run dev` 後 Chrome 手機模擬 390×844 走完自己負責的腳本步驟。
- 後端關掉時，前端仍能用 mock 走完全部腳本（現場網路斷線的備案）。
- 回報時列出：做了什麼、沒做什麼、已知問題、需要人決定的事。

## 10. 冰箱插座資料（P2，C 產出、A 顯示）

DEMO 的冰箱頁用公開資料集的真實量測，不用手捏的曲線。兩組資料分工：

| 檔案 | 資料來源 | 用途 |
|---|---|---|
| `web/public/data/fridge_enertalk.json` | ENERTALK（韓國 22 戶，市售智慧插座實測） | 冰箱頁的用電曲線與「比平常吃力」提醒 |
| `web/public/data/refit_validation.json` | REFIT 與其異常標註子集（英國，真實異常） | 判讀規則的命中率與誤報率，寫進計畫書表 9 |

- 前端用 `fetch('/data/fridge_enertalk.json')` 讀取。`placeholder: true` 時，畫面要顯示「示意資料，待替換」。
- `fridge_enertalk.json` 的格式：`source`、`fridge_type`（fixed_speed | inverter）、`metric`（duty | kwh）、`baseline { method, days, mean, std }`、`rule { k_sigma, consecutive_days }`、`days[] { date, kwh, duty, flag }`。欄位名稱不可改。
- 畫面文字只能說「比平常吃力」，不能說是哪個零件故障，也不預測壽命（與計畫書 4.4 一致）。
- 冰箱頁底部要列出資料來源：ENERTALK（Shin et al., 2019）；驗證數字的來源：REFIT（Murray et al., 2017）與異常標註子集（Rashid et al., ICASSP 2019）。

## 11. 變更紀錄（單人模式，見 prompts/SOLO.md）

| 日期 | 變更 | 影響 |
|---|---|---|
| 12/13 | `mock_kb.json` 新增 `staff_keywords`、`customer_keywords`；`shared/api.ts` 與 `kb/app.py` 的 mock 改為「主題相符才回 mock 答案，否則 not_found」 | 只影響離線／mock 行為；API 格式不變 |
| 12/15 | 商品表改為真實型號（價格取自全國電子網站 12/15）；`mock_kb.json` 的答案、候選機型、參考答案改為依原廠說明書原文並附頁碼 | product_id 不變；API 格式不變 |
| 12/15 | `mock_kb.json` 新增 `customer_more`（停電、故障代碼、保養三題，依櫻花 EH 說明書 p.2），`shared/api.ts` 與 `kb/app.py` 的 customer mock 先比對它；QR 頁常見操作改為說明書有寫的四題 | 只影響離線／mock 行為；API 格式不變 |
| 12/15 | 支援部署在子路徑：`shared/api.ts` 新增 `url()`，所有站內 fetch、分享連結都經過它；`main.tsx` 的 BrowserRouter 用 `BASE_URL` 當 basename；`vite.config.ts` 讀 `VITE_BASE`（預設 `/`）；`kb/app.py` 可用 `KB_DIST` 指定前端建置目錄 | 預設行為不變；API 格式不變 |
| 12/15 | 新增路由 `/app/join`（App.tsx 改為可修改）；分享揪團連結改指向它 | 新頁面；既有路由不變 |
| 12/15 | `household.json` 電鍋 `plug` 改為 false：只有冰箱加購智慧插座（與計畫書 4.4 一致），頁面加附註說明只有冰箱有用電圖表 | 首頁電鍋不再顯示「插座監測中」 |
| 12/15 | 電鍋 `plug` 改回 true，加 `web/public/data/ricecooker_enertalk.json`（ENERTALK 第 02 戶電鍋，每日加總）；`PhoneFrame` 新增 `aside`（手機外框旁的說明，`?clean=1` 隱藏）；網址 `?clean=1` 同時隱藏控制列與 aside | 新資料檔；PhoneFrame 加選填屬性 |
| 12/16 | 住家 3D 平面圖整合：`/app/upload` 嵌入上傳頁；店員事前準備頁加檔案清單＋嵌入檢視（`#/view/<job_id>`）；新增 `/api/floorplan/jobs` 轉接清單；`shared/floorplan.ts` | 新路由與新 API；既有格式不變 |
