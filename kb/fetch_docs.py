"""依 docs/sources.json 從原廠網站下載說明書 PDF 到 kb/docs/（PDF 不進 git）。"""
import json
from pathlib import Path

import httpx

DOCS = Path(__file__).parent / "docs"
for doc_id, s in json.loads((DOCS / "sources.json").read_text(encoding="utf-8")).items():
    if doc_id.startswith("_") or not s.get("url"):
        continue
    f = DOCS / f"{doc_id}.pdf"
    if f.exists():
        print(f"已存在：{f.name}")
        continue
    r = httpx.get(s["url"], headers={"User-Agent": "Mozilla/5.0"}, follow_redirects=True, timeout=120)
    r.raise_for_status()
    f.write_bytes(r.content)
    print(f"下載：{f.name}（{len(r.content) // 1024} KB）")
