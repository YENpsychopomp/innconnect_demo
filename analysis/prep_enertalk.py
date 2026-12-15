"""ENERTALK 插座實測 → web/public/data/fridge_enertalk.json（冰箱，格式見 CONTRACT.md 第 10 節）與 ricecooker_enertalk.json（電鍋）。

資料：ENERTALK dataset（Shin et al., 2019, Scientific Data 6:193），figshare collection 10.6084/m9.figshare.c.4502780，授權 CC0。
原始 zip 放 analysis/raw/（不進 git），例如 analysis/raw/enertalk-dataset-02.zip。

用法（在 repo 根目錄）：python analysis/prep_enertalk.py analysis/raw/enertalk-dataset-02.zip [--baseline-days 14]

計算方式（不修改數值、不插入假異常）：
- 每天讀 <house>/<YYYYMMDD>/01_fridge.parquet.gzip（欄位 active_power[W]、reactive_power、timestamp[ms]，約 15 Hz）
- 相鄰樣本間隔 dt 取 0–1 秒（超過 1 秒視為缺漏、不計入）；覆蓋秒數 = Σdt
- 每日用電 kWh = Σ(P×dt)/3.6e6 × 86400/覆蓋秒數（依覆蓋率換算成整天）；覆蓋率 < 80% 的日子不輸出
- 壓縮機運轉比例 duty = 功率 > 門檻的時間 / 覆蓋秒數；門檻取功率分布兩群（停機約 3.5 W、運轉 90–150 W）中間的空檔
- 定頻（功率兩群分明）→ metric=duty；基準 = 前 N 天 duty 的平均與標準差（母體）
- 規則：基準期之後，超過 平均 + k×標準差 且連續 ≥ M 天 → 那幾天 flag=true
"""
from __future__ import annotations

import argparse
import io
import json
import zipfile
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "web/public/data/fridge_enertalk.json"
THRESHOLD_W = 50.0
K_SIGMA, CONSECUTIVE = 2, 3


