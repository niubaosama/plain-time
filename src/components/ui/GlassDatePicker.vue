<template>
  <div class="gdp-wrap">
    <button class="gdp-trigger" type="button" :class="{ 'is-open': open }" @click="openPanel">
      <Calendar :size="15" :stroke-width="2" class="gdp-icon" />
      <span class="gdp-value">{{ displayLabel }}</span>
      <ChevronDown :size="15" :stroke-width="2" class="gdp-chevron" :class="{ 'is-open': open }" />
    </button>

    <!-- 三列 3D 阻尼滚轮日期选择器（年 · 月 · 日，同款防闪烁引擎 + 深色模式无白边） -->
    <GlassModal v-model="open" title="选择日期">
      <template #header>
        <div class="wheel-head-bar">
          <span class="wheel-title">{{ draftYear }} 年 {{ draftMonth }} 月 {{ draftDay }} 日</span>
          <button class="wheel-today-chip" type="button" @click="pickToday">今天</button>
        </div>
      </template>

      <div class="wheel-stage" data-no-nav-swipe data-no-sheet-drag>
        <div class="wheel-lens" aria-hidden="true"></div>

        <!-- 年 -->
        <div ref="yearColRef" class="wheel-col" @scroll.passive="onYearScroll">
          <div class="wheel-pad"></div>
          <button
            v-for="(y, idx) in YEAR_RING"
            :key="`dy-${idx}`"
            type="button"
            class="wheel-item"
            :class="getRingTone(idx, activeYearIdx)"
            @click="scrollToIndex(yearColRef, idx, 'smooth')"
          >
            {{ y }}年
          </button>
          <div class="wheel-pad"></div>
        </div>

        <!-- 月 -->
        <div ref="monthColRef" class="wheel-col" @scroll.passive="onMonthScroll">
          <div class="wheel-pad"></div>
          <button
            v-for="(m, idx) in MONTH_RING"
            :key="`dm-${idx}`"
            type="button"
            class="wheel-item"
            :class="getRingTone(idx, activeMonthIdx)"
            @click="scrollToIndex(monthColRef, idx, 'smooth')"
          >
            {{ m }}月
          </button>
          <div class="wheel-pad"></div>
        </div>

        <!-- 日（自动联动当月 28/29/30/31 天） -->
        <div ref="dayColRef" class="wheel-col" @scroll.passive="onDayScroll">
          <div class="wheel-pad"></div>
          <button
            v-for="(d, idx) in dayRing"
            :key="`dd-${dayBase.length}-${idx}`"
            type="button"
            class="wheel-item"
            :class="getRingTone(idx, activeDayIdx)"
            @click="scrollToIndex(dayColRef, idx, 'smooth')"
          >
            {{ d }}日
          </button>
          <div class="wheel-pad"></div>
        </div>
      </div>

      <template #footer>
        <button class="soft-btn" type="button" @click="open = false">取消</button>
        <button class="primary-btn" type="button" @click="confirmPick">确定</button>
      </template>
    </GlassModal>
  </div>
</template>

