<template>
  <!-- 柔雾微渐变氛围光斑背景 -->
  <div class="ambient-bg" aria-hidden="true">
    <span class="ambient-orb orb-1"></span>
    <span class="ambient-orb orb-2"></span>
    <span class="ambient-orb orb-3"></span>
  </div>

  <div class="app-shell">
    <!-- 电脑端：4-Tab 居中悬浮毛玻璃导航 + 右上角独立深浅色 & 设置按钮 -->
    <header class="desktop-topbar" aria-label="主导航">
      <button class="brand-pill" type="button" @click="navigate('calendar')">
        <span class="brand-mark" aria-hidden="true">
          <CalendarDays :size="15" :stroke-width="2.1" />
        </span>
        <span class="brand-name">日历</span>
      </button>

      <nav
        class="floating-nav"
        aria-label="页面切换"
        :style="{ '--pill-count': navItems.length, '--active-index': activeNavIndex }"
      >
        <span class="pill-glider" aria-hidden="true"></span>
        <button
          v-for="item in navItems"
          :key="item.id"
          type="button"
          class="fnav-btn"
          :class="{ 'is-active': store.route === item.id }"
          @click="navigate(item.id)"
        >
          <component :is="item.icon" :size="16" :stroke-width="1.9" />
          <span>{{ item.label }}</span>
        </button>
      </nav>

      <div class="topbar-utils">
        <button
          class="icon-circle-btn"
          type="button"
          :title="isDark ? '切换到浅色模式' : '切换到深色模式'"
          aria-label="切换深浅主题"
          @click="toggleTheme($event)"
        >
          <Sun v-if="isDark" :size="17" :stroke-width="1.9" />
          <Moon v-else :size="17" :stroke-width="1.9" />
        </button>
        <button
          class="icon-circle-btn"
          :class="{ 'is-active-util': store.settingsOpen }"
          type="button"
          title="外观与设置 (,)"
          aria-label="打开设置"
          @click="store.settingsOpen = !store.settingsOpen"
        >
          <SlidersHorizontal :size="17" :stroke-width="1.9" />
        </button>
      </div>
    </header>

    <!-- 主视口（手机端原生独立滚动容器 + 原生 touch 左右滑切换 5 个主菜单，彻底避免安卓 pointercancel 吞手势） -->
    <main
      class="page-viewport"
      @touchstart.passive="onNavTouchStart"
      @touchmove.passive="onNavTouchMove"
      @touchend.passive="onNavTouchEnd"
      @touchcancel.passive="navTouchStart = null"
    >
      <Transition :name="effectiveRouteTransition">
        <component :is="activeComponent" :key="displayedRoute" />
      </Transition>
    </main>

    <!-- 手机端：分离式悬浮 Dock（Teleport 至 body 顶层，确保打开左侧设置页时右下角设置钮可连点开关） -->
    <Teleport to="body">
      <div class="mobile-dock-wrap" :class="{ 'has-settings-open': store.settingsOpen }">
        <nav
          ref="mobileTabbarRef"
          class="mobile-tabbar"
          :class="{ 'is-dock-dragging': dockDragging }"
          aria-label="底部导航"
          :style="{ '--pill-count': navItems.length, '--active-index': activeNavIndex }"
          @touchstart.passive="onDockTouchStart"
          @touchmove="onDockTouchMove"
          @touchend.passive="onDockTouchEnd"
          @touchcancel.passive="onDockTouchEnd"
        >
          <span
            class="pill-glider is-mobile"
            :class="{ 'is-liquid-active': dockDragging }"
            :style="dockGliderStyle"
            aria-hidden="true"
          ></span>
          <button
            v-for="(item, idx) in navItems"
            :key="item.id"
            type="button"
            class="tab-btn"
            :class="{
              'is-active': dockDragging ? dockHoverIndex === idx : store.route === item.id,
            }"
            @click="navigate(item.id)"
          >
            <component :is="item.icon" :size="18" :stroke-width="1.9" />
            <span>{{ item.label }}</span>
          </button>
        </nav>

        <button
          class="mobile-settings-dock"
          :class="{ 'is-active': store.settingsOpen }"
          type="button"
          aria-label="打开设置"
          @click="store.settingsOpen = !store.settingsOpen"
        >
          <SlidersHorizontal :size="19" :stroke-width="1.9" />
        </button>
      </div>

      <!-- 独立快捷「今」悬浮组件：只要当前不在今天，即在设置按钮上方优雅浮现，一键直达今日 -->
      <Transition name="today-fab-pop">
        <button
          v-if="showQuickTodayFab"
          class="quick-today-fab"
          type="button"
          aria-label="快速回到今天"
          title="回到今天 (T)"
          @click="quickBackToToday"
        >
          <span>今</span>
        </button>
      </Transition>
    </Teleport>
  </div>

  <!-- 全局弹层与独立设置抽屉 -->
  <YmPickerModal />
  <SettingsDrawer />
  <GlassToast />
