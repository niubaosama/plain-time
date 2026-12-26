<template>
  <div class="grp-root">
    <!-- 单一触发条：一眼展示当前起止范围，点击弹出一站式统一底部抽屉 -->
    <button
      type="button"
      class="grp-trigger"
      :class="{ 'is-open': open }"
      @click="openPanel"
    >
      <span class="grp-dates">
        <span class="grp-val">{{ startKey }}</span>
        <ArrowRight :size="14" :stroke-width="2" class="grp-arrow" />
        <span class="grp-val">{{ endKey }}</span>
      </span>
      <CalendarDays :size="16" :stroke-width="1.9" class="grp-icon" />
    </button>

    <!-- 直接复用统一 GlassModal：与年月/倒数日弹窗 100% 同款底部抽屉、抓手下滑关闭与顶栏风格 -->
    <GlassModal v-model="open" title="选择日期范围">
      <template #header>
        <div class="grp-head-bar">
          <div class="grp-head-nav">
            <button class="icon-circle-btn" type="button" aria-label="上个月" @click="shiftPanel(-1)">
              <ChevronLeft :size="17" :stroke-width="2" />
            </button>
            <span class="grp-ym">{{ panelYear }}年{{ panelMonth }}月</span>
            <button class="icon-circle-btn" type="button" aria-label="下个月" @click="shiftPanel(1)">
              <ChevronRight :size="17" :stroke-width="2" />
            </button>
          </div>
          <button class="grp-today-chip" type="button" @click="jumpPanelToday">今天</button>
        </div>
      </template>

      <div
        class="grp-calendar-body"
        data-no-nav-swipe
        @touchstart.passive="onTouchStart"
        @touchend.passive="onTouchEnd"
      >
        <div class="grp-hint">
          {{ draftEnd ? `${draftStart} 至 ${draftEnd}` : `已选起点 ${draftStart}，请再选结束日期` }}
        </div>

        <div class="grp-weeks" aria-hidden="true">
          <span
            v-for="(w, idx) in ['一', '二', '三', '四', '五', '六', '日']"
            :key="w"
            :class="{ 'is-wk': idx >= 5 }"
          >
            {{ w }}
          </span>
        </div>

        <div class="grp-days">
          <button
            v-for="cell in panelCells"
            :key="cell.dateKey"
            type="button"
            class="grp-day"
            :class="{
              'is-outside': !cell.isCurrentMonth,
              'is-today': cell.dateKey === todayKey && cell.dateKey !== rangeMin && cell.dateKey !== rangeMax,
              'is-edge': cell.dateKey === rangeMin || cell.dateKey === rangeMax,
              'is-in-range': isInRange(cell.dateKey),
            }"
            @click="onPickDay(cell.dateKey)"
          >
            {{ cell.day }}
          </button>
        </div>
      </div>

      <template #footer>
        <button class="soft-btn" type="button" @click="pickTodayRange">近30天</button>
        <button class="primary-btn" type="button" @click="closePanel">完成</button>
      </template>
    </GlassModal>
  </div>
</template>

<script setup>
/**
 * 统一毛玻璃单控件日期范围选择器：复用 GlassModal 底座，与年月/单日选择器 100% 风格统一
 */
import { computed, ref } from 'vue';
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import GlassModal from './GlassModal.vue';
import { dateToKey, getMonthGrid, parseDateKey } from '../../lib/calendarEngine.js';

const props = defineProps({
  startKey: { type: String, required: true },
  endKey: { type: String, required: true },
});

const emit = defineEmits(['update:startKey', 'update:endKey']);

const todayKey = dateToKey(new Date());
const open = ref(false);
const panelYear = ref(2026);
const panelMonth = ref(12);
const draftStart = ref('');
const draftEnd = ref('');

function openPanel() {
  const base = parseDateKey(props.startKey);
  panelYear.value = base.getFullYear();
  panelMonth.value = base.getMonth() + 1;
  draftStart.value = props.startKey;
  draftEnd.value = props.endKey;
  open.value = true;
}

