import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // 部署在子路徑時：VITE_BASE=/juchobian/ npm run build（nginx 把 /juchobian/ 去掉前綴轉給後端）
  base: process.env.VITE_BASE || '/',
  server: { proxy: { '/api': 'http://localhost:8000' } },
});
