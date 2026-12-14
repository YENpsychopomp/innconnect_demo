"""門檻評估：對 eval/questions.json 跑檢索，回報命中率，並掃描不同門檻。

用法（在 kb/ 底下）：python eval/run_eval.py [--generate]
  預設只看檢索分數（不呼叫 LLM、很快）；--generate 會走完整 /query 流程（含 LLM），算真正的 found 命中率與平均回應時間。
命中的定義：
  answerable=true  → found=true，且 expect_doc 有填時，出處裡要有該文件
  answerable=false → found=false
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import rag  # noqa: E402
from retrieve import get_index  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--generate", action="store_true")
args = ap.parse_args()

qs = json.loads((Path(__file__).parent / "questions.json").read_text(encoding="utf-8"))["questions"]
idx = get_index()
if not idx.ready:
    sys.exit("kb/index/ 是空的：先放文件到 kb/docs/ 並執行 python ingest.py")
print(f"檢索方式：{idx.method}，目前門檻 {idx.threshold}，段落數 {len(idx.chunks)}\n")

rows = []
for q in qs:
    hits = idx.search(q["q"], q["mode"], q.get("filters", {}), top_k=5)
    top = hits[0].score if hits else 0.0
    top_doc = hits[0].chunk["doc_id"] if hits else None
    rows.append((q, top, top_doc, hits))
    print(f"{'有答案' if q['answerable'] else '沒答案'}  {top:.3f}  {top_doc or '-':<20} {q['q']}")

print("\n門檻掃描（只看檢索分數）：")
best = None
for th in [x / 100 for x in range(20, 96, 5)]:
    ok = 0
    for q, top, top_doc, hits in rows:
        found = top >= th
        if q["answerable"]:
            docs = {h.chunk["doc_id"] for h in hits if h.score >= th}
            ok += found and (not q.get("expect_doc") or q["expect_doc"] in docs)
        else:
            ok += not found
    rate = ok / len(rows)
    print(f"  門檻 {th:.2f}：命中 {ok}/{len(rows)}（{rate:.0%}）")
    if best is None or rate > best[1]:
        best = (th, rate)
print(f"\n建議門檻：{best[0]:.2f}（命中率 {best[1]:.0%}）。寫進 kb/.env 的 KB_THRESHOLD_{'EMBED' if idx.method == 'embedding' else 'LEX'}。")

if args.generate:
    print("\n完整流程（含 LLM）：")
    ok, lat = 0, []
    for q in qs:
        t0 = time.time()
        r = rag.answer(q["q"], q["mode"], q.get("filters", {}), use_cache=False)
        lat.append(time.time() - t0)
        cited = {c["doc_id"] for c in r["citations"]}
        hit = (r["found"] and (not q.get("expect_doc") or q["expect_doc"] in cited)
               and (not q.get("must_contain") or any(k in r["answer"] for k in q["must_contain"]))) if q["answerable"] else not r["found"]
        ok += hit
        print(f"  {'✓' if hit else '✗'} {lat[-1]:.1f}s {q['q']} → {r['answer'][:60]!r}")
    print(f"命中 {ok}/{len(qs)}（{ok / len(qs):.0%}），平均回應 {sum(lat) / len(lat):.1f} 秒")
