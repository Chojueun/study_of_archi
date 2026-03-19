import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR setup
      hmr: process.env.DISABLE_HMR !== 'true',
      proxy: {
        // 로컬 개발 시 Express 프록시 서버로 전달
        "/api": {
          target: env.VITE_API_PROXY_TARGET || "http://localhost:8787",
          changeOrigin: true,
        },
      },
    },
  };
});
