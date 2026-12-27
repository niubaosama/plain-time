<template>
  <GlassModal v-model="store.ymModalOpen" :title="isYearOnly ? '选择年份' : '选择年月'">
    <template #header>
      <div class="wheel-head-bar">
        <span class="wheel-title">
          {{ isYearOnly ? `${selectedYear} 年` : `${selectedYear} 年 ${selectedMonth} 月` }}
        </span>
        <button class="wheel-today-chip" type="button" @click="goToday">
          {{ isYearOnly ? '今年' : '今天' }}
        </button>
      </div>
    </template>

    <!-- iOS 3D 无限循环阻尼滚轮选择器（1900 ~ 2100 年 + 1 ~ 12 月首尾循环无缝滚动） -->
    <div class="wheel-stage" data-no-nav-swipe data-no-sheet-drag>
      <div class="wheel-lens" aria-hidden="true"></div>

      <!-- 年份无限循环滚轮 -->
      <div
        ref="yearColRef"
        class="wheel-col"
        @scroll.passive="onYearScroll"
      >
        <div class="wheel-pad"></div>
        <button
          v-for="(y, idx) in YEAR_RING"
          :key="`y-${idx}`"
          type="button"
          class="wheel-item"
          :class="getRingTone(idx, activeYearRingIdx)"
          @click="scrollToIndex(yearColRef, idx, 'smooth')"
        >
          {{ y }} 年
        </button>
        <div class="wheel-pad"></div>
      </div>

      <!-- 月份无限循环滚轮（仅选年月模式显示） -->
      <div
        v-if="!isYearOnly"
        ref="monthColRef"
        class="wheel-col"
        @scroll.passive="onMonthScroll"
      >
        <div class="wheel-pad"></div>
        <button
          v-for="(m, idx) in MONTH_RING"
          :key="`m-${idx}`"
          type="button"
          class="wheel-item"
          :class="getRingTone(idx, activeMonthRingIdx)"
          @click="scrollToIndex(monthColRef, idx, 'smooth')"
        >
          {{ m }} 月
        </button>
        <div class="wheel-pad"></div>
      </div>
    </div>

    <template #footer>
      <button class="soft-btn" type="button" @click="store.ymModalOpen = false">取消</button>
      <button class="primary-btn" type="button" @click="confirmPick">确定</button>
    </template>
  </GlassModal>
</template>

<script setup>
/**
 * 统一 iOS 3D 无限循环滚轮年月/纯年份选择器（1900 ~ 2100 年 & 1 ~ 12 月首尾循环）
 * 采用 3 段无缝环带实现无限循环，隔离外层弹窗下拉手势
 */
import { computed, nextTick, ref, watch } from 'vue';
import GlassModal from './GlassModal.vue';
import { selectDate, store, todayKey } from '../../stores/appStore.js';

const ITEM_H = 44;
const MIN_YEAR = 1900;
const MAX_YEAR = 2100;
const YEAR_BASE = Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, i) => MIN_YEAR + i); // 201 年
const MONTH_BASE = Array.from({ length: 12 }, (_, i) => i + 1);

// 三段环带实现无缝首尾循环（12月↔1月，2100年↔1900年）
const YEAR_RING = [...YEAR_BASE, ...YEAR_BASE, ...YEAR_BASE];
const MONTH_RING = [...MONTH_BASE, ...MONTH_BASE, ...MONTH_BASE];

const [todayYear] = todayKey.split('-').map(Number);

const isYearOnly = computed(() => store.ymModalMode === 'year');
const selectedYear = ref(store.viewYear);
const selectedMonth = ref(store.viewMonth);
const activeYearRingIdx = ref(YEAR_BASE.length);
const activeMonthRingIdx = ref(MONTH_BASE.length);

const yearColRef = ref(null);
const monthColRef = ref(null);

function scrollToIndex(el, index, behavior = 'instant') {
  if (!el) return;
  el.scrollTo({ top: Math.max(0, index) * ITEM_H, behavior });
}

