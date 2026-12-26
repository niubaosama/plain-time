<template>
  <GlassModal v-model="store.ymModalOpen" :title="isYearOnly ? '选择年份' : '选择年月'">
    <template #header>
      <div class="ym-head-bar">
        <div class="ym-head-nav">
          <button class="icon-circle-btn" type="button" :aria-label="isYearOnly ? '上一页年份' : '上一年'" @click="shiftHead(-1)">
            <ChevronLeft :size="17" :stroke-width="2" />
          </button>
          <span class="ym-year-text">
            {{ isYearOnly ? `${decadeStart}~${decadeStart + 11}` : `${pickerYear} 年` }}
          </span>
          <button class="icon-circle-btn" type="button" :aria-label="isYearOnly ? '下一页年份' : '下一年'" @click="shiftHead(1)">
            <ChevronRight :size="17" :stroke-width="2" />
          </button>
        </div>
        <button class="ym-today-chip" type="button" @click="goToday">
          {{ isYearOnly ? '今年' : '今天' }}
        </button>
      </div>
    </template>

    <!-- 纯选年模式（年历、假期页专用，不展示月份） -->
    <div
      v-if="isYearOnly"
      class="ym-grid"
      data-no-nav-swipe
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <button
        v-for="y in yearList"
        :key="y"
        type="button"
        class="ym-cell"
        :class="{ 'is-active': y === store.viewYear, 'is-today-mark': y === todayYear && y !== store.viewYear }"
        @click="pickYear(y)"
      >
        {{ y }}
      </button>
    </div>

    <!-- 选年月模式（日历页专用） -->
    <div
      v-else
      class="ym-grid"
      data-no-nav-swipe
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <button
        v-for="m in 12"
        :key="m"
        type="button"
        class="ym-cell"
        :class="{
          'is-active': pickerYear === store.viewYear && m === store.viewMonth,
          'is-today-mark': pickerYear === todayYear && m === todayMonth && !(pickerYear === store.viewYear && m === store.viewMonth),
        }"
        @click="pickMonth(m)"
      >
        {{ m }}月
      </button>
    </div>
  </GlassModal>
</template>

<script setup>
/**
 * 统一快捷年月 / 纯年份选择弹层（支持左右滑动翻年/翻页）
 */
import { computed, ref, watch } from 'vue';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';
import GlassModal from './GlassModal.vue';
import { selectDate, store, todayKey } from '../../stores/appStore.js';

const [todayYear, todayMonth] = todayKey.split('-').map(Number);

const isYearOnly = computed(() => store.ymModalMode === 'year');
const pickerYear = ref(store.viewYear);
const decadeStart = ref(Math.floor(store.viewYear / 12) * 12);

const yearList = computed(() =>
  Array.from({ length: 12 }, (_, i) => decadeStart.value + i).filter((y) => y >= 1950 && y <= 2099)
);

watch(
  () => store.ymModalOpen,
  (val) => {
    if (val) {
      pickerYear.value = store.viewYear;
      decadeStart.value = Math.max(1950, Math.floor((store.viewYear - 4) / 12) * 12 + 4);
      // 保证当前年落在 12 格视野内
      if (store.viewYear < decadeStart.value || store.viewYear > decadeStart.value + 11) {
        decadeStart.value = Math.max(1950, store.viewYear - 5);
      }
    }
  }
);

function shiftHead(step) {
  if (isYearOnly.value) {
    decadeStart.value = Math.max(1950, Math.min(2088, decadeStart.value + step * 12));
  } else {
    pickerYear.value = Math.max(1950, Math.min(2099, pickerYear.value + step));
  }
}

function pickYear(year) {
  store.viewYear = year;
  store.ymModalOpen = false;
}

function pickMonth(month) {
  store.viewYear = pickerYear.value;
  store.viewMonth = month;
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

// 弹层内左右滑切年 / 切页
let swipeStart = null;
function onTouchStart(e) {
  if (e.touches.length !== 1) return;
  swipeStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}
function onTouchEnd(e) {
  if (!swipeStart) return;
  const t = e.changedTouches && e.changedTouches[0];
  const s = swipeStart;
  swipeStart = null;
  if (!t) return;
  const dx = t.clientX - s.x;
  const dy = t.clientY - s.y;
  if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
    shiftHead(dx < 0 ? 1 : -1);
  }
}
</script>

<style scoped>
.ym-head-bar {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ym-head-nav {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.ym-year-text {
  font-size: 16px;
  font-weight: 700;
  min-width: 84px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.ym-today-chip {
  height: 30px;
  padding: 0 11px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
  transition: transform 0.12s ease, opacity 0.14s ease;
}

.ym-today-chip:active {
  transform: scale(0.94);
}

.ym-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.ym-cell {
  height: 44px;
  border-radius: 14px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border);
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
  transition: background 0.14s ease, color 0.14s ease, transform 0.1s ease;
}

.ym-cell:hover:not(.is-active) {
  background: var(--glass-bg-strong);
}

.ym-cell:active {
  transform: scale(0.94);
}

.ym-cell.is-today-mark {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
}

.ym-cell.is-active {
  background: var(--accent-grad);
  border-color: transparent;
  color: #ffffff;
  box-shadow: 0 6px 16px var(--accent-shadow);
}
</style>
