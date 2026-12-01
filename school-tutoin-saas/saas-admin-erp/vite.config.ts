import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: {
    port: 5173,
    host: '127.0.0.1',
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/generated-covers': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/uploaded-pdfs': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
});
