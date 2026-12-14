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
    best = max(cands, key=lambda s: (len(q & set(tokens(s))), -abs(len(s) - n)))
    return best if len(best) <= n else best[:n] + "…"


def citation(hit: Hit, query: str) -> dict:
    c = hit.chunk
    out = {"doc_id": c["doc_id"], "title": c["title"], "source": c["source"], "snippet": snippet_of(c["text"], query)}
    if c.get("page"):
        out["page"] = c["page"]
    return out


SYSTEM = {
    "staff": (
        "你是全國電子門市店員的後台助理。只能根據下面編號的資料段落回答，不可以用自己的知識補充，也不可以猜。"
        "每一個重點句子後面都要標出處編號，例如 [1]、[2]。可以跨機型比較。用繁體中文，條列或短段落，不超過 200 字。"
        f"如果段落裡沒有足以回答問題的內容，只回覆 {NO_ANSWER}，不要回其他字。"
    ),
    "customer": (
        "你在回答 64 歲長輩關於自家家電的問題。只能根據下面編號的資料段落回答，不可以用自己的知識補充，也不可以猜。"
        "用很白話的繁體中文，分步驟（1. 2. 3.），不超過 120 字，每一步後面標出處編號，例如 [1]。"
        f"如果段落裡沒有足以回答問題的內容，只回覆 {NO_ANSWER}，不要回其他字。"
    ),
}


def generate(query: str, mode: str, hits: list[Hit]) -> tuple[str, list[int]] | None:
    """回傳（答案, 用到的段落索引）；段落不足以回答時回 None。"""
    import llm
    passages = "\n\n".join(
        f"[{i + 1}]《{h.chunk['title']}》{'第 ' + str(h.chunk['page']) + ' 頁' if h.chunk.get('page') else ''}\n{h.chunk['text']}"
        for i, h in enumerate(hits))
    text = llm.chat([
        {"role": "system", "content": SYSTEM[mode]},
        {"role": "user", "content": f"資料段落：\n{passages}\n\n問題：{query}"},
    ], temperature=0.1, max_tokens=500).strip()
    if not text or NO_ANSWER in text:
        return None
    used = sorted({int(n) - 1 for n in re.findall(r"\[(\d+)\]", text) if 0 < int(n) <= len(hits)})
    if not used:
        return None
    return text, used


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


def answer(query: str, mode: str = "staff", filters: dict | None = None, top_k: int = 5,
           use_cache: bool = True) -> dict:
    t0 = time.time()
    mode = "customer" if mode == "customer" else "staff"
    filters = {k: v for k, v in (filters or {}).items() if v}
    if use_cache and (hit := cache_get(query, mode, filters)):
        return {**hit, "latency_ms": int((time.time() - t0) * 1000)}

    idx = get_index()
    hits = idx.search(query, mode, filters, top_k=max(top_k, 3))
    if not hits or hits[0].score < idx.threshold:
        return not_found(mode, t0)
    # 只把夠相關的段落交給 LLM（最高分的 60% 以上，且不低於門檻的 80%）
    keep = [h for h in hits if h.score >= max(idx.threshold * 0.8, hits[0].score * 0.6)][:top_k]

    text, used = "", []
    if config.HAS_LLM:
        try:
            gen = generate(query, mode, keep)
            if gen is None:
                return not_found(mode, t0)
            text, used = gen
            text = renumber(text, used)
        except Exception as e:  # LLM 掛掉時不要讓前端拿到 500：退回摘錄
            print(f"[rag] LLM 失敗，改用摘錄：{e}")
    if not used:
        text, used = extractive(query, keep)
    return {"found": True, "answer": text.strip(), "citations": [citation(keep[i], query) for i in used],
            "latency_ms": int((time.time() - t0) * 1000)}
