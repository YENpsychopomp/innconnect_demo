"""把 kb/docs/ 的 PDF／Markdown 切段、算 embedding，存成 kb/index/（numpy + json，不架資料庫）。

用法：
    python ingest.py                 # 讀 docs/，寫 index/
    python ingest.py --docs D --out O
    python ingest.py --no-embed      # 沒有 iAI 金鑰時只建文字索引（檢索改用字詞比對）

docs/index.json 登記每份文件（key = doc_id = 檔名去副檔名）：
    { "manual-b-15g": { "title": "…", "source": "manual|course|store_qa", "audience": "public|staff",
                        "product_id": "wh-b-15g", "category": "water_heater" } }
沒登記的檔案、檔名含 draft 的檔案（例如待人工確認的 store_qa_draft.md）一律略過。
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
from pathlib import Path

import numpy as np

import config

CJK = r"㐀-鿿豈-﫿"
MIN_CHARS, TARGET_CHARS, MAX_CHARS = 300, 450, 600


def clean(text: str) -> str:
    text = text.replace("　", " ").replace("\xa0", " ")
    text = re.sub(rf"(?<=[{CJK}])[ \t]+(?=[{CJK}])", "", text)   # PDF 常在中文字間插空白
    text = re.sub(r"(?:\.{4,}|…{2,}|·{4,})\s*\d*", " ", text)      # 目錄的點線與頁碼
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n\s*\n+", "\n\n", text)
    return text.strip()


def units_of(text: str) -> list[str]:
    parts = re.split(r"(?<=[。！？；!?])|\n+", text)
    return [p.strip() for p in parts if p and p.strip()]


def join(a: str, b: str) -> str:
    if not a:
        return b
    if re.match(rf"[{CJK}，。、；：！？（）]", a[-1]) or re.match(rf"[{CJK}，。、；：！？（）]", b[0]):
        return a + b
    return a + " " + b


def chunk_text(text: str) -> list[str]:
    chunks, buf = [], ""
    for u in units_of(text):
        while len(u) > MAX_CHARS:                      # 超長的一句（表格常見）硬切
            if buf:
                chunks.append(buf); buf = ""
            chunks.append(u[:TARGET_CHARS]); u = u[TARGET_CHARS:]
        if buf and len(buf) + len(u) > MAX_CHARS and len(buf) >= MIN_CHARS:
            chunks.append(buf); buf = ""
        buf = join(buf, u)
        if len(buf) >= TARGET_CHARS:
            chunks.append(buf); buf = ""
    if buf:
        if chunks and len(buf) < MIN_CHARS // 2 and len(chunks[-1]) + len(buf) <= MAX_CHARS + 100:
            chunks[-1] = join(chunks[-1], buf)
        else:
            chunks.append(buf)
    return chunks


def ocr_clean(text: str) -> str:
    """Windows OCR 會在每個中文字之間加空白；兩邊都是非 ASCII 字元時把空白拿掉。不改任何文字。"""
    text = re.sub(r"(?<=[^\x00-\x7f]) +(?=[^\x00-\x7f])", "", text)
    text = re.sub(r"(?<=[^\x00-\x7f]) +(?=[,.;:!?)])|(?<=[(]) +(?=[^\x00-\x7f])", "", text)
    return text


def ocr_page(page, grid: tuple[int, int], dpi: int = 220) -> str:
    """掃描版說明書：把一頁切成 rows×cols 格（一張 PDF 頁常是兩頁或八頁拼版），逐格用 Windows 內建 OCR（zh-Hant-TW）。"""
    import io

    import winocr
    from PIL import Image
    img = Image.open(io.BytesIO(page.get_pixmap(dpi=dpi).tobytes("png")))
    rows, cols = grid
    w, h = img.size
    out = []
    for r in range(rows):
        for c in range(cols):
            tile = img.crop((c * w // cols, r * h // rows, (c + 1) * w // cols, (r + 1) * h // rows))
            res = winocr.recognize_pil_sync(tile, "zh-Hant-TW")
            out.append("\n".join(ocr_clean(l["text"]) for l in res["lines"]))
    return "\n\n".join(out)


def read_pdf(path: Path, grid: tuple[int, int] = (1, 1)) -> list[tuple[int, str]]:
    """有文字層就直接讀；沒有（掃描圖）就 OCR。OCR 結果快取在 docs/.ocr/<doc_id>.json，部署主機不用再跑 OCR。"""
    import pymupdf
    cache_f = path.parent / ".ocr" / f"{path.stem}.json"
    cache = json.loads(cache_f.read_text(encoding="utf-8")) if cache_f.exists() else {}
    doc = pymupdf.open(str(path))
    pages, dirty = [], False
    for i, page in enumerate(doc):
        text = page.get_text().strip()
        if len(text) < 20:
            key = f"{i + 1}@{grid[0]}x{grid[1]}"
            if key not in cache:
                print(f"  OCR {path.name} 第 {i + 1}/{doc.page_count} 頁")
                cache[key] = ocr_page(page, grid)
                dirty = True
            text = cache[key]
        pages.append((i + 1, clean(text)))
    if dirty:
        cache_f.parent.mkdir(exist_ok=True)
        cache_f.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
    return pages


def read_md(path: Path) -> list[tuple[str | None, str]]:
    """以標題切節；每節回傳（標題, 內文）。"""
    text = path.read_text(encoding="utf-8")
    text = re.sub(r"^---\n.*?\n---\n", "", text, flags=re.S)
    sections, head, body = [], None, []
    for line in text.splitlines():
        m = re.match(r"^#{1,6}\s+(.*)", line)
        if m:
            if body:
                sections.append((head, clean("\n".join(body))))
            head, body = m.group(1).strip(), []
        else:
            body.append(line)
    if body:
        sections.append((head, clean("\n".join(body))))
    return [(h, b) for h, b in sections if b]


def build_chunks(docs_dir: Path) -> tuple[list[dict], list[dict]]:
    reg_file = docs_dir / "index.json"
    registry = json.loads(reg_file.read_text(encoding="utf-8")) if reg_file.exists() else {}
    tables_file = docs_dir / "ocr_tables.json"
    tables = json.loads(tables_file.read_text(encoding="utf-8")) if tables_file.exists() else {}
    chunks, docs = [], []
    for path in sorted(docs_dir.iterdir()):
        if path.suffix.lower() not in {".pdf", ".md", ".txt"} or path.name.lower() == "readme.md":
            continue
        doc_id = path.stem
        if "draft" in doc_id.lower():
            print(f"略過草稿（待人工確認）：{path.name}")
            continue
        meta = registry.get(doc_id)
        if not meta:
            print(f"略過：{path.name} 沒有在 index.json 登記", file=sys.stderr)
            continue
        base = {"doc_id": doc_id, "title": meta["title"], "source": meta.get("source", "manual"),
                "audience": meta.get("audience", "staff"), "product_id": meta.get("product_id"),
                "category": meta.get("category")}
        n0 = len(chunks)
        if path.suffix.lower() == ".pdf":
            for page, text in read_pdf(path, tuple(meta.get("ocr_grid", (1, 1)))):
                for t in chunk_text(text):
                    if len(t) >= 30:
                        chunks.append({**base, "page": page, "text": t})
        else:
            for head, body in read_md(path):
                for t in chunk_text(body):
                    chunks.append({**base, "page": None, "section": head, "text": f"{head}：{t}" if head else t})
        for t in tables.get(doc_id, []):  # 人工對照原圖轉寫的表格（OCR 順序會亂的部分）
            chunks.append({**base, "page": t["page"], "section": t["label"], "text": f"【{t['label']}，表格轉寫已對照原圖】{t['text']}"})
        docs.append({**base, "file": path.name, "chunks": len(chunks) - n0})
        print(f"{path.name}: {len(chunks) - n0} 段")
    for i, c in enumerate(chunks):
        c["id"] = i
    return chunks, docs


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--docs", type=Path, default=config.DOCS_DIR)
    ap.add_argument("--out", type=Path, default=config.INDEX_DIR)
    ap.add_argument("--no-embed", action="store_true")
    args = ap.parse_args()

    t0 = time.time()
    chunks, docs = build_chunks(args.docs)
    args.out.mkdir(parents=True, exist_ok=True)
    emb_file = args.out / "emb.npy"
    embed_model = None
    if chunks and config.HAS_EMBED and not args.no_embed:
        import llm
        m = llm.embed([f"{c['title']}\n{c['text']}" for c in chunks])
        np.save(emb_file, m)
        embed_model = config.EMBED_MODEL
    elif emb_file.exists():
        emb_file.unlink()
    (args.out / "chunks.json").write_text(json.dumps(chunks, ensure_ascii=False, indent=1), encoding="utf-8")
    (args.out / "meta.json").write_text(json.dumps({
        "created": time.strftime("%Y-%m-%d %H:%M:%S"), "embed_model": embed_model, "n_chunks": len(chunks),
        "docs": docs}, ensure_ascii=False, indent=1), encoding="utf-8")
    lens = [len(c["text"]) for c in chunks] or [0]
    print(f"完成：{len(docs)} 份文件、{len(chunks)} 段（{min(lens)}–{max(lens)} 字，平均 {sum(lens) // len(lens)}），"
          f"embedding={'有（' + embed_model + '）' if embed_model else '無，改用字詞比對'}，{time.time() - t0:.1f} 秒")


if __name__ == "__main__":
    main()