watch(
  () => store.ymModalOpen,
  (open) => {
    if (!open) return;
    const clampedY = Math.max(MIN_YEAR, Math.min(MAX_YEAR, store.viewYear));
    selectedYear.value = clampedY;
    selectedMonth.value = store.viewMonth;
    const yMidIdx = YEAR_BASE.length + (clampedY - MIN_YEAR);
    const mMidIdx = MONTH_BASE.length + (store.viewMonth - 1);
    activeYearRingIdx.value = yMidIdx;
    activeMonthRingIdx.value = mMidIdx;
    nextTick(() => {
      scrollToIndex(yearColRef.value, yMidIdx, 'instant');
      if (!isYearOnly.value) {
        scrollToIndex(monthColRef.value, mMidIdx, 'instant');
      }
    });
  }
);

// 无感循环重定位：滚出中间段边界时静默平移回中间段等价位置
function handleRingScroll(el, baseLen, ringIdxRef, valRef, baseArr) {
  if (!el) return;
  let idx = Math.round(el.scrollTop / ITEM_H);
  const maxIdx = baseLen * 3 - 1;
  idx = Math.max(0, Math.min(maxIdx, idx));

  if (idx < baseLen * 0.5) {
    el.scrollTop += baseLen * ITEM_H;
    idx += baseLen;
  } else if (idx >= baseLen * 2.5) {
    el.scrollTop -= baseLen * ITEM_H;
    idx -= baseLen;
  }

  ringIdxRef.value = idx;
  valRef.value = baseArr[((idx % baseLen) + baseLen) % baseLen];
}

function onYearScroll() {
  handleRingScroll(yearColRef.value, YEAR_BASE.length, activeYearRingIdx, selectedYear, YEAR_BASE);
}

function onMonthScroll() {
  handleRingScroll(monthColRef.value, MONTH_BASE.length, activeMonthRingIdx, selectedMonth, MONTH_BASE);
}

function getRingTone(idx, activeIdx) {
  const dist = Math.abs(idx - activeIdx);
  if (dist === 0) return 'is-center';
  if (dist === 1) return 'is-near';
  return 'is-far';
}

function confirmPick() {
  store.viewYear = selectedYear.value;
  if (!isYearOnly.value) {
    store.viewMonth = selectedMonth.value;
  }
  store.ymModalOpen = false;
}

function goToday() {
  if (isYearOnly.value) {
    store.viewYear = todayYear;
  } else {
    selectDate(todayKey);
  }
  store.ymModalOpen = false;
}
</script>

<style scoped>
.wheel-head-bar {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.wheel-title {
  font-size: 16.5px;
  font-weight: 700;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.wheel-today-chip {
  height: 30px;
  padding: 0 11px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
  transition: transform 0.12s ease;
}

.wheel-today-chip:active {
  transform: scale(0.94);
}

.wheel-stage {
  position: relative;
  height: 220px;
  display: flex;
  align-items: stretch;
  gap: 6px;
  overflow: hidden;
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    rgba(0, 0, 0, 0.4) 18%,
    #000 38%,
    #000 62%,
    rgba(0, 0, 0, 0.4) 82%,
    transparent 100%
  );
  mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    rgba(0, 0, 0, 0.4) 18%,
    #000 38%,
    #000 62%,
    rgba(0, 0, 0, 0.4) 82%,
    transparent 100%
  );
}

.wheel-lens {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 44px;
  transform: translateY(-50%);
  border-radius: 14px;
  background: var(--accent-soft);
  border: 1px solid color-mix(in srgb, var(--accent) 22%, transparent);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.6);
  pointer-events: none;
  z-index: 0;
}

.wheel-col {
  position: relative;
  z-index: 1;
  flex: 1;
  height: 100%;
  overflow-y: auto;
  scroll-snap-type: y mandatory;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-y: contain;
}

.wheel-pad {
  height: 88px;
}

.wheel-item {
  width: 100%;
  height: 44px;
  scroll-snap-align: center;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ink-3);
  transition: transform 0.16s ease, color 0.16s ease, opacity 0.16s ease;
}

.wheel-item.is-center {
  color: var(--accent);
  font-weight: 800;
  transform: scale(1.14);
  opacity: 1;
}

.wheel-item.is-near {
  color: var(--ink-2);
  transform: scale(0.96);
  opacity: 0.72;
}

.wheel-item.is-far {
  color: var(--ink-3);
  transform: scale(0.86);
  opacity: 0.42;
}
</style>
