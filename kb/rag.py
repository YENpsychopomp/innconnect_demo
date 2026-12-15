"""/api/kb/query 的真實實作：檢索 → 門檻 → 只根據段落生成（每個重點標 [n]）→ 出處。

規則（CONTRACT 第 6 節）：
- 最高分低於門檻 → found=false，回固定句子，不呼叫 LLM。
- LLM 說段落裡沒有答案，或回答沒有標任何 [n] → 也當 found=false，不顯示沒出處的答案。
- 沒有 LLM 金鑰時退回「摘錄」：直接引用最相關段落裡的句子，不改寫。
"""
from __future__ import annotations

import hashlib
import json
import re
import time

import config
from retrieve import Hit, get_index, tokens

NO_ANSWER = "NO_ANSWER"


def not_found(mode: str, t0: float) -> dict:
    return {"found": False, "answer": config.NOT_FOUND["customer" if mode == "customer" else "staff"],
            "citations": [], "latency_ms": int((time.time() - t0) * 1000)}


def snippet_of(text: str, query: str, n: int = 80) -> str:
    """段落裡跟問題最相關的一小段，當作出處摘錄。
    掃描版說明書 OCR 後標點很少，一句可能很長，所以長句再用滑動視窗切小段，挑關鍵詞最集中的那段。"""
    q = set(tokens(query))
    sents = [s.strip() for s in re.split(r"(?<=[。！？；!?])|\n", text) if s.strip()]
    if not sents:
        return text[:n]
    cands = []
    for s in sents:
        if len(s) <= n * 1.5:
            cands.append(s)
        else:
            step = max(n // 3, 10)
            cands.extend(s[i:i + n] for i in range(0, len(s) - n // 2, step))
    idf = get_index().idf  # 少見的詞（例如 40a、18a、e5）權重高，常見的「熱水」「水器」權重低
    best = max(cands, key=lambda s: (sum(idf.get(t, 0.0) for t in q & set(tokens(s))), -abs(len(s) - n)))
    return best if len(best) <= n else best[:n] + "…"


def tidy(text: str) -> str:
    """只整理 OCR 留下的格式（不改內容）：溫度符號、範圍、中文之間的半形標點與多餘空白。"""
    text = re.sub(r"\s*[。°º]\s*[Cc](?![A-Za-z])", "°C", text)
    text = re.sub(r"\s*℃", "°C", text)
    text = re.sub(r"(\d)\s*[~～]\s*(\d)", r"\1–\2", text)
    text = re.sub(r"(?<=[^\x00-\x7f])\s*,\s*", "，", text)
    text = re.sub(r"\s*,\s*(?=[^\x00-\x7f])", "，", text)
    text = re.sub(r"(?<=[^\x00-\x7f]) +(?=[^\x00-\x7f])", "", text)
    text = re.sub(r"[ \t]+(?=[。，；：！？）])", "", text)
    text = re.sub(r"[ \t]+\n", "\n", text)
    return text.strip()


def citation(hit: Hit, query: str) -> dict:
    c = hit.chunk
    out = {"doc_id": c["doc_id"], "title": c["title"], "source": c["source"], "snippet": tidy(snippet_of(c["text"], query))}
    if c.get("page"):
        out["page"] = c["page"]
    return out


SYSTEM = {
    "staff": (
        "你是全國電子門市店員的後台助理。只能根據下面編號的資料段落回答，不可以用自己的知識補充，也不可以猜。"
        "每一個重點句子後面都要標出處編號，例如 [1]、[2]。可以跨機型比較。用繁體中文，條列或短段落，不超過 200 字。"
        "只說段落裡有寫的事；段落沒寫的，不要推論或下結論（不要寫「未提及」「不需要」「沒有限制」這類話）。"
        "資料是掃描說明書轉成的文字，排版可能很亂：請改寫成通順的句子，數字與單位照資料寫。"
        f"如果段落裡沒有足以回答問題的內容，只回覆 {NO_ANSWER}，不要回其他字。"
    ),
    "customer": (
        "你在回答 64 歲長輩關於自家家電的問題。只能根據下面編號的資料段落回答，不可以用自己的知識補充，也不可以猜。"
        "用很白話的繁體中文，分步驟（1. 2. 3.），不超過 120 字，每一步後面標出處編號，例如 [1]。"
        "只說段落裡有寫的事；段落沒寫的，不要推論或下結論。"
        "資料是掃描說明書轉成的文字，排版和符號可能很亂：請改寫成通順的句子，數字與單位照資料寫（例如 45–70°C），不要照抄亂碼或單獨列出一串數字。"
        f"如果段落裡沒有足以回答問題的內容，只回覆 {NO_ANSWER}，不要回其他字。"
    ),
}


def product_note(filters: dict) -> str:
    """長輩掃的是哪一台：說明書常涵蓋整個系列，要告訴模型只用這個型號的數值。"""
    pid = filters.get("product_id")
    if not pid:
        return ""
    try:
        items = json.loads(config.PRODUCTS_FILE.read_text(encoding="utf-8"))
    except Exception:
        return ""
    p = next((x for x in items if x.get("product_id") == pid), None)
    if not p:
        return ""
    model = p.get("model", "")
    return (f"顧客的機型：{p['name']}（型號 {model}）。說明書涵蓋多個型號時，容量、功率、電流等數值只能用 {model} 這一列；"
            f"段落裡找不到 {model} 的數值就不要回答那一項。\n\n")


def generate(query: str, mode: str, hits: list[Hit], note: str = "") -> tuple[str, list[int]] | None:
    """回傳（答案, 用到的段落索引）；段落不足以回答時回 None。"""
    import llm
    passages = "\n\n".join(
        f"[{i + 1}]《{h.chunk['title']}》{'第 ' + str(h.chunk['page']) + ' 頁' if h.chunk.get('page') else ''}\n{h.chunk['text']}"
        for i, h in enumerate(hits))
    text = llm.chat([
        {"role": "system", "content": SYSTEM[mode]},
        {"role": "user", "content": f"{note}資料段落：\n{passages}\n\n問題：{query}"},
    ], temperature=0, max_tokens=500).strip()
    # 模型有時答完還在最後補一行 NO_ANSWER：有附出處的內容就保留，只有整段都沒內容才算查不到
    text = re.sub(rf"\s*{NO_ANSWER}\s*", "\n", text).strip()
    if not text or not re.search(r"\[\d+\]", text):
        return None
    text = self_check(text, note + passages)
    used = sorted({int(n) - 1 for n in re.findall(r"\[(\d+)\]", text) if 0 < int(n) <= len(hits)})
    if not used:
        return None
    return text, used


def self_check(answer: str, passages: str) -> str:
    """自我查核：請模型對照段落，刪掉段落沒有直接寫的句子（推論、原因、「未提及」這類說法）。
    查核失敗或刪光了就回原答案；刪光的情況下游會因為沒有 [n] 而變成 found=false。"""
    import llm
    try:
        checked = llm.chat([
            {"role": "system", "content": (
                "你是審稿員。對照資料段落檢查答案：刪掉資料段落裡沒有直接寫的句子或子句，"
                "包括推論、自己補的原因或用途，以及「未提及」「沒有規定」「不需要」這類說資料沒寫什麼的話。"
                "有寫的內容一個字都不要改，保留 [n] 出處編號與條列格式，條列編號可重排。只回修改後的答案，不要解釋。")},
            {"role": "user", "content": f"資料段落：\n{passages}\n\n答案：\n{answer}"},
        ], temperature=0, max_tokens=500).strip()
    except Exception as e:
        print(f"[rag] 自我查核失敗，用原答案：{e}")
        return answer
    return checked if checked and re.search(r"\[\d+\]", checked) else answer


def extractive(query: str, hits: list[Hit]) -> tuple[str, list[int]]:
    """沒有 LLM 時的退路：直接引用段落原句，不改寫。"""
    lines, used = [], []
    for i, h in enumerate(hits[:2]):
        s = snippet_of(h.chunk["text"], query, n=120)
        if s and s not in lines:
            lines.append(f"{s} [{len(used) + 1}]")
            used.append(i)
    return "知識庫原文：\n" + "\n".join(lines), used


def renumber(text: str, used: list[int]) -> str:
    """把答案裡的 [原編號] 換成 citations 的順序 [1]..[k]。"""
    mapping = {old + 1: new + 1 for new, old in enumerate(used)}
    return re.sub(r"\[(\d+)\]", lambda m: f"[{mapping[int(m.group(1))]}]" if int(m.group(1)) in mapping else "", text)


# ---- 快取（warm_cache.py 預熱；現場網路慢時的保險）----
def cache_key(query: str, mode: str, filters: dict) -> str:
    norm = re.sub(r"[\s？?！!。，,]", "", query)
    raw = json.dumps([norm, mode, {k: filters[k] for k in sorted(filters)}], ensure_ascii=False)
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()[:16]


def cache_get(query: str, mode: str, filters: dict) -> dict | None:
    f = config.CACHE_DIR / f"{cache_key(query, mode, filters)}.json"
    if f.exists():
        return json.loads(f.read_text(encoding="utf-8"))["response"]
    return None


def cache_put(query: str, mode: str, filters: dict, response: dict) -> None:
    config.CACHE_DIR.mkdir(parents=True, exist_ok=True)
    f = config.CACHE_DIR / f"{cache_key(query, mode, filters)}.json"
    f.write_text(json.dumps({"query": query, "mode": mode, "filters": filters, "response": response},
                            ensure_ascii=False, indent=1), encoding="utf-8")


# 長輩常見的不同說法 → 說明書裡的用語（只補檢索詞與提示，不改答案內容）
SYNONYMS = [
    (["水太燙", "太燙", "很燙", "溫度設定", "設定溫度", "調溫", "溫度調", "幾度", "水溫", "調熱", "調冷"],
     "調整溫度 設定加熱溫度 上下調整鍵"),
    (["不夠熱", "水不熱", "不熱", "變冷"], "水不熱 異常處理"),
    (["跳電", "跳掉", "斷路器"], "漏電斷路器 無熔絲開關 跳開"),
    (["錯誤", "故障", "代碼", "亂碼", "閃"], "故障代碼 E1 E5 E6"),
    (["清潔", "擦", "髒"], "外殼 清潔 中性清潔劑"),
    (["漏水", "滴水"], "漏水 安全閥 洩壓"),
]


def expand(query: str) -> str:
    return " ".join(extra for keys, extra in SYNONYMS if any(k in query for k in keys))


def answer(query: str, mode: str = "staff", filters: dict | None = None, top_k: int = 5,
           use_cache: bool = True) -> dict:
    t0 = time.time()
    mode = "customer" if mode == "customer" else "staff"
    filters = {k: v for k, v in (filters or {}).items() if v}
    if use_cache and (hit := cache_get(query, mode, filters)):
        return {**hit, "latency_ms": int((time.time() - t0) * 1000)}

    idx = get_index()
    extra = expand(query) if mode == "customer" else ""
    hits = idx.search(f"{query} {extra}".strip(), mode, filters, top_k=max(top_k, 3))
    if not hits or hits[0].score < idx.threshold:
        return not_found(mode, t0)
    # 只把夠相關的段落交給 LLM（最高分的 60% 以上，且不低於門檻的 80%）
    keep = [h for h in hits if h.score >= max(idx.threshold * 0.8, hits[0].score * 0.6)][:top_k]

    text, used = "", []
    if config.HAS_LLM:
        try:
            hint = f"（顧客的說法比較口語，可能是在問：{extra}）" if extra else ""
            gen = generate(query + hint, mode, keep, product_note(filters) if mode == "customer" else "")
            if gen is None:
                return not_found(mode, t0)
            text, used = gen
            text = renumber(text, used)
        except Exception as e:  # LLM 掛掉時不要讓前端拿到 500：退回摘錄
            print(f"[rag] LLM 失敗，改用摘錄：{e}")
    if not used:
        text, used = extractive(query, keep)
    # 長輩模式：引用的段落寫明要由合格電工／技師處理，而答案提到檢修動作 → 補一行說明書原文的提醒（附出處）
    if mode == "customer" and re.search(r"檢查|更換|線路|電熱器|斷路器|溫度控制器|拆", text):
        pro = next((i for i in used if "合格執照" in keep[i].chunk["text"]), None)
        if pro is not None and "技師" not in text:
            text += f"\n說明書註明：以上須由領有合格執照的電工人員或原廠訓練合格的技師處理，請勿自行動手。[{used.index(pro) + 1}]"

    # 出處摘錄依「答案裡引用該段的句子」來挑，讓摘錄真的支持答案
    def claim_of(i: int) -> str:
        n = used.index(i) + 1
        return " ".join(seg for seg in re.split(r"(?<=\])|\n", text) if f"[{n}]" in seg) or query
    return {"found": True, "answer": tidy(text), "citations": [citation(keep[i], claim_of(i)) for i in used],
            "latency_ms": int((time.time() - t0) * 1000)}
