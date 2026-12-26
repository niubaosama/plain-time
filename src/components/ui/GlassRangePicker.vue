<template>
  <div class="grp-root">
    <!-- 单一触发条：一眼展示当前起止范围，点击弹出一站式范围选择面板 -->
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

    <Teleport to="body">
      <Transition name="grp-pop">
        <div v-if="open" class="grp-overlay" @click.self="closePanel">
          <div class="grp-dialog" role="dialog" aria-modal="true" aria-label="选择日期范围">
            <div class="grp-head">
              <button class="grp-nav-btn" type="button" aria-label="上个月" @click="shiftPanel(-1)">
                <ChevronLeft :size="16" :stroke-width="2" />
              </button>
              <span class="grp-ym">{{ panelYear }}年{{ panelMonth }}月</span>
              <button class="grp-nav-btn" type="button" aria-label="下个月" @click="shiftPanel(1)">
                <ChevronRight :size="16" :stroke-width="2" />
              </button>
            </div>

            <div class="grp-hint">
              {{ draftEnd ? `${draftStart} 至 ${draftEnd}` : `已选起点 ${draftStart}，请再选结束日期` }}
            </div>

            <div class="grp-weeks" aria-hidden="true">
              <span v-for="w in ['一', '二', '三', '四', '五', '六', '日']" :key="w">{{ w }}</span>
            </div>

            <div class="grp-days">
              <button
                v-for="cell in panelCells"
                :key="cell.dateKey"
                type="button"
                class="grp-day"
                :class="{
                  'is-outside': !cell.isCurrentMonth,
                  'is-edge': cell.dateKey === rangeMin || cell.dateKey === rangeMax,
                  'is-in-range': isInRange(cell.dateKey),
                }"
                @click="onPickDay(cell.dateKey)"
              >
                {{ cell.day }}
              </button>
            </div>

            <div class="grp-foot">
              <button class="grp-foot-btn" type="button" @click="pickTodayRange">从今天起30天</button>
              <button class="grp-foot-btn is-primary" type="button" @click="closePanel">完成</button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
/**
 * 统一毛玻璃单控件日期范围选择器：点击一次即可在同一月历中连续点选起止日期
 */
import { computed, ref } from 'vue';
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { dateToKey, getMonthGrid, parseDateKey } from '../../lib/calendarEngine.js';

const props = defineProps({
  startKey: { type: String, required: true },
  endKey: { type: String, required: true },
});

const emit = defineEmits(['update:startKey', 'update:endKey']);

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
  // 已有完整区间时，新一轮点击重新定起点；否则定终点并立即同步回父组件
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
  height: 40px;
  padding: 0 14px;
  border-radius: 13px;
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

.grp-overlay {
  position: fixed;
  inset: 0;
  z-index: 95;
  background: rgba(15, 23, 42, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.grp-dialog {
  width: 100%;
  max-width: 326px;
  padding: 16px;
  border-radius: 22px;
  background: var(--glass-bg-strong);
  backdrop-filter: blur(32px) saturate(190%);
  -webkit-backdrop-filter: blur(32px) saturate(190%);
  border: 1px solid var(--glass-border);
  box-shadow: 0 20px 56px rgba(15, 23, 42, 0.2), var(--glass-inset);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.grp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.grp-nav-btn {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--glass-bg-soft);
  color: var(--ink-2);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.grp-nav-btn:hover {
  background: var(--accent-soft);
  color: var(--accent);
}

.grp-ym {
  font-size: 15px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.grp-hint {
  text-align: center;
  font-size: 11.5px;
  color: var(--accent);
  padding: 4px 8px;
  border-radius: 9px;
  background: var(--accent-soft);
  font-variant-numeric: tabular-nums;
}

.grp-weeks {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-3);
}

.grp-days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 3px;
}

.grp-day {
  height: 34px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
  transition: background 0.14s ease, color 0.14s ease;
}

.grp-day:hover {
  background: var(--glass-bg-soft);
}

.grp-day.is-outside {
  opacity: 0.32;
}

.grp-day.is-in-range {
  background: var(--accent-soft);
  color: var(--accent);
  border-radius: 8px;
}

.grp-day.is-edge {
  background: var(--accent-grad);
  color: #ffffff;
  box-shadow: 0 4px 12px var(--accent-shadow);
}

.grp-foot {
  padding-top: 6px;
  border-top: 1px solid var(--glass-border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.grp-foot-btn {
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
  background: var(--glass-bg-soft);
}

.grp-foot-btn.is-primary {
  background: var(--accent-grad);
  color: #ffffff;
}

.grp-pop-enter-active,
.grp-pop-leave-active {
  transition: opacity 0.18s ease;
}

.grp-pop-enter-active .grp-dialog,
.grp-pop-leave-active .grp-dialog {
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
}

.grp-pop-enter-from,
.grp-pop-leave-to {
  opacity: 0;
}

.grp-pop-enter-from .grp-dialog,
.grp-pop-leave-to .grp-dialog {
  opacity: 0;
  transform: scale(0.94);
}
</style>
