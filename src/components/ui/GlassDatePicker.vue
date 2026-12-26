<template>
  <div class="gdp-wrap">
    <button class="gdp-trigger" type="button" :class="{ 'is-open': open }" @click="openPanel">
      <Calendar :size="15" :stroke-width="2" class="gdp-icon" />
      <span class="gdp-value">{{ displayLabel }}</span>
      <ChevronDown :size="15" :stroke-width="2" class="gdp-chevron" :class="{ 'is-open': open }" />
    </button>

    <!-- 与 GlassRangePicker / YmPickerModal 像素级 100% 统一的底部抽屉日历 -->
    <GlassModal v-model="open" title="选择日期">
      <template #header>
        <div class="picker-head-bar">
          <div class="picker-head-nav">
            <button class="icon-circle-btn" type="button" aria-label="上个月" @click="shiftMonth(-1)">
              <ChevronLeft :size="17" :stroke-width="2" />
            </button>
            <span class="picker-ym">{{ panelYear }}年{{ panelMonth }}月</span>
            <button class="icon-circle-btn" type="button" aria-label="下个月" @click="shiftMonth(1)">
              <ChevronRight :size="17" :stroke-width="2" />
            </button>
          </div>
          <button class="picker-today-chip" type="button" @click="goToday">今天</button>
        </div>
      </template>

      <div
        class="picker-body"
        data-no-nav-swipe
        @touchstart.passive="onTouchStart"
        @touchend.passive="onTouchEnd"
      >
        <div class="picker-weeks" aria-hidden="true">
          <span
            v-for="(w, idx) in ['一', '二', '三', '四', '五', '六', '日']"
            :key="w"
            :class="{ 'is-wk': idx >= 5 }"
          >
            {{ w }}
          </span>
        </div>

        <div class="picker-days">
          <button
            v-for="cell in cells"
            :key="cell.dateKey"
            type="button"
            class="picker-day"
            :class="{
              'is-out': !cell.isCurrentMonth,
              'is-today': cell.dateKey === todayKey && cell.dateKey !== modelValue,
              'is-selected': cell.dateKey === modelValue,
            }"
            @click="pick(cell.dateKey)"
          >
            {{ cell.day }}
          </button>
        </div>
      </div>
    </GlassModal>
  </div>
</template>

<script setup>
/**
 * 统一毛玻璃单日选择器（与范围/年月选择器像素级 100% 同源，支持左右滑切月与一键「今天」）
 */
import { computed, ref, watch } from 'vue';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import GlassModal from './GlassModal.vue';
import { dateToKey, getMonthGrid, parseDateKey } from '../../lib/calendarEngine.js';

const props = defineProps({
  modelValue: { type: String, required: true }, // YYYY-MM-DD
});
const emit = defineEmits(['update:modelValue']);

const todayKey = dateToKey(new Date());
const open = ref(false);
const initial = parseDateKey(props.modelValue);
const panelYear = ref(initial.getFullYear());
const panelMonth = ref(initial.getMonth() + 1);

watch(
  () => props.modelValue,
  (val) => {
    if (!val) return;
    const d = parseDateKey(val);
    panelYear.value = d.getFullYear();
    panelMonth.value = d.getMonth() + 1;
  }
);

function openPanel() {
  const d = parseDateKey(props.modelValue);
  panelYear.value = d.getFullYear();
  panelMonth.value = d.getMonth() + 1;
  open.value = true;
}

const displayLabel = computed(() => {
  const d = parseDateKey(props.modelValue);
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
});

const cells = computed(() => getMonthGrid(panelYear.value, panelMonth.value, 1));

function shiftMonth(step) {
  const next = new Date(panelYear.value, panelMonth.value - 1 + step, 1);
  panelYear.value = next.getFullYear();
  panelMonth.value = next.getMonth() + 1;
}

function goToday() {
  const now = new Date();
  panelYear.value = now.getFullYear();
  panelMonth.value = now.getMonth() + 1;
  emit('update:modelValue', todayKey);
  open.value = false;
}

function pick(key) {
  emit('update:modelValue', key);
  open.value = false;
}

let swipeStart = null;
function onTouchStart(e) {
  if (e.touches.length !== 1) return;
  e.stopPropagation();
  swipeStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}
function onTouchEnd(e) {
  if (!swipeStart) return;
  e.stopPropagation();
  const t = e.changedTouches && e.changedTouches[0];
  const s = swipeStart;
  swipeStart = null;
  if (!t) return;
  const dx = t.clientX - s.x;
  const dy = t.clientY - s.y;
  if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.15) {
    shiftMonth(dx < 0 ? 1 : -1);
  }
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

.picker-head-bar {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.picker-head-nav {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.picker-ym {
  font-size: 16px;
  font-weight: 700;
  min-width: 84px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.picker-today-chip {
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

.picker-today-chip:active {
  transform: scale(0.94);
}

.picker-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  touch-action: pan-y;
}

.picker-weeks,
.picker-days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  text-align: center;
  column-gap: 4px;
  row-gap: 4px;
}

.picker-weeks {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}

.picker-weeks .is-wk {
  color: var(--rest);
}

.picker-day {
  width: 100%;
  height: 38px;
  border-radius: 12px;
  font-size: 13.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background 0.14s ease, color 0.14s ease, transform 0.1s ease;
}

.picker-day:hover:not(.is-selected) {
  background: var(--glass-bg-soft);
}

.picker-day:active {
  transform: scale(0.93);
}

.picker-day.is-out {
  opacity: 0.3;
}

.picker-day.is-today {
  color: var(--accent);
  background: var(--accent-soft);
}

.picker-day.is-selected {
  background: var(--accent-grad);
  color: #ffffff;
  box-shadow: 0 4px 12px var(--accent-shadow);
}
</style>
