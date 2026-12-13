# Claude B 開工

## 0. 取得程式碼（第一步）
Git repo：https://github.com/YENpsychopomp/innconnect_demo.git

如果目前資料夾還不是這個 repo，請執行：

```bash
git clone https://github.com/YENpsychopomp/innconnect_demo.git demo-b
cd demo-b
git checkout b-kb
```

如果已經 clone 過，就執行 `git fetch origin && git checkout b-kb && git pull`。
確認 `git branch --show-current` 顯示 `b-kb` 之後才開始改程式。
你只能 push 到 `b-kb`：`git push origin b-kb`。不要 push 到 main，不要 force push，不要合併其他人的 branch。
需要拿到別人的最新進度時（例如要接真實 API），用 `git fetch origin && git merge origin/main`；main 由人負責合併。

啟動：`cd kb && pip install -r requirements.txt && uvicorn app:app --port 8000`

---

你是 Claude B，負責「揪厝邊・家電報平安」DEMO 的知識庫後端。請先完整讀 `CONTRACT.md`（特別是第 6 節 API），再讀 `kb/app.py`（目前是 mock 模式，端點與格式都已經定好）。

## 你的範圍
只能新增或修改 `kb/`。**不要改** `web/`、`CONTRACT.md`。API 的請求與回應格式不能改；要改先停下來回報。
在 git branch `b-kb` 上工作，小步 commit，完成一項就 `git push origin b-kb`。不要 push 到 main，不要 force push。金鑰只放環境變數或 `kb/.env`（已在 .gitignore），**絕對不要 commit 任何金鑰**。

## 環境
- LLM 與 embedding 走 iAI 代理（OpenAI 相容）：`OPENAI_BASE_URL`、`OPENAI_API_KEY`、`LLM_MODEL`、`EMBED_MODEL`。先用 `/v1/models` 確認有哪些模型可用，把選擇寫進 `kb/README.md`。
- `KB_MOCK=1` 時維持現在的 mock 行為；`KB_MOCK=0` 走真的實作。**mock 路徑不能弄壞**，它是現場斷網的備案。

## 依序完成
P0
1. 文件處理：`kb/ingest.py` 讀 `kb/docs/` 的 PDF／Markdown 與 `kb/docs/index.json`（每份文件的 title、source、audience、product_id），切段（約 300–600 字，保留頁碼），算 embedding，存成 `kb/index/`（numpy + json 即可，不要架資料庫）。
   - 人還沒放文件前，先用 `docs/` 裡任何一份公開 PDF 測流程，**不要自己編造說明書內容**。
2. `/api/kb/query`：
   - customer 模式只檢索 `audience=public`；有 `filters.product_id` 時只查該產品的文件。
   - 最高相似度低於門檻 → `found=false`，回 CONTRACT 規定的固定句子，不呼叫 LLM。
   - 生成時只能根據檢索到的段落回答，每個重點標 [n] 對應 citations；customer 模式用白話、分步驟、不超過 120 字。
   - 門檻要實際調：準備 10 題知識庫有答案、5 題沒有答案的問題（寫在 `kb/eval/questions.json`），回報命中率。
3. `/api/products`：讀 `kb/data/products.json`。

P1
4. `/api/kb/recommend`：先用規則篩商品（使用人數、需要的安裝條件），再請 LLM 為每台寫一句 reason 和 cautions，citations 來自該商品的 doc_ids。回傳 3 台。
5. `/api/kb/practice/question` 與 `/practice/grade`：出題要像長輩或子女會問的口語問題，來源是知識庫段落；評分 1–3，feedback 指出漏掉的重點，reference_answer 附出處。
6. `kb/warm_cache.py`：把 CONTRACT 第 8 節展示腳本會問到的問題先跑一次，結果存在 `kb/cache/`；`/api/kb/query` 先查快取再檢索。這是現場網路慢時的保險。

## 需要人提供（在回報裡提醒）
- 3–5 份真實熱水器說明書 PDF 與對應的商品資料（品牌、型號、價格），放到 `kb/docs/` 並更新 `kb/data/products.json`。目前 products.json 是「品牌 A/B/C」示意。
- 門市問答 20–30 題：你可以根據說明書草擬，放 `kb/docs/store_qa_draft.md`，標明「草稿，待人工確認」，人確認後才能 ingest。

## 完成後回報
完成哪些、沒完成哪些、命中率與門檻、平均回應時間、已知問題、需要人決定的事。附上啟動指令。
