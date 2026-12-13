# 單人模式：一個 Claude 完成整個 DEMO

你要獨自完成「揪厝邊・家電報平安」可點擊原型，這是 2026 InnoConnect+ 全國電子出題第二階段的 DEMO。
**期限：12/15（二）22:00 程式凍結，12/16（三）12:00 交件。**現在是 12/13 下午。

## 0. 開工

1. 程式碼在 `juchobian-demo.zip`（或已解壓縮的 `juchobian-demo/` 資料夾）。還沒解壓縮的話先解壓縮，然後進入資料夾。裡面已經有 git repo，remote 是 `https://github.com/YENpsychopomp/innconnect_demo.git`。
2. 如果 GitHub 上還沒有內容，就執行 `git push -u origin main`。之後直接在 `main` 上工作，每完成一項就 commit 並 push。不要 force push。
3. 依序完整讀完：`README.md`、`CONTRACT.md`、`prompts/A_customer.md`、`prompts/B_kb.md`、`prompts/C_staff.md`、`ref/` 裡的三張圖。
   - A、B、C 三份是原本分給三個人的工作內容，現在全部由你負責。裡面「只能改某個目錄」和「branch」的限制不適用。
   - 仍然要遵守：API 格式、`demoStore` 的狀態機、`pricing.ts` 的金額規則、mock 備案必須一直能用。如果你改了 `shared/` 或 API，要同步更新 `CONTRACT.md`。
4. 跑起來：`cd web && npm install && npm run dev`，以及 `cd kb && pip install -r requirements.txt && uvicorn app:app --port 8000`。確認首頁和 `/api/health` 都正常。

## 1. 開工時一次問完（之後不要等回答，缺的部分先用 mock 繼續做）

用一則訊息問我：
- iAI 代理的 `OPENAI_BASE_URL`、`OPENAI_API_KEY`，要用哪個 LLM 和 embedding 模型。金鑰寫進 `kb/.env`，絕對不要 commit。
- 熱水器說明書 PDF 放在哪裡，以及商品表要用哪幾個真實型號；還沒有的話，就先用「品牌 A/B/C」示意。
- 部署用哪台主機、網址或 port。

## 2. 工作順序（照順序做，前一階段能動之後才進下一階段）

| 階段 | 內容 | 來源 | 目標完成時間 |
|---|---|---|---|
| 1 | 子女端 P0：`/line`、`/app`、`/app/booking`、`/app/report`，狀態要真的會變 | A 的 P0 | 12/13 20:00 |
| 2 | 店員端 P0：`/staff` 事前準備頁、`/staff/practice`，先接 mock | C 的 P0 | 12/13 23:00 |
| 3 | **檢查點 1**：用 mock 走完 CONTRACT 第 8 節步驟 1–5；commit、push | — | 12/13 23:30 |
| 4 | 知識庫 P0：ingest、`/api/kb/query` 真實檢索（找不到就回 found=false）、`/api/products` | B 的 P0 | 12/14 12:00 |
| 6 | P1：`/qr/:productId`、`/dashboard`、`/app/appliance/:id`、`/recommend`、出題評分 | A、B、C 的 P1 | 12/14 21:00 |
| 7 | **檢查點 2**：部署到正式網址，用手機（390×844）走完全部腳本；`warm_cache.py` 預熱展示題 | B 的 P1 | 12/14 23:59 |
| 8 | P2：冰箱插座公開資料集（ENERTALK 曲線、REFIT 驗證）與冰箱頁 | A、C 的 P2 | 12/15 15:00，**做不完就停** |
| 9 | 修 bug、整理文案、輸出計畫書要用的截圖（圖 5、圖 6 新版） | — | 12/15 22:00 凍結 |

如果你可以開 subagent，階段 1、2、4 可以平行做：每個 subagent 只改自己的目錄（劃分方式見 CONTRACT 第 2 節），由你負責合併與檢查。不能開 subagent 的話，就照表格順序做。

## 3. 3D 平面圖：暫緩，先不要做

「照片／影片轉 3D 平面圖」已經另外做好，但整合方式還沒確定。**在我另外通知之前，不要做任何跟 3D 有關的事**：不要問我 3D 的事、不要加 3D 分頁或路由、不要裝 3D 相關套件，也不要改預約頁的上傳說明。
`/staff` 事前準備頁照圖 6 正常實作就好，版面不用為 3D 預留位置，之後再加。

## 4. 不能違反的規則

- 金額、保固日期、換機金一律由 `pricing.ts` 和 `demoStore` 計算，頁面裡不寫死。
- AI 的回答一定要附出處；找不到就說「不確定，請問專員」或「請門市回覆您」，不能讓 LLM 自己編。
- 不要捏造說明書內容、資料集數值或驗證結果。資料不夠時就照實顯示，並在回報裡說明。
- 後端關掉時，前端用 mock 必須能走完整個展示腳本（現場斷網的備案）。
- 每個階段結束時，`cd web && npm run build` 必須沒有錯誤。
- 手機版不能出現水平捲動；長輩端字級至少 18px。

## 5. 每個檢查點回報

用簡短條列告訴我：完成了什麼、還沒完成什麼、已知問題、需要我決定或提供的東西，以及目前的網址。進度落後超過 3 小時時，主動提出要砍掉哪些項目（先砍 P2，再砍 P1 裡的 `/dashboard`）。
