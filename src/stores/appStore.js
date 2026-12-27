/**
 * Vue 3 响应式全局状态仓库
 * 管理路由、选中日期、视图模式、外观偏好、倒数日列表与轻提示 Toast
 */
import { reactive } from 'vue';
import { dateToKey, parseDateKey } from '../lib/calendarEngine.js';
import { syncNativeStatusBar } from '../lib/nativeBridge.js';
import {
  addCountdown,
  deleteCountdown,
  importBackupJson,
  loadCountdowns,
  loadPrefs,
  resetPrefs,
  savePrefs,
  toggleCountdownPin,
} from '../lib/storage.js';

// 按需懒加载的在线字体映射（5 款精选字体：霞鹜文楷走 jsDelivr 屏幕分片版，解决 Google Fonts 404 不生效问题）
const FONT_STYLESHEET_URLS = {
  wenkai: 'https://cdn.jsdelivr.net/npm/lxgw-wenkai-screen-webfont@1.7.0/style.css',
  'noto-sans': 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;600;700&display=swap',
  'noto-serif': 'https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;500;600;700&display=swap',
  xiaowei: 'https://fonts.googleapis.com/css2?family=ZCOOL+XiaoWei&display=swap',
  maru: 'https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@400;500;700&display=swap',
};
const loadedFonts = new Set();
let systemThemeBound = false;

function ensureGoogleFont(fontKey) {
  const href = FONT_STYLESHEET_URLS[fontKey];
  if (!href || loadedFonts.has(fontKey) || typeof document === 'undefined') return;
  loadedFonts.add(fontKey);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}

export const todayKey = dateToKey(new Date());
const todayDate = parseDateKey(todayKey);

let toastTimer = null;

const initialPrefs = loadPrefs();
const VALID_ROUTES = new Set(['calendar', 'year', 'festivals', 'time', 'tools']);
const resolvedInitRoute =
  initialPrefs.defaultRoute === 'countdown'
    ? 'time'
    : VALID_ROUTES.has(initialPrefs.defaultRoute)
      ? initialPrefs.defaultRoute
      : 'calendar';

export const store = reactive({
  route: resolvedInitRoute,
  viewYear: todayDate.getFullYear(),
  viewMonth: todayDate.getMonth() + 1,
  selectedKey: todayKey,
  festivalTab: 'holidays', // 'holidays' | 'terms'
  timeTab: initialPrefs.defaultRoute === 'countdown' ? 'countdown' : 'overview', // 'overview'(时光) | 'countdown'(倒数)
  ymModalOpen: false,
  ymModalMode: 'ym', // 'ym'(选年月) | 'year'(纯选年)
  settingsOpen: false,
  prefs: initialPrefs,
  countdowns: loadCountdowns(),
  toast: {
    visible: false,
    message: '',
    type: 'info', // 'info' | 'success' | 'error'
  },
});

const LAST_SYS_THEME_KEY = 'sushi_cal_last_sys_theme';

/**
 * 启动时检测系统深浅色变化：若系统外观相较上次打开发生了切换，自动同步跟随系统，避免浅/深错位
 */
function syncSystemThemeOnLaunch() {
  if (typeof window === 'undefined' || !window.matchMedia) return;
  const sysTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  try {
    const lastSys = localStorage.getItem(LAST_SYS_THEME_KEY);
    if (lastSys && lastSys !== sysTheme && store.prefs.theme !== 'auto') {
      store.prefs = savePrefs({ theme: sysTheme });
    }
    localStorage.setItem(LAST_SYS_THEME_KEY, sysTheme);
  } catch {
    // 忽略存储异常
  }
}

syncSystemThemeOnLaunch();

/**
 * 同步浅/深主题、4 套色系、字体、字号、动效与聚光设置到 HTML 根节点
 */
export function applyAppearance() {
  const media = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
  const prefersDark = Boolean(media && media.matches);
  const resolved =
    store.prefs.theme === 'auto' ? (prefersDark ? 'dark' : 'light') : store.prefs.theme;

  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.palette = store.prefs.palette || 'aurora';
  root.dataset.siteFont = store.prefs.siteFont || 'system';
  root.dataset.textSize = store.prefs.textSize || 'standard';
  root.dataset.motion = store.prefs.motion || 'standard';

  ensureGoogleFont(store.prefs.siteFont);

  const meta = document.getElementById('meta-theme-color');
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0a0d16' : '#eef3fb');

  // 同步原生安卓 App 状态栏底色与图标深浅色
  syncNativeStatusBar(resolved === 'dark');

  // 跟随系统外观时自动响应系统浅深色切换
  if (!systemThemeBound && media && typeof media.addEventListener === 'function') {
    systemThemeBound = true;
    media.addEventListener('change', () => {
      if (store.prefs.theme === 'auto') applyAppearance();
    });
  }
}

/**
 * 展示统一毛玻璃轻提示 Toast（彻底替代原生 alert）
 */
