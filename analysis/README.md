# 冰箱插座資料分析（Claude C 負責，P2）

把公開資料集離線處理成前端用的小 JSON。原始資料放 `analysis/raw/`（不進 git）。

- `prep_enertalk.py` → `web/public/data/fridge_enertalk.json`（DEMO 冰箱頁的曲線）
- `validate_refit.py` → `web/public/data/refit_validation.json`（計畫書表 9 的驗證數字）

輸出格式以 CONTRACT.md 第 10 節為準，現有檔案是佔位版本（placeholder=true）。
