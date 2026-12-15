"""揪厝邊 DEMO 知識庫後端。

KB_MOCK=1（預設）：所有端點回傳 web/src/data/mock_kb.json，是現場斷網的備案，不要弄壞。
KB_MOCK=0：真的檢索／推薦／出題評分（rag.py、recommend.py、practice.py），回應格式以 CONTRACT.md 第 6 節為準。
金鑰與模型放 kb/.env（不進 git），見 kb/README.md。

啟動：uvicorn app:app --host 0.0.0.0 --port 8000
部署：先 cd ../web && npm run build，本服務會一併提供 ../web/dist 靜態檔（同一個網址）。
"""
import json
import os
import time
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import config  # 先讀 kb/.env

ROOT = Path(__file__).parent
MOCK = config.MOCK
MOCK_DATA = json.loads((ROOT.parent / "web/src/data/mock_kb.json").read_text(encoding="utf-8"))
PRODUCTS_FILE = config.PRODUCTS_FILE
if not PRODUCTS_FILE.exists():
    PRODUCTS_FILE = ROOT.parent / "web/src/data/products.json"

app = FastAPI(title="juchobian-kb")


class QueryReq(BaseModel):
    query: str
    mode: str = "staff"            # staff | customer
    filters: dict[str, str] = {}
    top_k: int = 5


class RecommendReq(BaseModel):
    category: str
    context: dict = {}


class PracticeQReq(BaseModel):
    scenario_id: str = "heater-tainan"
    index: int = 1


class PracticeGradeReq(BaseModel):
    question: str
    answer: str


@app.get("/api/health")
def health():
    return {"ok": True, "mode": "mock" if MOCK else "live"}


@app.get("/api/products")
def products(category: str | None = None):
    items = json.loads(PRODUCTS_FILE.read_text(encoding="utf-8"))
    return [p for p in items if category is None or p["category"] == category]


@app.get("/api/floorplan/jobs")
def floorplan_jobs():
    """轉接 3D 平面圖服務的完成清單（對方沒開 CORS，瀏覽器不能直接讀）。連不到就回空清單＋ok=false。"""
    import httpx
    try:
        r = httpx.get(config.FLOORPLAN_URL + "api/jobs", timeout=6)
        r.raise_for_status()
        jobs = sorted(r.json(), key=lambda j: j.get("finished") or j.get("mtime") or 0, reverse=True)
        keep = ("job_id", "finished", "mtime", "rooms", "warnings")
        return {"ok": True, "base": config.FLOORPLAN_URL, "jobs": [{k: j.get(k) for k in keep} for j in jobs]}
    except Exception as e:
        return {"ok": False, "base": config.FLOORPLAN_URL, "jobs": [], "error": str(e)[:200]}


@app.post("/api/kb/query")
def kb_query(req: QueryReq):
    t0 = time.time()
    if MOCK:
        q = MOCK_DATA["query"]
        has = lambda ks: any(k in req.query for k in ks)  # noqa: E731
        if req.mode == "customer" and not has(q["not_found_keywords"]):
            more = next((m for m in q.get("customer_more", []) if has(m["keywords"])), None)
            if more:
                return {k: v for k, v in more.items() if k != "keywords"}
        topic = q["customer_keywords"] if req.mode == "customer" else q["staff_keywords"]
        miss = has(q["not_found_keywords"]) or not has(topic)
        key = ("not_found_" if miss else "default_") + ("staff" if req.mode == "staff" else "customer")
        return {**q[key], "latency_ms": int((time.time() - t0) * 1000)}
    import rag
    return rag.answer(req.query, req.mode, req.filters, req.top_k)


@app.post("/api/kb/recommend")
def kb_recommend(req: RecommendReq):
    if MOCK:
        return MOCK_DATA["recommend"]
    import recommend
    return recommend.recommend(req.category, req.context)


@app.post("/api/kb/practice/question")
def practice_question(req: PracticeQReq):
    qs = MOCK_DATA["practice"]["questions"]
    if MOCK:
        q = qs[(req.index - 1) % len(qs)]
        return {"index": req.index, "total": len(qs), **q}
    import practice
    return practice.question(req.scenario_id, req.index)


@app.post("/api/kb/practice/grade")
def practice_grade(req: PracticeGradeReq):
    if MOCK:
        return MOCK_DATA["practice"]["grade"]
    import practice
    return practice.grade(req.question, req.answer)


@app.exception_handler(NotImplementedError)
def not_impl(_: Request, exc: NotImplementedError):
    return JSONResponse(status_code=501, content={"error": str(exc)})


# ---- 前端靜態檔（部署用；SPA 路由一律回 index.html）----
DIST = Path(os.getenv("KB_DIST", ROOT.parent / "web/dist"))  # 可用 KB_DIST 指定別的建置目錄
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.api_route("/{full_path:path}", methods=["GET", "HEAD"])  # HEAD：連結預覽、監控工具會先送
    def spa(full_path: str):
        f = DIST / full_path
        return FileResponse(f if f.is_file() else DIST / "index.html")