export function showToast(message, type = 'info') {
  store.toast.message = message;
  store.toast.type = type;
  store.toast.visible = true;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    store.toast.visible = false;
  }, 2400);
}

/**
 * 打开年月 / 纯年份选择弹层
 */
export function openYmModal(mode = 'ym') {
  store.ymModalMode = mode;
  store.ymModalOpen = true;
}

/**
 * 切换主页面（兼容原 'countdown' 路由，自动落入「时光 → 倒数」页签）
 */
export function navigate(route) {
  let targetRoute = route;
  if (route === 'countdown') {
    targetRoute = 'time';
    store.timeTab = 'countdown';
  }
  if (store.route === targetRoute) return;
  store.route = targetRoute;
  const vp = document.querySelector('.page-viewport');
  if (vp) vp.scrollTop = 0;
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/**
 * 选中日期（Vue 局部响应式更新，绝不触发整页闪烁）
 */
export function selectDate(dateKey) {
  const d = parseDateKey(dateKey);
  store.selectedKey = dateKey;
  store.viewYear = d.getFullYear();
  store.viewMonth = d.getMonth() + 1;
}

/**
 * 跳转到日历页并定位到指定日期
 */
export function jumpToCalendarDate(dateKey) {
  selectDate(dateKey);
  navigate('calendar');
}

/**
 * 切换上/下一个月：仅切换浏览月份，不强行替用户框选 1 号或 25 号
 */
export function shiftMonth(step) {
  const next = new Date(store.viewYear, store.viewMonth - 1 + step, 1);
  store.viewYear = next.getFullYear();
  store.viewMonth = next.getMonth() + 1;
}

/**
 * 圆形波纹扩散切换（参考三千集 View Transitions API 实现）
 * @param {Function} updateFn 实际更新状态与 DOM 属性的函数
 * @param {Event} [originEvent] 触发点击事件，用于定位波纹圆心
 */
export function runCircularTransition(updateFn, originEvent) {
  const prefersReduced =
    store.prefs.motion === 'reduced' ||
    (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (typeof document.startViewTransition !== 'function' || prefersReduced) {
    updateFn();
    return;
  }

  let x = window.innerWidth - 64;
  let y = 32;
  if (originEvent && typeof originEvent.clientX === 'number' && (originEvent.clientX || originEvent.clientY)) {
    x = originEvent.clientX;
    y = originEvent.clientY;
  } else if (originEvent?.currentTarget?.getBoundingClientRect) {
    const rect = originEvent.currentTarget.getBoundingClientRect();
    x = rect.left + rect.width / 2;
    y = rect.top + rect.height / 2;
  }

  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );
  const root = document.documentElement;
  root.classList.add('is-theme-switching');

  const transition = document.startViewTransition(() => {
    updateFn();
  });

  transition.ready
    .then(() => {
      root.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 520,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    })
    .catch(() => {});

  transition.finished.finally(() => {
    root.classList.remove('is-theme-switching');
  });
}

/**
 * 更新外观或显示偏好（可选带圆形波纹扩散动效）
 */
export function updatePrefs(partial, originEvent = null) {
  const apply = () => {
    store.prefs = savePrefs(partial);
    applyAppearance();
  };
  if (originEvent && (partial.theme !== undefined || partial.palette !== undefined)) {
    runCircularTransition(apply, originEvent);
  } else {
    apply();
  }
}

/**
 * 切换浅色/深色模式（带三千集同款圆形波纹扩散动效）
 */
export function toggleTheme(originEvent = null) {
  const cur = document.documentElement.dataset.theme;
  updatePrefs({ theme: cur === 'dark' ? 'light' : 'dark' }, originEvent);
}

/**
 * 恢复默认偏好设置（带圆形波纹过渡，保留倒数日数据）
 */
export function resetDefaultPrefs(originEvent = null) {
  const apply = () => {
    store.prefs = resetPrefs();
    applyAppearance();
    showToast('已恢复默认偏好设置', 'success');
  };
  if (originEvent) {
    runCircularTransition(apply, originEvent);
  } else {
    apply();
  }
}

/**
 * 倒数日增删改并同步响应式列表
 */
export function createCountdownItem(payload) {
  addCountdown(payload);
  store.countdowns = loadCountdowns();
  showToast('已添加到倒数日并同步至日历', 'success');
}

export function pinCountdownItem(id) {
  toggleCountdownPin(id);
  store.countdowns = loadCountdowns();
}

export function removeCountdownItem(id) {
  deleteCountdown(id);
  store.countdowns = loadCountdowns();
  showToast('已删除该倒数日', 'info');
}

/**
 * 恢复 JSON 备份数据
 */
export function restoreBackup(jsonText) {
  importBackupJson(jsonText);
  store.prefs = loadPrefs();
  store.countdowns = loadCountdowns();
  applyAppearance();
  showToast('备份已成功恢复', 'success');
}