</template>

<script setup>
/**
 * 日历根组件（5-Tab 主导航 + 独立设置抽屉 + 全套桌面端快捷键）
 */
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  CalendarDays,
  CalendarRange,
  Clock,
  Palmtree,
  SlidersHorizontal,
  Wrench,
  Moon,
  Sun,
} from 'lucide-vue-next';
import {
  applyAppearance,
  jumpToCalendarDate,
  navigate,
  selectDate,
  shiftMonth,
  store,
  todayKey,
  toggleTheme,
} from './stores/appStore.js';
import CalendarView from './views/CalendarView.vue';
// 等首屏绘制后再预取其他菜单，第一次切换也能直接进入。
const pageLoaders = [
  () => import('./views/YearView.vue'),
  () => import('./views/FestivalsView.vue'),
  () => import('./views/TimeView.vue'),
  () => import('./views/ToolsView.vue'),
];
const [YearView, FestivalsView, TimeView, ToolsView] = pageLoaders.map((loader) => defineAsyncComponent(loader));
import YmPickerModal from './components/ui/YmPickerModal.vue';
import SettingsDrawer from './components/ui/SettingsDrawer.vue';
import GlassToast from './components/ui/GlassToast.vue';

// 5 栏主导航：日历 -> 年历 -> 假期 -> 时光 -> 工具
const navItems = [
  { id: 'calendar', label: '日历', icon: CalendarDays, component: CalendarView },
  { id: 'year', label: '年历', icon: CalendarRange, component: YearView },
  { id: 'festivals', label: '假期', icon: Palmtree, component: FestivalsView },
  { id: 'time', label: '时光', icon: Clock, component: TimeView },
  { id: 'tools', label: '工具', icon: Wrench, component: ToolsView },
];

// 第一次进尚未加载的菜单时，旧内容保留到新页面准备好。
const displayedRoute = ref(store.route);
watch(() => store.route, async (route) => {
  const index = navItems.findIndex((item) => item.id === route);
  const load = pageLoaders[index - 1];
  if (load) await load().catch(() => {});
  if (store.route === route) displayedRoute.value = route;
});

const activeComponent = computed(
  () => (navItems.find((n) => n.id === displayedRoute.value) || navItems[0]).component
);

const activeNavIndex = computed(() =>
  Math.max(0, navItems.findIndex((n) => n.id === store.route))
);

// ==================== iOS 液态拟态玻璃底栏：长按或按住左右拖动跟手切菜单 ====================
const mobileTabbarRef = ref(null);
const dockDragging = ref(false);
const dockGliderX = ref(0);
const dockHoverIndex = ref(0);
let dockTouchOrigin = null;
let dockHoldTimer = null;

const dockGliderStyle = computed(() => {
  if (!dockDragging.value) return {};
  return {
    transform: `translate3d(${dockGliderX.value}px, 0, 0) scale(1.06, 1.12)`,
    transition: 'none',
  };
});

function updateDockDragPosition(clientX) {
  const el = mobileTabbarRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const pad = 4;
  const innerW = Math.max(1, rect.width - pad * 2);
  const slotW = innerW / navItems.length;
  const rawX = clientX - rect.left - pad - slotW / 2;
  const clampedX = Math.max(0, Math.min(innerW - slotW, rawX));
  dockGliderX.value = clampedX;
  const idx = Math.max(0, Math.min(navItems.length - 1, Math.floor((clientX - rect.left - pad) / slotW)));
  dockHoverIndex.value = idx;
}

