/**
 * Vue 3 应用入口
 * 仅在生产环境注册 PWA Service Worker；开发环境自动注销旧 SW，防止样式缓存污染
 */
import { createApp } from 'vue';
import { Capacitor } from '@capacitor/core';
import './styles/tokens.css';
import './styles/global.css';
import App from './App.vue';
import { initNativeBackHandler } from './lib/nativeBridge.js';
import { navigate, store } from './stores/appStore.js';

if ('serviceWorker' in navigator && !Capacitor.isNativePlatform()) {
  if (import.meta.env.PROD && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  } else {
    // 开发环境主动注销旧版 SW，避免缓存拦截 Vite 模块更新
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => reg.unregister());
    });
  }
}

initNativeBackHandler(store, navigate);
createApp(App).mount('#app');
