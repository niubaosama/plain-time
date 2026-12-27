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

    <!-- iOS 3D 无限循环阻尼滚轮：大缓冲环带 + 仅静止后静默重定位，彻底根治快速甩滑卡顿/闪烁/卡死 12 月 -->
    <div class="wheel-stage" data-no-nav-swipe data-no-sheet-drag>
      <div class="wheel-lens" aria-hidden="true"></div>

      <!-- 年份滚轮（1900 ~ 2100 × 3 段 = 603 项） -->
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

      <!-- 月份滚轮（1 ~ 12 × 15 段 = 180 项，上下各 80 项超大惯性缓冲，绝不中途打断惯性） -->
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
 * 惯性期间绝不改写 scrollTop，仅在彻底静止 180ms 后静默归中，确保真机快速猛滑 60fps 零闪烁
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import GlassModal from './GlassModal.vue';
import { selectDate, store, todayKey } from '../../stores/appStore.js';

const ITEM_H = 44;
const MIN_YEAR = 1900;
const MAX_YEAR = 2100;
const YEAR_BASE = Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, i) => MIN_YEAR + i); // 201 年
const MONTH_BASE = Array.from({ length: 12 }, (_, i) => i + 1);

const YEAR_COPIES = 3;
const MONTH_COPIES = 15;
const YEAR_MID_COPY = 1;
const MONTH_MID_COPY = 7;

const YEAR_RING = Array.from({ length: YEAR_COPIES }, () => YEAR_BASE).flat();
const MONTH_RING = Array.from({ length: MONTH_COPIES }, () => MONTH_BASE).flat();

const [todayYear] = todayKey.split('-').map(Number);

const isYearOnly = computed(() => store.ymModalMode === 'year');
const selectedYear = ref(store.viewYear);
const selectedMonth = ref(store.viewMonth);
const activeYearRingIdx = ref(YEAR_MID_COPY * YEAR_BASE.length);
const activeMonthRingIdx = ref(MONTH_MID_COPY * MONTH_BASE.length);

const yearColRef = ref(null);
const monthColRef = ref(null);

let yearRecenterTimer = null;
let monthRecenterTimer = null;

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
    const yMidIdx = YEAR_MID_COPY * YEAR_BASE.length + (clampedY - MIN_YEAR);
    const mMidIdx = MONTH_MID_COPY * MONTH_BASE.length + (store.viewMonth - 1);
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

function onYearScroll() {
  const el = yearColRef.value;
  if (!el) return;
  const baseLen = YEAR_BASE.length;
  const idx = Math.max(0, Math.min(YEAR_RING.length - 1, Math.round(el.scrollTop / ITEM_H)));
  activeYearRingIdx.value = idx;
  const mod = ((idx % baseLen) + baseLen) % baseLen;
  selectedYear.value = YEAR_BASE[mod];

  // 仅在滚动彻底静止 180ms 后静默归回正中段，绝不打断原生惯性滚动
  if (yearRecenterTimer) clearTimeout(yearRecenterTimer);
  yearRecenterTimer = setTimeout(() => {
    const curCopy = Math.floor(activeYearRingIdx.value / baseLen);
    if (curCopy !== YEAR_MID_COPY && yearColRef.value) {
      const targetIdx = YEAR_MID_COPY * baseLen + mod;
      activeYearRingIdx.value = targetIdx;
      yearColRef.value.scrollTop = targetIdx * ITEM_H;
    }
  }, 180);
}

function onMonthScroll() {
  const el = monthColRef.value;
  if (!el) return;
  const baseLen = MONTH_BASE.length;
  const idx = Math.max(0, Math.min(MONTH_RING.length - 1, Math.round(el.scrollTop / ITEM_H)));
  activeMonthRingIdx.value = idx;
  const mod = ((idx % baseLen) + baseLen) % baseLen;
  selectedMonth.value = MONTH_BASE[mod];

  if (monthRecenterTimer) clearTimeout(monthRecenterTimer);
  monthRecenterTimer = setTimeout(() => {
    const curCopy = Math.floor(activeMonthRingIdx.value / baseLen);
    if (Math.abs(curCopy - MONTH_MID_COPY) >= 4 && monthColRef.value) {
      const targetIdx = MONTH_MID_COPY * baseLen + mod;
      activeMonthRingIdx.value = targetIdx;
      monthColRef.value.scrollTop = targetIdx * ITEM_H;
    }
  }, 180);
}

onBeforeUnmount(() => {
  if (yearRecenterTimer) clearTimeout(yearRecenterTimer);
  if (monthRecenterTimer) clearTimeout(monthRecenterTimer);
});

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

/* 去掉纯白内投影边线，浅/深色模式均用通透主题柔底 + 细微主题边框，彻底消除深色刺眼白边 */
.wheel-lens {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 44px;
  transform: translateY(-50%);
  border-radius: 14px;
  background: var(--accent-soft);
  border: 1px solid color-mix(in srgb, var(--accent) 24%, transparent);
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
  transition: transform 0.14s ease, color 0.14s ease, opacity 0.14s ease;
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