function clearDockHoldTimer() {
  if (dockHoldTimer) {
    clearTimeout(dockHoldTimer);
    dockHoldTimer = null;
  }
}

function onDockTouchStart(e) {
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  dockTouchOrigin = { x: t.clientX, y: t.clientY };
  dockHoverIndex.value = activeNavIndex.value;
  clearDockHoldTimer();
  // 长按 150ms 即刻浮起进入液态玻璃拖动状态
  dockHoldTimer = setTimeout(() => {
    if (!dockTouchOrigin) return;
    dockDragging.value = true;
    updateDockDragPosition(dockTouchOrigin.x);
  }, 150);
}

function onDockTouchMove(e) {
  if (!dockTouchOrigin || e.touches.length !== 1) return;
  const t = e.touches[0];
  const dx = Math.abs(t.clientX - dockTouchOrigin.x);
  if (!dockDragging.value && dx >= 6) {
    clearDockHoldTimer();
    dockDragging.value = true;
  }
  if (dockDragging.value) {
    if (e.cancelable) e.preventDefault();
    updateDockDragPosition(t.clientX);
  }
}

function onDockTouchEnd() {
  clearDockHoldTimer();
  if (dockDragging.value) {
    const target = navItems[dockHoverIndex.value];
    dockDragging.value = false;
    if (target && target.id !== store.route) {
      navigate(target.id);
    }
  }
  dockTouchOrigin = null;
}

// 追踪菜单切换方向：点右侧菜单(+1)从右推入，点左侧菜单(-1)从左推入，让「推移」动画更灵动自然
const navDirection = ref(1);
watch(
  () => store.route,
  (next, prev) => {
    const prevIdx = navItems.findIndex((n) => n.id === prev);
    const nextIdx = navItems.findIndex((n) => n.id === next);
    if (prevIdx >= 0 && nextIdx >= 0 && prevIdx !== nextIdx) {
      navDirection.value = nextIdx > prevIdx ? 1 : -1;
    }
  },
  { flush: 'sync' }
);

// 手机/窄屏全局左右滑切换底部 5 个主菜单（使用原生 Touch Events，彻底解决安卓 WebView pointercancel 导致失效的问题）
const swipeOverrideTransition = ref('');
const effectiveRouteTransition = computed(() => {
  if (store.prefs.motion === 'reduced') return '';
  if (swipeOverrideTransition.value) return swipeOverrideTransition.value;
  const style = store.prefs.pageTransition || 'float';
  if (style === 'slide') {
    return navDirection.value >= 0 ? 'route-slide-next' : 'route-slide-prev';
  }
  return `route-${style}`;
});
let navTouchStart = null;

function shouldIgnoreNavSwipe(target) {
  if (!target || typeof target.closest !== 'function') return false;
  if (target.closest('input, textarea, select, .h-scroller, [data-no-nav-swipe]')) return true;
  return false;
}

function onNavTouchStart(e) {
  if (window.innerWidth >= 920 || e.touches.length !== 1) return;
  if (store.settingsOpen || store.ymModalOpen) return;
  if (shouldIgnoreNavSwipe(e.target)) return;
  const t = e.touches[0];
  navTouchStart = { x: t.clientX, y: t.clientY, lastX: t.clientX, lastY: t.clientY, invalid: false };
}

function onNavTouchMove(e) {
  if (!navTouchStart || e.touches.length !== 1) return;
  const t = e.touches[0];
  navTouchStart.lastX = t.clientX;
  navTouchStart.lastY = t.clientY;
  const dx = Math.abs(t.clientX - navTouchStart.x);
  const dy = Math.abs(t.clientY - navTouchStart.y);
  // 若明显在纵向滚动内容，标记为无效横向切页，防止斜滑误触
  if (dy > 24 && dy > dx * 1.15) {
    navTouchStart.invalid = true;
  }
}

