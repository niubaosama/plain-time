<template>
  <div class="gdp-wrap">
    <button class="gdp-trigger" type="button" @click="open = !open">
      <Calendar :size="15" :stroke-width="2" />
      <span class="gdp-value">{{ displayLabel }}</span>
      <ChevronDown :size="15" :stroke-width="2" class="gdp-chevron" :class="{ 'is-open': open }" />
    </button>

    <Transition name="gdp-drop">
      <div v-if="open" class="gdp-panel">
        <div class="gdp-head">
          <button class="gdp-nav" type="button" aria-label="上月" @click="shiftMonth(-1)">
            <ChevronLeft :size="15" :stroke-width="2" />
          </button>
          <span class="gdp-ym">{{ panelYear }}年 {{ panelMonth }}月</span>
          <button class="gdp-nav" type="button" aria-label="下月" @click="shiftMonth(1)">
            <ChevronRight :size="15" :stroke-width="2" />
          </button>
        </div>
        <div class="gdp-weeks">
          <span v-for="w in ['一', '二', '三', '四', '五', '六', '日']" :key="w">{{ w }}</span>
        </div>
        <div class="gdp-days">
          <button
            v-for="cell in cells"
            :key="cell.dateKey"
            type="button"
            class="gdp-day"
            :class="{
              'is-out': !cell.isCurrentMonth,
              'is-selected': cell.dateKey === modelValue,
            }"
            @click="pick(cell.dateKey)"
          >
            {{ cell.day }}
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * 统一毛玻璃日期选择器（彻底替代丑陋的浏览器原生 input[type="date"]）
 */
import { computed, ref, watch } from 'vue';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { getMonthGrid, parseDateKey } from '../../lib/calendarEngine.js';

const props = defineProps({
  modelValue: { type: String, required: true }, // YYYY-MM-DD
});
const emit = defineEmits(['update:modelValue']);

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

function pick(key) {
  emit('update:modelValue', key);
  open.value = false;
}
</script>

<style scoped>
.gdp-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.gdp-trigger {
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

.gdp-trigger:hover {
  background: var(--glass-bg-strong);
  border-color: var(--accent);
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

.gdp-panel {
  padding: 12px;
  border-radius: 18px;
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
}

.gdp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.gdp-ym {
  font-size: 13.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.gdp-nav {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ink-2);
}

.gdp-nav:hover {
  background: var(--glass-bg-strong);
}

.gdp-weeks,
.gdp-days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
}

.gdp-weeks {
  font-size: 11px;
  color: var(--ink-3);
  margin-bottom: 4px;
}

.gdp-day {
  height: 30px;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
  transition: background 0.14s ease, color 0.14s ease;
}

.gdp-day:hover:not(.is-selected) {
  background: var(--glass-bg-strong);
}

.gdp-day.is-out {
  opacity: 0.3;
}

.gdp-day.is-selected {
  background: var(--accent-grad);
  color: #ffffff;
}

.gdp-drop-enter-active,
.gdp-drop-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.gdp-drop-enter-from,
.gdp-drop-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