<script setup>
/**
 * 统一三列 3D 滚轮单日选择器（供倒数日新建与日期推算使用）
 * 惯性滚动零打断，彻底消除闪烁，深色模式无刺眼白边
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { Calendar, ChevronDown } from 'lucide-vue-next';
import GlassModal from './GlassModal.vue';
import { dateToKey, formatDateKey, parseDateKey } from '../../lib/calendarEngine.js';

const props = defineProps({
  modelValue: { type: String, required: true }, // YYYY-MM-DD
});
const emit = defineEmits(['update:modelValue']);

const ITEM_H = 44;
const MIN_YEAR = 1900;
const MAX_YEAR = 2100;
const YEAR_BASE = Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, i) => MIN_YEAR + i);
const MONTH_BASE = Array.from({ length: 12 }, (_, i) => i + 1);

const YEAR_COPIES = 3;
const MONTH_COPIES = 15;
const DAY_COPIES = 9;
const YEAR_MID = 1;
const MONTH_MID = 7;
const DAY_MID = 4;

const YEAR_RING = Array.from({ length: YEAR_COPIES }, () => YEAR_BASE).flat();
const MONTH_RING = Array.from({ length: MONTH_COPIES }, () => MONTH_BASE).flat();

const open = ref(false);
const draftYear = ref(2026);
const draftMonth = ref(12);
const draftDay = ref(27);

const activeYearIdx = ref(YEAR_MID * YEAR_BASE.length);
const activeMonthIdx = ref(MONTH_MID * MONTH_BASE.length);
const activeDayIdx = ref(DAY_MID * 31);

const yearColRef = ref(null);
const monthColRef = ref(null);
const dayColRef = ref(null);

let yTimer = null;
let mTimer = null;
let dTimer = null;

const daysInDraftMonth = computed(() => new Date(draftYear.value, draftMonth.value, 0).getDate());
const dayBase = computed(() => Array.from({ length: daysInDraftMonth.value }, (_, i) => i + 1));
const dayRing = computed(() => Array.from({ length: DAY_COPIES }, () => dayBase.value).flat());

const displayLabel = computed(() => {
  const d = parseDateKey(props.modelValue);
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
});

function scrollToIndex(el, index, behavior = 'instant') {
  if (!el) return;
  el.scrollTo({ top: Math.max(0, index) * ITEM_H, behavior });
}

function syncDayColumnToDraft() {
  const maxD = daysInDraftMonth.value;
  if (draftDay.value > maxD) draftDay.value = maxD;
  const targetIdx = DAY_MID * maxD + (draftDay.value - 1);
  activeDayIdx.value = targetIdx;
  nextTick(() => {
    scrollToIndex(dayColRef.value, targetIdx, 'instant');
  });
}

// 当年月变化导致当月天数变化时，自动同步「日」滚轮位置
watch(daysInDraftMonth, () => {
  if (open.value) syncDayColumnToDraft();
});

function openPanel() {
  const d = parseDateKey(props.modelValue);
  draftYear.value = Math.max(MIN_YEAR, Math.min(MAX_YEAR, d.getFullYear()));
  draftMonth.value = d.getMonth() + 1;
  draftDay.value = d.getDate();

  const yIdx = YEAR_MID * YEAR_BASE.length + (draftYear.value - MIN_YEAR);
  const mIdx = MONTH_MID * MONTH_BASE.length + (draftMonth.value - 1);
  const dIdx = DAY_MID * daysInDraftMonth.value + (draftDay.value - 1);
  activeYearIdx.value = yIdx;
  activeMonthIdx.value = mIdx;
  activeDayIdx.value = dIdx;
  open.value = true;

  nextTick(() => {
    scrollToIndex(yearColRef.value, yIdx, 'instant');
    scrollToIndex(monthColRef.value, mIdx, 'instant');
    scrollToIndex(dayColRef.value, dIdx, 'instant');
  });
}

function onYearScroll() {
  const el = yearColRef.value;
  if (!el) return;
  const len = YEAR_BASE.length;
  const idx = Math.max(0, Math.min(YEAR_RING.length - 1, Math.round(el.scrollTop / ITEM_H)));
  activeYearIdx.value = idx;
  const mod = ((idx % len) + len) % len;
  draftYear.value = YEAR_BASE[mod];

  if (yTimer) clearTimeout(yTimer);
  yTimer = setTimeout(() => {
    if (Math.floor(activeYearIdx.value / len) !== YEAR_MID && yearColRef.value) {
      const t = YEAR_MID * len + mod;
      activeYearIdx.value = t;
      yearColRef.value.scrollTop = t * ITEM_H;
    }
  }, 180);
}

function onMonthScroll() {
  const el = monthColRef.value;
  if (!el) return;
  const len = MONTH_BASE.length;
  const idx = Math.max(0, Math.min(MONTH_RING.length - 1, Math.round(el.scrollTop / ITEM_H)));
  activeMonthIdx.value = idx;
  const mod = ((idx % len) + len) % len;
  draftMonth.value = MONTH_BASE[mod];

  if (mTimer) clearTimeout(mTimer);
  mTimer = setTimeout(() => {
    if (Math.abs(Math.floor(activeMonthIdx.value / len) - MONTH_MID) >= 4 && monthColRef.value) {
      const t = MONTH_MID * len + mod;
      activeMonthIdx.value = t;
      monthColRef.value.scrollTop = t * ITEM_H;
    }
  }, 180);
}

function onDayScroll() {
  const el = dayColRef.value;
  if (!el) return;
  const len = dayBase.value.length;
  const idx = Math.max(0, Math.min(dayRing.value.length - 1, Math.round(el.scrollTop / ITEM_H)));
  activeDayIdx.value = idx;
  const mod = ((idx % len) + len) % len;
  draftDay.value = dayBase.value[mod];

  if (dTimer) clearTimeout(dTimer);
  dTimer = setTimeout(() => {
    if (Math.abs(Math.floor(activeDayIdx.value / len) - DAY_MID) >= 2 && dayColRef.value) {
      const t = DAY_MID * len + mod;
      activeDayIdx.value = t;
      dayColRef.value.scrollTop = t * ITEM_H;
    }
  }, 180);
}

onBeforeUnmount(() => {
  if (yTimer) clearTimeout(yTimer);
  if (mTimer) clearTimeout(mTimer);
  if (dTimer) clearTimeout(dTimer);
});

function getRingTone(idx, activeIdx) {
  const dist = Math.abs(idx - activeIdx);
  if (dist === 0) return 'is-center';
  if (dist === 1) return 'is-near';
  return 'is-far';
}

function confirmPick() {
  emit('update:modelValue', formatDateKey(draftYear.value, draftMonth.value, draftDay.value));
  open.value = false;
}

function pickToday() {
  emit('update:modelValue', dateToKey(new Date()));
  open.value = false;
}
</script>

<style scoped>
.gdp-trigger {
  width: 100%;
  height: 42px;
  padding: 0 14px;
  border-radius: 14px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border);
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
  transition: background 0.15s ease, border-color 0.15s ease;
}

.gdp-trigger:hover,
.gdp-trigger.is-open {
  background: var(--glass-bg-strong);
  border-color: var(--accent);
}

.gdp-icon {
  color: var(--accent);
  flex-shrink: 0;
}

.gdp-value {
  flex: 1;
  text-align: left;
  font-variant-numeric: tabular-nums;
}

.gdp-chevron {
  color: var(--ink-3);
  transition: transform 0.18s ease;
}

.gdp-chevron.is-open {
  transform: rotate(180deg);
}

.wheel-head-bar {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.wheel-title {
  font-size: 16px;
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
}

.wheel-stage {
  position: relative;
  height: 220px;
  display: flex;
  align-items: stretch;
  gap: 4px;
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
  font-size: 15.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ink-3);
  transition: transform 0.14s ease, color 0.14s ease, opacity 0.14s ease;
}

.wheel-item.is-center {
  color: var(--accent);
  font-weight: 800;
  transform: scale(1.12);
  opacity: 1;
}

.wheel-item.is-near {
  color: var(--ink-2);
  transform: scale(0.95);
  opacity: 0.72;
}

.wheel-item.is-far {
  color: var(--ink-3);
  transform: scale(0.86);
  opacity: 0.42;
}
</style>
