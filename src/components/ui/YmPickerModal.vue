<template>
  <GlassModal v-model="store.ymModalOpen" title="选择年月">
    <template #header>
      <div class="ym-head-nav">
        <button class="icon-circle-btn" type="button" aria-label="上一年" @click="pickerYear = Math.max(1950, pickerYear - 1)">
          <ChevronLeft :size="17" :stroke-width="2" />
        </button>
        <span class="ym-year-text">{{ pickerYear }} 年</span>
        <button class="icon-circle-btn" type="button" aria-label="下一年" @click="pickerYear = Math.min(2099, pickerYear + 1)">
          <ChevronRight :size="17" :stroke-width="2" />
        </button>
      </div>
    </template>

    <div class="ym-grid">
      <button
        v-for="m in 12"
        :key="m"
        type="button"
        class="ym-cell"
        :class="{ 'is-active': pickerYear === store.viewYear && m === store.viewMonth }"
        @click="pickMonth(m)"
      >
        {{ m }}月
      </button>
    </div>

    <template #footer>
      <button class="soft-btn" type="button" @click="goToday">回到今天</button>
    </template>
  </GlassModal>
</template>

<script setup>
/**
 * 统一快捷年月选择弹层
 */
import { ref, watch } from 'vue';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';
import GlassModal from './GlassModal.vue';
import { dateToKey, parseDateKey } from '../../lib/calendarEngine.js';
import { selectDate, store, todayKey } from '../../stores/appStore.js';

const pickerYear = ref(store.viewYear);

watch(
  () => store.ymModalOpen,
  (val) => {
    if (val) pickerYear.value = store.viewYear;
  }
);

function pickMonth(month) {
  store.viewYear = pickerYear.value;
  store.viewMonth = month;
  store.ymModalOpen = false;
}

function goToday() {
  selectDate(todayKey);
  store.ymModalOpen = false;
}
</script>

<style scoped>
.ym-head-nav {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.ym-year-text {
  font-size: 17px;
  font-weight: 700;
  min-width: 72px;
  text-align: center;
  font-variant-numeric: tabular-nums;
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
  color: var(--ink);
  transition: background 0.15s ease, color 0.15s ease, transform 0.1s ease;
}

.ym-cell:hover:not(.is-active) {
  background: var(--glass-bg-strong);
}

.ym-cell:active {
  transform: scale(0.94);
}

.ym-cell.is-active {
  background: var(--accent-grad);
  border-color: transparent;
  color: #ffffff;
  box-shadow: 0 6px 16px var(--accent-shadow);
}
</style>
