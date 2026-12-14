"""預熱展示腳本（CONTRACT 第 8 節）會問到的問題，結果存 kb/cache/；/api/kb/query 先查快取再檢索。
現場網路慢或 iAI 代理不穩時的保險。換文件或換模型後要重跑（會覆蓋舊快取）。

用法（在 kb/ 底下，KB_MOCK=0 的設定）：python warm_cache.py
"""
import time

import practice
import rag
import recommend

# 展示題與預期結果：(問題, 應該找到答案?, 答案必須包含其中一個字串)。不符預期會重試，三次都不符就警告。
STAFF = [  # /staff 店員問 AI 的範例題（web/src/pages/staff/scenario.ts 的 ASK_EXAMPLES）
    ("即熱式跟儲熱式的電源需求差在哪？", True, ["40A"]),
    ("即熱式電熱水器需要什麼電源？", True, ["40A"]),
    ("買熱水器有政府節能補助嗎？", False, None),
]
CUSTOMER = {  # /qr/:productId 的常見操作（web/src/pages/qr/ProductHelp.tsx 的 COMMON）＋輸入框範例
    "wh-b-15g": [
        ("怎麼調溫度？", True, ["45", "70"]),
        ("螢幕出現 E1、E5、E6 是什麼意思？", True, ["溫度檢知器"]),
        ("多久要保養一次？", True, ["每年", "每一年"]),
        ("停電後設定的溫度會不會跑掉？", True, ["65"]),
        ("可以把溫度調到 70 度嗎？", True, ["70"]),
    ],
}
RECOMMEND_CTX = {  # /staff 候選機型（PrepPage.tsx 送出的 context）
    "household_id": "h-tainan-001", "users": 1, "age": 64, "budget_max": 20000,
    "old_unit": "電熱水器 2015", "notes": ["浴室外牆空間小"],
}
WARN = []


def ok(r, found, must):
    return r["found"] == found and (not must or any(k in r["answer"] for k in must))


def warm(q, mode, f, found, must):
    for _ in range(3):
        r = rag.answer(q, mode, f, use_cache=False)
        if ok(r, found, must):
            break
    rag.cache_put(q, mode, f, r)
    flag = "" if ok(r, found, must) else "  ⚠ 不符預期"
    if flag:
        WARN.append(q)
    print(f"{mode:8} {'找到' if r['found'] else '沒有'}  {f.get('product_id', '')} {q}{flag}")


t0 = time.time()
for q, found, must in STAFF:
    warm(q, "staff", {}, found, must)
for pid, qs in CUSTOMER.items():
    for q, found, must in qs:
        warm(q, "customer", {"product_id": pid}, found, must)
r = recommend.recommend("water_heater", RECOMMEND_CTX, use_cache=False)
recommend.cache_file("water_heater", RECOMMEND_CTX).write_text(
    __import__("json").dumps(r, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"recommend {len(r['candidates'])} 台")
for i in range(1, practice.TOTAL + 1):
    f = practice.config.CACHE_DIR / f"practice_heater-tainan_{i}.json"
    f.unlink(missing_ok=True)
    print(f"practice {i}: {practice.question('heater-tainan', i)['question']}")
print(f"完成，{time.time() - t0:.1f} 秒" + (f"；⚠ {len(WARN)} 題不符預期：{WARN}" if WARN else "；展示題全部符合預期"))
