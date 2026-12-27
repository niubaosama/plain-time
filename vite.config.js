import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  base: './',
  plugins: [vue()],
  server: {
    port: 5178,
    host: true,
  },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 4096,
    rollupOptions: {
      output: {
        // 拆出重型第三方库，显著缩短安卓 WebView 首屏解析时间
        manualChunks: {
          vue: ['vue'],
          calendar: ['lunar-javascript', 'chinese-days'],
          icons: ['lucide-vue-next'],
        },
      },
    },
  },
});