function closePanel() {
  open.value = false;
}

function shiftPanel(step) {
  const d = new Date(panelYear.value, panelMonth.value - 1 + step, 1);
  panelYear.value = d.getFullYear();
  panelMonth.value = d.getMonth() + 1;
}

function jumpPanelToday() {
  const now = new Date();
  panelYear.value = now.getFullYear();
  panelMonth.value = now.getMonth() + 1;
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
    shiftPanel(dx < 0 ? 1 : -1);
  }
}

const panelCells = computed(() => getMonthGrid(panelYear.value, panelMonth.value, 1));

const rangeMin = computed(() => {
  if (!draftStart.value) return '';
  if (!draftEnd.value) return draftStart.value;
  return draftStart.value <= draftEnd.value ? draftStart.value : draftEnd.value;
});

const rangeMax = computed(() => {
  if (!draftStart.value || !draftEnd.value) return '';
  return draftStart.value <= draftEnd.value ? draftEnd.value : draftStart.value;
});

function isInRange(key) {
  if (!rangeMin.value || !rangeMax.value) return false;
  return key > rangeMin.value && key < rangeMax.value;
}

function onPickDay(dateKey) {
  if (!draftStart.value || draftEnd.value) {
    draftStart.value = dateKey;
    draftEnd.value = '';
  } else {
    const [a, b] = dateKey >= draftStart.value ? [draftStart.value, dateKey] : [dateKey, draftStart.value];
    draftStart.value = a;
    draftEnd.value = b;
    emit('update:startKey', a);
    emit('update:endKey', b);
    setTimeout(() => {
      open.value = false;
    }, 150);
  }
}

function pickTodayRange() {
  const now = new Date();
  const a = dateToKey(now);
  const b = dateToKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30));
  draftStart.value = a;
  draftEnd.value = b;
  emit('update:startKey', a);
  emit('update:endKey', b);
  open.value = false;
}
</script>

<style scoped>
.grp-trigger {
  width: 100%;
  height: 42px;
  padding: 0 14px;
  border-radius: 14px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  transition: border-color 0.16s ease, background 0.16s ease;
}

.grp-trigger:hover,
.grp-trigger.is-open {
  border-color: var(--accent);
  background: var(--glass-bg-strong);
}

.grp-dates {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}

.grp-arrow {
  color: var(--ink-3);
}

.grp-icon {
  color: var(--accent);
  flex-shrink: 0;
}

.grp-head-bar {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.grp-head-nav {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.grp-ym {
  font-size: 16px;
  font-weight: 700;
  min-width: 84px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.grp-today-chip {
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

.grp-today-chip:active {
  transform: scale(0.94);
}

.grp-calendar-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  touch-action: pan-y;
}

.grp-hint {
  text-align: center;
  font-size: 12px;
  font-weight: 600;
  color: var(--accent);
  padding: 5px 10px;
  border-radius: 10px;
  background: var(--accent-soft);
  font-variant-numeric: tabular-nums;
}

.grp-weeks,
.grp-days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  text-align: center;
  column-gap: 4px;
  row-gap: 4px;
}

.grp-weeks {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}

.grp-weeks .is-wk {
  color: var(--rest);
}

.grp-day {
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

.grp-day:hover:not(.is-edge) {
  background: var(--glass-bg-soft);
}

.grp-day:active {
  transform: scale(0.93);
}

.grp-day.is-outside {
  opacity: 0.3;
}

.grp-day.is-today {
  color: var(--accent);
  background: var(--accent-soft);
}

.grp-day.is-in-range {
  background: var(--accent-soft);
  color: var(--accent);
}

.grp-day.is-edge {
  background: var(--accent-grad);
  color: #ffffff;
  box-shadow: 0 4px 12px var(--accent-shadow);
}
</style>