function onNavTouchEnd(e) {
  if (!navTouchStart || window.innerWidth >= 920) {
    navTouchStart = null;
    return;
  }
  const start = navTouchStart;
  navTouchStart = null;
  if (start.invalid || store.settingsOpen || store.ymModalOpen) return;

  const t = e.changedTouches && e.changedTouches[0];
  const endX = t ? t.clientX : start.lastX;
  const endY = t ? t.clientY : start.lastY;
  const dx = endX - start.x;
  const dy = endY - start.y;

  // 水平主导滑动 >= 48px 即顺滑切换相邻主菜单
  if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
    const curIdx = navItems.findIndex((n) => n.id === store.route);
    if (curIdx < 0) return;
    const nextIdx = dx < 0 ? curIdx + 1 : curIdx - 1;
    if (nextIdx >= 0 && nextIdx < navItems.length) {
      swipeOverrideTransition.value = dx < 0 ? 'route-left' : 'route-right';
      navigate(navItems[nextIdx].id);
      setTimeout(() => {
        swipeOverrideTransition.value = '';
      }, 240);
    }
  }
}

const [todayYearNum, todayMonthNum] = todayKey.split('-').map(Number);

// 仅在「日历」主页面且当前不在今天时浮现快捷「今」悬浮钮，避免在年历/假期页遮挡底部内容
const showQuickTodayFab = computed(() => {
  if (store.settingsOpen || store.ymModalOpen) return false;
  if (store.route === 'calendar') {
    return (
      store.selectedKey !== todayKey ||
      store.viewYear !== todayYearNum ||
      store.viewMonth !== todayMonthNum
    );
  }
  return false;
});

function quickBackToToday() {
  jumpToCalendarDate(todayKey);
}

const isDark = computed(() => {
  if (store.prefs.theme === 'dark') return true;
  if (store.prefs.theme === 'light') return false;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
});

/**
 * 全套桌面端键盘快捷键支持
 */
function onKeydown(e) {
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  if (e.key === 'Escape') {
    if (store.settingsOpen) store.settingsOpen = false;
    else if (store.ymModalOpen) store.ymModalOpen = false;
    return;
  }

  if (e.key === ',') {
    e.preventDefault();
    store.settingsOpen = !store.settingsOpen;
    return;
  }

  // 数字键 1-5 快速切换主页面
  if (['1', '2', '3', '4', '5'].includes(e.key) && !store.settingsOpen && !store.ymModalOpen) {
    const idx = Number(e.key) - 1;
    if (navItems[idx]) navigate(navItems[idx].id);
    return;
  }

  if (store.settingsOpen || store.ymModalOpen) return;

  if (store.route === 'calendar') {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      shiftMonth(-1);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') {
      e.preventDefault();
      shiftMonth(1);
    } else if (e.key.toLowerCase() === 't') {
      selectDate(todayKey);
    }
  } else if (store.route === 'year' || store.route === 'festivals') {
    if (e.key === 'ArrowLeft') {
      store.viewYear = Math.max(1950, store.viewYear - 1);
    } else if (e.key === 'ArrowRight') {
      store.viewYear = Math.min(2099, store.viewYear + 1);
    }
  }
}

// 弹层或设置抽屉打开时锁定页面底层滚动（移植自「三千集」modal-open 机制）
watch(
  () => store.settingsOpen || store.ymModalOpen,
  (isOpen) => {
    document.documentElement.classList.toggle('modal-open', Boolean(isOpen));
  },
  { immediate: true }
);

onMounted(() => {
  applyAppearance();
  window.addEventListener('keydown', onKeydown);
  const preloadPages = () => pageLoaders.forEach((load) => load().catch(() => {}));
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(preloadPages, { timeout: 500 });
  } else {
    setTimeout(preloadPages, 160);
  }
});

onBeforeUnmount(() => {
  clearDockHoldTimer();
  document.documentElement.classList.remove('modal-open');
  window.removeEventListener('keydown', onKeydown);
});
</script>

