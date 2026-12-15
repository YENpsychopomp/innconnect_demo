"""設定：讀 kb/.env（不進 git）與環境變數。其他模組一律從這裡拿設定。"""
import os
from pathlib import Path

ROOT = Path(__file__).parent


def _load_env_file(path: Path) -> None:
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


_load_env_file(ROOT / ".env")

MOCK = os.getenv("KB_MOCK", "1") == "1"

BASE_URL = os.getenv("OPENAI_BASE_URL", "").rstrip("/")
API_KEY = os.getenv("OPENAI_API_KEY", "")
LLM_MODEL = os.getenv("LLM_MODEL", "")
EMBED_MODEL = os.getenv("EMBED_MODEL", "")
HAS_LLM = bool(BASE_URL and API_KEY and LLM_MODEL)
HAS_EMBED = bool(BASE_URL and API_KEY and EMBED_MODEL)

DOCS_DIR = Path(os.getenv("KB_DOCS_DIR", ROOT / "docs"))
INDEX_DIR = Path(os.getenv("KB_INDEX_DIR", ROOT / "index"))
CACHE_DIR = Path(os.getenv("KB_CACHE_DIR", ROOT / "cache"))
PRODUCTS_FILE = ROOT / "data/products.json"

# 檢索門檻：最高分低於門檻 → found=false，不呼叫 LLM。數值由 eval/run_eval.py 調整後寫進 README。
THRESHOLD_EMBED = float(os.getenv("KB_THRESHOLD_EMBED", "0.45"))
THRESHOLD_LEX = float(os.getenv("KB_THRESHOLD_LEX", "0.25"))  # 12/15 以 4 份原廠說明書、15 題調整：有答案最低約 0.30，沒答案最高 0.19

NOT_FOUND = {"staff": "不確定，請問專員。", "customer": "這題我們請門市回覆您。"}

# 住家 3D 平面圖服務（顧客上傳照片／影片 → 3D 平面圖）；店員端選檔用 /api/floorplan/jobs 轉接它的清單
FLOORPLAN_URL = os.getenv("FLOORPLAN_URL", "https://eric47.iai.nkust.edu.tw/f45b7453-4532-4acb-a9fd-75943ba1e014/").rstrip("/") + "/"
