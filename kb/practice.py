"""/api/kb/practice/question 與 /practice/grade。

出題：從知識庫段落挑一段，請 LLM 以長輩或子女的口吻問一個口語問題；結果存 kb/cache/，同一題號每次都一樣。
評分：用題目檢索段落，LLM 依段落給 1–3 分、指出漏掉的重點，參考答案每個重點標 [n]。
沒有 LLM 或知識庫是空的時：出題用 mock 題目；評分用關鍵詞覆蓋率，參考答案直接引用原句。
"""
from __future__ import annotations

import json
import re

import config
from rag import citation, extractive, renumber, snippet_of
from retrieve import get_index, tokens

PERSONAS = ["顧客的媽媽", "顧客的媽媽", "顧客（子女）"]
TOTAL = 3
SCENARIO_TOPICS = {  # 每題從哪個主題挑段落（檢索用），對應熱水器更換情境
    "heater-tainan": ["即熱式 電源 220V 40A 獨立專用 無熔絲開關", "設定溫度 燙傷 安全裝置 自動關閉", "保養 保固 維修 每年"],
}


def _mock_questions() -> list[dict]:
    mock = json.loads((config.ROOT.parent / "web/src/data/mock_kb.json").read_text(encoding="utf-8"))
    return mock["practice"]["questions"]


def question(scenario_id: str, index: int) -> dict:
    index = max(1, min(index, TOTAL))
    f = config.CACHE_DIR / f"practice_{scenario_id}_{index}.json"
    if f.exists():
        return json.loads(f.read_text(encoding="utf-8"))
    persona = PERSONAS[(index - 1) % len(PERSONAS)]
    idx = get_index()
    topics = SCENARIO_TOPICS.get(scenario_id, SCENARIO_TOPICS["heater-tainan"])
    q = None
    asked = []  # 前面幾題已經出過的題目，避免重複
    for j in range(1, index):
        pf = config.CACHE_DIR / f"practice_{scenario_id}_{j}.json"
        if pf.exists():
            asked.append(json.loads(pf.read_text(encoding="utf-8"))["question"])
    if config.HAS_LLM and idx.ready:
        hits = idx.search(topics[(index - 1) % len(topics)], "staff", {"category": "water_heater"}, top_k=3)
        if hits:
            import llm
            try:
                text = llm.chat([{"role": "user", "content": (
                    f"你扮演「{persona}」，64 歲獨居的媽媽家要換熱水器，到全國電子門市問店員。"
                    "根據下面這段資料，問店員一個口語、生活化的問題（25 字內）。要是長輩或子女真的會在意的事："
                    "安全、會不會燙、電費、好不好操作、要不要改電線、保固和保養；不要問安裝工法、管線或零件規格。"
                    "一次只問一件事，答案要能在這段資料裡找到。只回問題本身。"
                    + (f"不要跟這些已經問過的問題重複：{'；'.join(asked)}。" if asked else "") + "\n\n"
                    + "\n".join(h.chunk["text"] for h in hits[:2]))}], temperature=0.7, max_tokens=80).strip()
                q = text.strip("「」\"' \n")
            except Exception as e:
                print(f"[practice] 出題失敗，改用 mock：{e}")
    if not q:
        mq = _mock_questions()[(index - 1) % len(_mock_questions())]
        persona, q = mq["persona"], mq["question"]
    res = {"index": index, "total": TOTAL, "persona": persona, "question": q}
    if config.HAS_LLM and idx.ready:  # 只快取真的生成的題目
        config.CACHE_DIR.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    return res


def grade(q: str, answer: str) -> dict:
    idx = get_index()
    hits = idx.search(q, "staff", {}, top_k=3) if idx.ready else []
    hits = [h for h in hits if h.score >= idx.threshold] if hits else []
    if not hits:
        return {"score": 1, "feedback": "知識庫裡查不到這題的資料，無法評分；正確說法請向專員確認，不要自己推測。",
                "reference_answer": config.NOT_FOUND["staff"], "citations": []}

    if config.HAS_LLM:
        import llm
        passages = "\n\n".join(f"[{i + 1}] {h.chunk['text']}" for i, h in enumerate(hits))
        try:
            d = llm.chat_json([{"role": "user", "content": (
                "你是全國電子門市的教育訓練老師。根據下面的資料段落，評分店員對顧客問題的回答，只能用段落裡的內容判斷，不能自己補充。\n"
                f"資料段落：\n{passages}\n\n顧客問題：{q}\n店員回答：{answer}\n\n"
                '回 JSON：{"score": 1到3的整數（3=重點都有且正確，2=有漏掉重要提醒，1=錯誤或沒回答到）, '
                '"feedback": "40 字內，具體指出漏掉或說錯的重點", '
                '"reference_answer": "用口語回答顧客，80 字內，每個重點後面標出處編號，例如 [1]"}')}],
                temperature=0.1, max_tokens=400)
            ref = str(d.get("reference_answer", "")).strip()
            used = sorted({int(n) - 1 for n in re.findall(r"\[(\d+)\]", ref) if 0 < int(n) <= len(hits)})
            if ref and used:
                return {"score": max(1, min(3, int(d.get("score", 2)))), "feedback": str(d.get("feedback", "")).strip(),
                        "reference_answer": renumber(ref, used), "citations": [citation(hits[i], q) for i in used]}
        except Exception as e:
            print(f"[practice] 評分失敗，改用關鍵詞比對：{e}")

    # 沒有 LLM：參考答案直接引用原句；分數看店員回答涵蓋多少原句裡的關鍵詞
    ref, used = extractive(q, hits)
    key = set()
    for i in used:
        key |= set(tokens(snippet_of(hits[i].chunk["text"], q, n=200)))
    got = len(key & set(tokens(answer))) / (len(key) or 1)
    s = 3 if got >= 0.5 else 2 if got >= 0.2 else 1
    fb = {3: "重點都有提到。", 2: "有回答到一部分，對照參考答案補上漏掉的提醒。", 1: "跟知識庫的重點差比較多，先看參考答案。"}[s]
    return {"score": s, "feedback": fb, "reference_answer": ref, "citations": [citation(hits[i], q) for i in used]}