<style scoped>
.app-shell {
  position: relative;
  z-index: 1;
  height: 100%;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.desktop-topbar {
  display: none;
}

/* 手机端原生独立滚动视口：top 留白交由内部页面与悬浮胶囊顶栏处理，彻底消除吸顶上方露脑门与横线断层 */
.page-viewport {
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: none;
  -webkit-overflow-scrolling: touch;
  padding: 0 14px calc(86px + env(safe-area-inset-bottom));
}

/* 入场和退场同时绘制，缩短切换并填住中间一帧。 */
.page-viewport > :is([class*='route-'][class*='-leave-active']) {
  position: absolute;
  inset-inline: 14px;
  pointer-events: none;
}

/* 手机端分离式悬浮 Dock：精致等高同曲率主胶囊 + 右侧柔和方圆设置钮 */
.mobile-dock-wrap {
  position: fixed;
  left: 50%;
  bottom: max(12px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  width: calc(100% - 28px);
  max-width: 430px;
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 设置左侧页打开时：提升 Dock 层级让右下角设置钮可连续点击关闭，同时虚化主菜单不抢焦 */
.mobile-dock-wrap.has-settings-open {
  z-index: 80;
  pointer-events: none;
}

.mobile-dock-wrap.has-settings-open .mobile-tabbar {
  opacity: 0;
  transform: translateY(10px);
  pointer-events: none;
}

.mobile-dock-wrap.has-settings-open .mobile-settings-dock {
  pointer-events: auto;
}

/* 独立快捷「今」悬浮钮：参考系统日历极简纯圆实心主题色 FAB，通透利落 */
.quick-today-fab {
  position: fixed;
  right: max(18px, calc((100vw - min(calc(100vw - 28px), 430px)) / 2 + 2px));
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + 78px);
  z-index: 35;
  width: 50px;
  height: 50px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--accent-grad);
  border: none;
  color: #ffffff;
  font-size: 17px;
  font-weight: 700;
  box-shadow: 0 8px 22px var(--accent-shadow), inset 0 1px 0 rgba(255, 255, 255, 0.28);
  transition: transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.18s ease,
    filter 0.18s ease;
}

.quick-today-fab:hover {
  transform: translateY(-2px) scale(1.04);
  filter: brightness(1.05);
  box-shadow: 0 12px 26px var(--accent-shadow), inset 0 1px 0 rgba(255, 255, 255, 0.34);
}

.quick-today-fab:active {
  transform: scale(0.92);
}

.today-fab-pop-enter-active {
  transition: opacity 0.2s ease, transform 0.26s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.today-fab-pop-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.today-fab-pop-enter-from,
.today-fab-pop-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.84);
}

@media (min-width: 920px) {
  .quick-today-fab {
    right: 28px;
    bottom: 34px;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    font-size: 16px;
  }
}

.mobile-tabbar {
  position: relative;
  flex: 1;
  min-width: 0;
  height: 56px;
  display: grid;
  grid-template-columns: repeat(var(--pill-count, 4), minmax(0, 1fr));
  align-items: center;
  padding: 4px;
  background: linear-gradient(165deg, rgba(255, 255, 255, 0.92) 0%, rgba(244, 247, 255, 0.78) 100%);
  backdrop-filter: blur(16px) saturate(180%);
  -webkit-backdrop-filter: blur(16px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 24px;
  box-shadow: 0 14px 34px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98);
  overflow: hidden;
  transition: opacity 0.2s ease, transform 0.2s ease;
}

html[data-theme='dark'] .mobile-tabbar,
html[data-theme='dark'] .mobile-settings-dock {
  background: linear-gradient(165deg, rgba(34, 43, 70, 0.9) 0%, rgba(18, 24, 42, 0.8) 100%);
  border-color: rgba(255, 255, 255, 0.15);
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.2);
}

/* iOS 液态拟态玻璃长药丸滑块：三段主题微渐变 + 镜面高光边 + 弹性衔接曲线 */
.pill-glider {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  width: calc((100% - 8px) / var(--pill-count, 4));
  border-radius: 999px;
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--accent) 82%, #ffffff) 0%,
    var(--accent) 52%,
    color-mix(in srgb, var(--accent) 82%, #1e1b4b) 100%
  );
  box-shadow: 0 6px 18px var(--accent-shadow), inset 0 1px 0 rgba(255, 255, 255, 0.46),
    inset 0 -1px 0 rgba(0, 0, 0, 0.08);
  transform: translate3d(calc(var(--active-index, 0) * 100%), 0, 0) scale(1);
  transition: transform 0.36s cubic-bezier(0.22, 1.12, 0.36, 1), border-radius 0.24s ease,
    box-shadow 0.24s ease, filter 0.24s ease;
  pointer-events: none;
  z-index: 0;
  will-change: transform;
}

.pill-glider.is-mobile {
  border-radius: 19px;
}

