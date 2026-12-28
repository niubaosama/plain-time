/**
 * Capacitor 原生安卓桥接层
 * 仅在打包为原生 App 时生效，普通浏览器下自动静默跳过，零副作用
 */
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';

/**
 * 同步安卓系统状态栏底色与图标深浅色（贴合日历浅/深主题）
 */
export async function syncNativeStatusBar(isDark) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: isDark ? '#0a0d16' : '#eef3fb' });
    // Capacitor 约定：Style.Light = 浅色底配深色文字图标；Style.Dark = 深色底配浅色文字图标
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
  } catch {
    // 忽略部分定制 ROM 兼容性异常
  }
}

/**
 * 接管安卓物理返回键 / 全面屏侧滑返回手势
 * 优先级：关闭设置抽屉/弹层 -> 返回日历主页 -> 退出应用
 */
export function initNativeBackHandler(store, navigate) {
  if (!Capacitor.isNativePlatform()) return;
  CapApp.addListener('backButton', () => {
    if (store.settingsOpen) {
      store.settingsOpen = false;
      return;
    }
    if (store.ymModalOpen) {
      store.ymModalOpen = false;
      return;
    }
    if (store.route !== 'calendar') {
      navigate('calendar');
      return;
    }
    CapApp.exitApp();
  });
}