def day_stats(df: pd.DataFrame) -> dict:
    p = df["active_power"].to_numpy()
    ts = df["timestamp"].to_numpy()
    order = np.argsort(ts)
    p, ts = p[order], ts[order]
    dt = np.clip(np.diff(ts) / 1000.0, 0, None)
    dt = np.where(dt > 1.0, 0.0, dt)
    covered = float(dt.sum())
    if covered <= 0:
        return {"coverage": 0.0}
    energy_kwh = float((p[:-1] * dt).sum()) / 3.6e6
    on = float(dt[p[:-1] > THRESHOLD_W].sum())
    return {"coverage": covered / 86400, "kwh": energy_kwh * 86400 / covered, "duty": on / covered}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("zip", type=Path)
    ap.add_argument("--baseline-days", type=int, default=14)
    args = ap.parse_args()

    z = zipfile.ZipFile(args.zip)
    names = set(z.namelist())
    house = sorted({n.split("/")[0] for n in names if "/" in n})[0]
    dates = sorted({n.split("/")[1] for n in names if n.count("/") >= 2})
    rows, skipped = [], []
    for d in dates:
        name = f"{house}/{d}/01_fridge.parquet.gzip"
        if name not in names:
            skipped.append({"date": f"{d[:4]}-{d[4:6]}-{d[6:]}", "reason": "沒有冰箱檔"})
            continue
        s = day_stats(pd.read_parquet(io.BytesIO(z.read(name)), columns=["active_power", "timestamp"]))
        date = f"{d[:4]}-{d[4:6]}-{d[6:]}"
        if s["coverage"] < 0.8:
            skipped.append({"date": date, "reason": f"覆蓋率 {s['coverage']:.0%}"})
            continue
        rows.append({"date": date, "kwh": round(s["kwh"], 3), "duty": round(s["duty"], 4), "coverage": round(s["coverage"], 3)})
        print(date, rows[-1])

    n = min(args.baseline_days, len(rows) - 1)
    base = np.array([r["duty"] for r in rows[:n]])
    mean, std = float(base.mean()), float(base.std())
    limit = mean + K_SIGMA * std
    over = [i >= n and r["duty"] > limit for i, r in enumerate(rows)]
    flags = [False] * len(rows)
    i = 0
    while i < len(rows):
        if over[i]:
            j = i
            while j < len(rows) and over[j]:
                j += 1
            if j - i >= CONSECUTIVE:
                for t in range(i, j):
                    flags[t] = True
            i = j
        else:
            i += 1

    out = {
        "placeholder": False,
        "note": "ENERTALK 開放資料集實測（韓國家庭冰箱插座），由 analysis/prep_enertalk.py 計算；未修改數值、未插入異常。",
        "source": {"dataset": "ENERTALK", "house": house, "appliance": "fridge", "license": "CC0",
                   "period": f"{rows[0]['date']} – {rows[-1]['date']}",
                   "citation": "Shin, C. et al. (2019). The ENERTALK dataset, 15 Hz electricity consumption data from 22 houses in Korea. Scientific Data, 6, 193."},
        "fridge_type": "fixed_speed",
        "metric": "duty",
        "threshold_w": THRESHOLD_W,
        "baseline": {"method": f"前 {n} 天運轉比例的平均與標準差（此戶只有 {len(rows)} 天冰箱資料，基準期由 28 天縮為 {n} 天）",
                     "days": n, "mean": round(mean, 4), "std": round(std, 4)},
        "rule": {"k_sigma": K_SIGMA, "consecutive_days": CONSECUTIVE},
        "days": [{"date": r["date"], "kwh": r["kwh"], "duty": r["duty"], "flag": f} for r, f in zip(rows, flags)],
        "coverage": {r["date"]: r["coverage"] for r in rows},
        "skipped_days": skipped,
        "result": {"days_over_limit": int(sum(over)), "flagged_days": int(sum(flags)), "limit_duty": round(limit, 4)},
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    rice_cooker(z, house, dates)
    print(f"\n寫入 {OUT}：{len(rows)} 天，基準 {n} 天 duty 平均 {mean:.3f}、標準差 {std:.3f}，門檻 {limit:.3f}；"
          f"超過門檻 {sum(over)} 天，連續 {CONSECUTIVE} 天以上而標記 {sum(flags)} 天；略過 {skipped}")


RICE_OUT = ROOT / "web/public/data/ricecooker_enertalk.json"
RICE_COOK_W, RICE_WARM_W = 400.0, 20.0  # 功率分布三段：待機 0–3 W、保溫 20–100 W、煮飯 600–690 W


def rice_cooker(z: zipfile.ZipFile, house: str, dates: list[str]) -> None:
    """電鍋：每日用電、煮飯分鐘數、保溫時數。只輸出每日加總，不輸出幾點使用（不記錄作息）。"""
    names = set(z.namelist())
    rows, skipped = [], []
    for d in dates:
        date = f"{d[:4]}-{d[4:6]}-{d[6:]}"
        name = f"{house}/{d}/02_rice-cooker.parquet.gzip"
        if name not in names:
            skipped.append({"date": date, "reason": "沒有電鍋檔"})
            continue
        df = pd.read_parquet(io.BytesIO(z.read(name)), columns=["active_power", "timestamp"]).sort_values("timestamp")
        pw, ts = df["active_power"].to_numpy(), df["timestamp"].to_numpy()
        dt = np.clip(np.diff(ts) / 1000.0, 0, None)
        dt = np.where(dt > 1.0, 0.0, dt)
        cov = float(dt.sum())
        if cov < 0.8 * 86400:
            skipped.append({"date": date, "reason": f"覆蓋率 {cov / 86400:.0%}"})
            continue
        scale = 86400 / cov
        p0 = pw[:-1]
        rows.append({"date": date,
                     "kwh": round(float((p0 * dt).sum()) / 3.6e6 * scale, 3),
                     "cook_min": round(float(dt[p0 > RICE_COOK_W].sum()) * scale / 60, 1),
                     "warm_h": round(float(dt[(p0 > RICE_WARM_W) & (p0 <= RICE_COOK_W)].sum()) * scale / 3600, 2)})
    kwh = [r["kwh"] for r in rows]
    out = {
        "placeholder": False,
        "note": "ENERTALK 開放資料集實測（韓國家庭電鍋插座），由 analysis/prep_enertalk.py 計算；只輸出每日加總，不輸出使用時段。",
        "source": {"dataset": "ENERTALK", "house": house, "appliance": "rice-cooker", "license": "CC0",
                   "period": f"{rows[0]['date']} – {rows[-1]['date']}",
                   "citation": "Shin, C. et al. (2019). The ENERTALK dataset, 15 Hz electricity consumption data from 22 houses in Korea. Scientific Data, 6, 193."},
        "thresholds_w": {"warm": RICE_WARM_W, "cook": RICE_COOK_W},
        "summary": {"days": len(rows), "kwh_mean": round(float(np.mean(kwh)), 3),
                    "cook_min_mean": round(float(np.mean([r["cook_min"] for r in rows])), 1),
                    "warm_h_mean": round(float(np.mean([r["warm_h"] for r in rows])), 2)},
        "days": rows,
        "skipped_days": skipped,
    }
    RICE_OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"寫入 {RICE_OUT}：{len(rows)} 天，{out['summary']}；略過 {skipped}")


if __name__ == "__main__":
    main()
