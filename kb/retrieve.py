"""檢索：讀 kb/index/，依 mode／filters 篩文件，回傳最相近的段落與分數。

有 emb.npy 時用 embedding 餘弦相似度（門檻 THRESHOLD_EMBED）；
沒有時用字詞比對（中文字雙字組＋英數詞的 TF-IDF 餘弦，門檻 THRESHOLD_LEX），讓沒有金鑰時也能動。
"""
from __future__ import annotations

import json
import math
import re
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

import numpy as np

import config

CJK_RUN = re.compile(r"[㐀-鿿豈-﫿]+")
WORD = re.compile(r"[A-Za-z]+|\d+(?:\.\d+)?[A-Za-z]*")
# 問句常見的虛字：含這些字的雙字組不當關鍵詞（「怎麼」「多少」「可以」…）
STOP_CHARS = set("怎麼什嗎呢吧哪請問的是了我你他她要會有可以如何辦多少該能不嗎啊呀喔這那些個一")


def tokens(text: str) -> list[str]:
    text = text.lower()
    out = WORD.findall(text)
    for run in CJK_RUN.findall(text):
        bigrams = [run[i:i + 2] for i in range(len(run) - 1)]
        out.extend(b for b in bigrams if not (set(b) & STOP_CHARS))
        if len(run) == 1 and run not in STOP_CHARS:
            out.append(run)
    return out


@dataclass
class Hit:
    chunk: dict
    score: float


class Index:
    def __init__(self, index_dir: Path = config.INDEX_DIR):
        self.dir = index_dir
        self.chunks: list[dict] = []
        self.emb: np.ndarray | None = None
        self.meta: dict = {}
        self.load()

    @property
    def ready(self) -> bool:
        return bool(self.chunks)

    @property
    def method(self) -> str:
        return "embedding" if self.emb is not None else "lexical"

    @property
    def threshold(self) -> float:
        return config.THRESHOLD_EMBED if self.emb is not None else config.THRESHOLD_LEX

    def load(self) -> None:
        f = self.dir / "chunks.json"
        if not f.exists():
            return
        self.chunks = json.loads(f.read_text(encoding="utf-8"))
        meta = self.dir / "meta.json"
        self.meta = json.loads(meta.read_text(encoding="utf-8")) if meta.exists() else {}
        emb = self.dir / "emb.npy"
        if emb.exists() and config.HAS_EMBED and self.meta.get("embed_model") == config.EMBED_MODEL:
            self.emb = np.load(emb)
        # 字詞索引（語料小，啟動時現算即可）
        docs_tf = [Counter(tokens(f"{c['title']} {c['text']}")) for c in self.chunks]
        df = Counter(t for tf in docs_tf for t in tf)
        n = len(self.chunks)
        self.idf = {t: math.log((n + 1) / (d + 0.5)) for t, d in df.items()}
        self.lex = []
        for tf in docs_tf:
            v = {t: (1 + math.log(c)) * self.idf[t] for t, c in tf.items()}
            norm = math.sqrt(sum(x * x for x in v.values())) or 1.0
            self.lex.append({t: x / norm for t, x in v.items()})
        self.sets = [set(tf) for tf in docs_tf]

    def allowed(self, c: dict, mode: str, filters: dict) -> bool:
        if mode == "customer" and c.get("audience") != "public":
            return False
        pid = filters.get("product_id")
        if pid and mode == "customer" and c.get("product_id") not in (pid, None):
            return False
        if pid and mode == "customer" and c.get("product_id") is None and c.get("source") != "store_qa":
            return False
        cat = filters.get("category")
        if cat and c.get("category") not in (cat, None):
            return False
        doc_ids = filters.get("doc_ids")
        if doc_ids and c["doc_id"] not in doc_ids:
            return False
        return True

    def lexical_scores(self, query: str) -> np.ndarray:
        """分數 = 0.9 × 問題關鍵詞覆蓋率（依 idf 加權）＋ 0.1 × TF-IDF 餘弦。
        覆蓋率比餘弦好設門檻：問題裡的關鍵詞段落裡大多都有，才算找到。"""
        tf = Counter(tokens(query))
        if not tf:
            return np.zeros(len(self.chunks), dtype=np.float32)
        unseen = math.log(len(self.chunks) + 1) + 1  # 語料裡沒出現過的詞：權重最高（問的東西知識庫沒有）
        w = {t: self.idf.get(t, unseen) for t in tf}
        total = sum(w.values())
        q = {t: (1 + math.log(c)) * self.idf.get(t, 0.0) for t, c in tf.items()}
        norm = math.sqrt(sum(x * x for x in q.values())) or 1.0
        out = []
        for d, s in zip(self.lex, self.sets):
            cover = sum(x for t, x in w.items() if t in s) / total
            cos = sum(x / norm * d.get(t, 0.0) for t, x in q.items())
            out.append(0.9 * cover + 0.1 * cos)
        return np.array(out, dtype=np.float32)

    def search(self, query: str, mode: str = "staff", filters: dict | None = None, top_k: int = 5) -> list[Hit]:
        if not self.ready:
            return []
        filters = filters or {}
        if self.emb is not None:
            import llm
            qv = llm.embed([query])[0]
            # 語意＋字面：embedding 分數加上一點關鍵詞覆蓋率，補回「外殼」「戶外」這類字面就對得上、語意卻排不前面的段落
            scores = self.emb @ qv + 0.25 * self.lexical_scores(query)
        else:
            scores = self.lexical_scores(query)
        mask = np.array([self.allowed(c, mode, filters) for c in self.chunks])
        scores = np.where(mask, scores, -1.0)
        order = np.argsort(-scores)[:top_k]
        return [Hit(self.chunks[i], float(scores[i])) for i in order if scores[i] > -1.0]


_INDEX: Index | None = None


def get_index() -> Index:
    global _INDEX
    if _INDEX is None:
        _INDEX = Index()
    return _INDEX


def reload_index() -> Index:
    global _INDEX
    _INDEX = Index()
    return _INDEX
