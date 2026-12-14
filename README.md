# 揪厝邊・家電報平安｜可點擊原型

> 只有一個人做的話：開一個 Claude，請它讀 `prompts/SOLO.md` 照著做，下面的分工說明可以略過。

Git：https://github.com/YENpsychopomp/innconnect_demo.git

## 開工（人做，約 15 分鐘）

這個壓縮檔裡已經有初始化好的 git repo（含 `.git`），remote 指向上面的網址，`main`、`a-customer`、`b-kb`、`c-staff` 四個 branch 都已建立。解壓縮後推上去：

```bash
cd juchobian-demo
git push -u origin main a-customer b-kb c-staff
```

接著把三份指令分給負責的隊友，各自在自己的電腦上開 Claude，第一句話貼上指令檔的完整內容（或先 clone 後說「請讀 prompts/X.md 並開始」）：

| 隊友 | 指令檔 | branch | 額外要給的東西 |
|---|---|---|---|
| 負責子女端 | `prompts/A_customer.md` | `a-customer` | 無 |
| 負責知識庫 | `prompts/B_kb.md` | `b-kb` | iAI 的 `OPENAI_BASE_URL`、`OPENAI_API_KEY`（請它寫進 `kb/.env`，不要 commit） |
| 負責店員端 | `prompts/C_staff.md` | `c-staff` | 無 |

每份指令開頭已經寫好 repo 位址、要 clone 到哪裡、切到哪個 branch，Claude 會自己完成。三個人改的目錄完全不重疊，各自 push 到自己的 branch。合併時在 GitHub 開 PR 到 `main`，或由一個人在本機執行：

```bash
git checkout main && git pull && git merge origin/a-customer origin/b-kb origin/c-staff && git push
```

合併完通知大家，各自在自己的 branch 執行 `git fetch origin && git merge origin/main` 拿到最新版本。

如果三個 Claude 都在同一台電腦上，可以改用 worktree：`git worktree add ../demo-a a-customer`（b、c 同理）。

## 本機執行

```bash
cd web && npm install && npm run dev          # http://localhost:5173
cd kb && pip install -r requirements.txt && uvicorn app:app --port 8000   # 後端（預設 mock）
```

## 部署（單一網址）

```bash
cd web && npm run build
cd ../kb && KB_MOCK=0 uvicorn app:app --host 0.0.0.0 --port 8000
```

後端會一併提供前端頁面。把網址做成 QR 碼，放進計畫書 4.6。

掛在既有網域的子路徑（例如 `https://voice.54ucl.com/juchobian/`）：

```bash
cd web && VITE_BASE=/juchobian/ npx vite build --outDir dist-juchobian --emptyOutDir
cd ../kb && KB_MOCK=0 KB_DIST=../web/dist-juchobian uvicorn app:app --host 127.0.0.1 --port 8000
# nginx：location ^~ /juchobian/ { proxy_pass http://127.0.0.1:8000/; }（結尾的 / 會去掉前綴）
```

## 時程（截止 12/16（三）12:00）

| 時間 | 人 | Claude A | Claude B | Claude C |
|---|---|---|---|---|
| 12/13（日） | push repo、給 iAI 金鑰；下載 3–5 份真實熱水器說明書放 `kb/docs/`；決定 products.json 要用哪幾個真實型號 | P0：App 首頁、預約、報告、LINE | ingest、`/query`、`/products` | P0：事前準備頁、AI 練習（先用 mock） |
| 12/13 22:00 | **檢查點 1**：合併三個 branch，用 mock 走完腳本 1–5 | | | |
| 12/14（一） | 審 B 草擬的門市問答；準備部署主機與網址；確認 ENERTALK 授權 | P1：門市看板、單台家電頁 | `/recommend`、出題評分、調門檻 | P1：產品 QR 頁；改接真實 API；有空就開始 P2 資料處理 |
| 12/14 22:00 | **檢查點 2**：部署上線，用手機實測全部腳本 | | | |
| 12/15（二） | 錄 3 分鐘備用影片；截圖更新計畫書圖 5、圖 6；在 4.6 加網址、QR 碼與 REFIT 驗證數字 | P2：冰箱插座曲線、修 bug | `warm_cache.py` 預熱展示題 | P2：ENERTALK 曲線、REFIT 驗證 |
| 12/15 22:00 | **程式凍結** | | | |
| 12/16（三）上午 | Word 最後檢查（≤15 頁、標楷體 12 級、檔名＝報名序號），**10:00 前送出** | | | |

P2 如果 12/15 下午還沒完成，就放棄，不要影響凍結時間。

## 計畫書要補的參考資料（有用到才加；參考資料不計入 15 頁）

- Murray, D., Stankovic, L., & Stankovic, V. (2017). An electrical load measurements dataset of United Kingdom households from a two-year longitudinal study. *Scientific Data*, 4, 160122.
- Rashid, H., et al. (2019). REFIT 負載異常標註資料集與其 ICASSP 2019 論文（以 Strathclyde 資料頁上標示的完整書目為準）。
- Shin, C., et al. (2019). The ENERTALK dataset, 15 Hz electricity consumption data from 22 houses in Korea. *Scientific Data*, 6, 193.
