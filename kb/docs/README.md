把知識庫原始文件放這裡（人負責蒐集，Claude B 負責解析）：

- manual-*.pdf：產品說明書（audience=public）
- course-*.pdf / .md：廠商教育課程（audience=staff）
- store_qa.md：門市問答 20–30 題（audience=staff，可挑部分標 public）

檔名就是 doc_id 的來源，例如 manual-b-15g.pdf → doc_id "manual-b-15g"。
每份文件在 docs/index.json 登記 title、source、audience、product_id。