/* iOS 液态拟态玻璃拖动浮起态：通透高光放大折射 + 无延迟跟手 */
.pill-glider.is-liquid-active {
  border-radius: 20px;
  box-shadow: 0 12px 28px var(--accent-shadow), inset 0 1.5px 1px rgba(255, 255, 255, 0.62);
  filter: brightness(1.07);
}

.mobile-tabbar.is-dock-dragging {
  overflow: visible;
}

.mobile-settings-dock {
  width: 56px;
  height: 56px;
  flex-shrink: 0;
  border-radius: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ink-2);
  background: linear-gradient(165deg, rgba(255, 255, 255, 0.92) 0%, rgba(244, 247, 255, 0.78) 100%);
  backdrop-filter: blur(16px) saturate(180%);
  -webkit-backdrop-filter: blur(16px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 14px 34px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.98);
  transition: transform 0.18s cubic-bezier(0.22, 1.15, 0.36, 1), background 0.2s ease,
    color 0.2s ease;
}

.mobile-settings-dock:active {
  transform: scale(0.92);
}

.mobile-settings-dock.is-active {
  color: #ffffff;
  background: var(--accent-grad);
  border-color: transparent;
  box-shadow: 0 8px 20px var(--accent-shadow);
}

.tab-btn {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  height: 48px;
  border-radius: 19px;
  color: var(--ink-3);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1;
  transition: color 0.24s ease, transform 0.2s cubic-bezier(0.22, 1.15, 0.36, 1);
}

.tab-btn:active {
  transform: scale(0.92);
}

.tab-btn.is-active {
  color: #ffffff;
  transform: translateY(-0.5px);
}

/* 电脑宽屏：顶部悬浮 4-Tab 一体导航 + 右上角独立按钮 */
@media (min-width: 920px) {
  .app-shell {
    height: auto;
    min-height: 100dvh;
    overflow: visible;
  }

  .mobile-dock-wrap {
    display: none;
  }

  .desktop-topbar {
    position: sticky;
    top: 16px;
    z-index: 30;
    width: calc(100% - 48px);
    max-width: 1180px;
    margin: 18px auto 0;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 16px;
  }

  .brand-pill {
    justify-self: start;
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 6px 14px 6px 6px;
    border-radius: 999px;
    background: var(--glass-bg);
    backdrop-filter: var(--glass-blur);
    -webkit-backdrop-filter: var(--glass-blur);
    border: 1px solid var(--glass-border);
    box-shadow: var(--glass-shadow);
    transition: transform 0.14s ease, background 0.16s ease;
  }

  .brand-pill:hover {
    background: var(--glass-bg-strong);
  }

  .brand-mark {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: var(--accent-grad);
    color: #ffffff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 12px var(--accent-shadow);
  }

  .brand-name {
    font-size: 14.5px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }

  .floating-nav {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--pill-count, 5), minmax(88px, 1fr));
    align-items: center;
    padding: 4px;
    border-radius: 999px;
    background: var(--glass-bg-strong);
    backdrop-filter: blur(28px) saturate(190%);
    -webkit-backdrop-filter: blur(28px) saturate(190%);
    border: 1px solid var(--glass-border);
    box-shadow: var(--glass-shadow);
    overflow: hidden;
  }

  .fnav-btn {
    position: relative;
    z-index: 1;
    height: 36px;
    padding: 0 14px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1;
    color: var(--ink-2);
    white-space: nowrap;
    transition: color 0.22s ease, transform 0.14s ease;
  }

  .fnav-btn svg {
    display: block;
    flex-shrink: 0;
  }

  .fnav-btn span {
    display: inline-flex;
    align-items: center;
    line-height: 1;
  }

  .fnav-btn:hover:not(.is-active) {
    color: var(--ink);
  }

  .fnav-btn:active {
    transform: scale(0.95);
  }

  .fnav-btn.is-active {
    color: #ffffff;
  }

  .topbar-utils {
    justify-self: end;
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .is-active-util {
    background: var(--accent-grad);
    border-color: transparent;
    color: #ffffff;
    box-shadow: 0 6px 16px var(--accent-shadow);
  }

  .page-viewport {
    max-width: 1180px;
    overflow: visible;
    padding: 24px 24px 44px;
  }

  .page-viewport > :is([class*='route-'][class*='-leave-active']) {
    inset-inline: 24px;
  }
}
</style>
