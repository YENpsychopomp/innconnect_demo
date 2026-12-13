"""/api/kb/recommend：先用規則篩商品，再請 LLM 依該商品的文件寫 reason／cautions（沒有 LLM 時用商品表的欄位）。

規則：
- 使用人數不超過 fit.users_max；價格不超過 budget_max（超過的排後面，並在 cautions 註明）
- notes 提到空間小 → 體積小的機型加分
- 每台的 citations 只來自該商品 doc_ids 的段落；查不到就給空陣列（前端會顯示「沒有找到出處」）
"""
from __future__ import annotations

import hashlib
import json

import config
from rag import citation
from retrieve import get_index


def load_products(category: str) -> list[dict]:
    items = json.loads(config.PRODUCTS_FILE.read_text(encoding="utf-8"))
    return [p for p in items if p.get("category") == category]


def score(p: dict, ctx: dict) -> tuple[float, list[str]]:
    s, notes = 0.0, []
    users = int(ctx.get("users") or 1)
    if users <= p.get("fit", {}).get("users_max", 99):
        s += 2
    else:
        notes.append(f"建議 {p['fit']['users_max']} 人以下使用，家中 {users} 人")
    budget = ctx.get("budget_max")
    if budget and p.get("price", 0) > budget:
        s -= 3
        notes.append("超出預算")
    text = " ".join(ctx.get("notes") or [])
    pros = " ".join(p.get("pros") or [])
    if "空間小" in text and ("體積小" in pros or "空間小" in pros):
        s += 1.5
    if not p.get("requires"):
        s += 0.5
    return s, notes


def rule_reason(p: dict, ctx: dict) -> str:
    who = "獨居" if int(ctx.get("users") or 1) == 1 else f"{ctx.get('users')} 人使用"
    pros = p.get("pros") or []
    return f"{who}；" + "、".join(pros[:2]) if pros else who


def rule_cautions(p: dict, extra: list[str]) -> list[str]:
    out = [r if r.startswith(("確認", "需")) else f"需確認 {r}" for r in p.get("requires") or []]
    out += list(p.get("cons") or [])
    return out + extra


def llm_text(p: dict, ctx: dict, hits) -> tuple[str, list[str]] | None:
    import llm
    passages = "\n".join(f"[{i + 1}] {h.chunk['text']}" for i, h in enumerate(hits)) or "（沒有文件段落）"
    prompt = (
        "你是全國電子門市店員的後台助理，要替店員整理一台候選熱水器。只能根據「商品資料」與「文件段落」，不能自己補充規格。\n"
        f"顧客情況：{json.dumps(ctx, ensure_ascii=False)}\n"
        f"商品資料：{json.dumps({k: p[k] for k in ('name', 'type', 'pros', 'cons', 'requires', 'fit') if k in p}, ensure_ascii=False)}\n"
        f"文件段落：\n{passages}\n\n"
        '回 JSON：{"reason": "一句話（30 字內）說明為什麼適合這位顧客", "cautions": ["安裝或使用要先確認的事，每項 20 字內，最多 3 項"]}'
    )
    try:
        d = llm.chat_json([{"role": "user", "content": prompt}], temperature=0.1, max_tokens=300)
        reason = str(d.get("reason", "")).strip()
        cautions = [str(c).strip() for c in d.get("cautions", []) if str(c).strip()][:3]
        return (reason, cautions) if reason else None
    except Exception as e:
        print(f"[recommend] LLM 失敗，改用商品表欄位：{e}")
        return None


def cache_file(category: str, ctx: dict):
    raw = json.dumps([category, ctx], ensure_ascii=False, sort_keys=True)
    return config.CACHE_DIR / f"recommend_{hashlib.sha1(raw.encode('utf-8')).hexdigest()[:16]}.json"


def recommend(category: str, ctx: dict, n: int = 3, use_cache: bool = True) -> dict:
    f = cache_file(category, ctx)
    if use_cache and f.exists():
        return json.loads(f.read_text(encoding="utf-8"))
    ranked = sorted(((score(p, ctx), p) for p in load_products(category)), key=lambda x: -x[0][0])[:n]
    idx = get_index()
    query = "安裝條件 電源 空間 適合人數 " + " ".join(ctx.get("notes") or [])
    out = []
    for (s, extra), p in ranked:
        hits = idx.search(query, "staff", {"doc_ids": p.get("doc_ids") or ["__none__"]}, top_k=2) if idx.ready else []
        hits = [h for h in hits if h.score >= idx.threshold * 0.6]
        gen = llm_text(p, ctx, hits) if config.HAS_LLM else None
        reason, cautions = gen if gen else (rule_reason(p, ctx), rule_cautions(p, []))
        out.append({"product_id": p["product_id"], "name": p["name"], "reason": reason,
                    "cautions": cautions + [e for e in extra if e not in cautions], "price": p["price"],
                    "citations": [citation(h, query) for h in hits]})
    res = {"candidates": out}
    if use_cache:
        config.CACHE_DIR.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    return res
