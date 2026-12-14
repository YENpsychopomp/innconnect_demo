# 知識庫後端（FastAPI）

## 啟動

```bash
cd kb
python -m venv .venv && .venv/Scripts/pip install -r requirements.txt   # macOS/Linux: .venv/bin/pip
.venv/Scripts/python -m uvicorn app:app --port 8000                     # 預設 KB_MOCK=1（mock，斷網備案）
```

真實模式：

```bash
python ingest.py                     # docs/ → index/
KB_MOCK=0 uvicorn app:app --port 8000
```

## 設定（`kb/.env`，已在 .gitignore，**不要 commit**）

```
OPENAI_BASE_URL=https://…/v1     # iAI 代理（OpenAI 相容）
OPENAI_API_KEY=…
LLM_MODEL=…                      # 用 python -c "import llm; print(llm.list_models())" 查可用模型
EMBED_MODEL=…
KB_MOCK=0
KB_THRESHOLD_EMBED=0.45          # 由 eval/run_eval.py 調
KB_THRESHOLD_LEX=0.55
```

| 項目 | 目前選擇 | 備註 |
|---|---|---|
| LLM | `Furen-std` | 12/15 比較：回答通順、約 0.6 秒；`Furen-max` 約 2.5 秒；`Nkust`、`Furen-large` 回傳空內容不能用 |
| Embedding | `Embedding` | iAI 唯一的 embedding 模型（1024 維）；換模型要重跑 `python ingest.py` |

門檻與命中率（12/15，4 份原廠說明書、`eval/questions.json` 15 題）：embedding 門檻 0.45；檢索分數分不開有答案／沒答案，
所以第二關由 LLM 判斷段落是否足以回答（回 `NO_ANSWER` 就 found=false）。檢索用 embedding 分數＋0.25×關鍵詞覆蓋率。
12/15 擴充到 36 題（含長輩 QR 頁 21 題、`must_contain` 檢查關鍵數字）：33/36，沒有答錯的；沒答出來的 3 題都轉門市。
長輩模式會把「顧客的型號」帶進提示，說明書涵蓋整個系列時只用該型號的數值（修掉 EH2010M4 被答成 30G 的錯誤）。
生成後再做一次「自我查核」：請模型刪掉段落沒有直接寫的句子（推論、自補的原因、「未提及」這類說法）。

掃描版說明書的表格 OCR 後欄位順序會亂（曾把 E5／E6 的意思對調）：`docs/ocr_tables.json` 放人工對照原圖逐字轉寫的表格，ingest 時加成同頁段落。
模型偶爾在答案後面多補一行 `NO_ANSWER`：有附出處的內容就保留。生成溫度 0。
`warm_cache.py` 每題有預期結果（找到與否、答案必含字串），不符會重試三次並警告；跑完要看到「展示題全部符合預期」。
12/15 評估 40 題：39/40，沒有答錯的；唯一沒答的「洗澡水不夠熱」轉門市（異常處理表是給技師的電路檢查）。

沒有金鑰時也能跑：檢索改用字詞比對（中文雙字組關鍵詞覆蓋率），回答改成「直接引用原句」，不改寫、不生成。

## 檔案

| 檔案 | 用途 |
|---|---|
| `app.py` | API（格式見 CONTRACT.md 第 6 節）；mock 路徑不要動 |
| `config.py` | 讀 `.env` 與環境變數 |
| `llm.py` | iAI 代理的 chat／embedding（只用 httpx） |
| `ingest.py` | `docs/` 的 PDF／Markdown 切段（300–600 字，保留頁碼）→ `index/`（numpy + json） |
| `retrieve.py` | 依 mode／filters 篩文件後檢索 |
| `rag.py` | `/api/kb/query`：門檻 → 只根據段落生成、每個重點標 [n] → 出處；有快取 |
| `recommend.py` | `/api/kb/recommend`：規則篩商品（人數、預算、空間）→ LLM 依該商品文件寫 reason／cautions；出處只來自該商品的 doc_ids |
| `practice.py` | `/api/kb/practice/question`、`/grade`：依知識庫段落出口語題、1–3 分評分，參考答案附出處 |
| `warm_cache.py` | 預熱展示腳本會問的題目、候選機型、練習題，存 `cache/`（現場網路慢時的保險） |
| `eval/questions.json`、`eval/run_eval.py` | 10 題有答案、5 題沒答案，掃描門檻、算命中率 |

## 文件（`docs/`）

- 檔名＝doc_id，例如 `manual-b-15g.pdf`。每份要在 `docs/index.json` 登記 title、source（manual／course／store_qa）、audience（public／staff）、product_id、category。
- 沒登記的檔案、檔名含 `draft` 的檔案（例如 `store_qa_draft.md`）不會被 ingest。門市問答要人確認後改名為 `store_qa.md` 才會進知識庫。
- customer 模式只查 `audience=public`；有 `product_id` 時只查該產品的文件（加上標 public 的門市問答）。

## 規則

- 最高相似度低於門檻 → `found=false`，回固定句子（staff「不確定，請問專員。」、customer「這題我們請門市回覆您。」），不呼叫 LLM。
- LLM 回 `NO_ANSWER`，或答案裡沒有任何 [n] 出處 → 也當 `found=false`。
- LLM 呼叫失敗 → 退回引用原句，前端不會拿到 500。
