<template>
  <div class="year-page">
    <header class="page-header">
      <div class="page-title-group">
        <button class="cal-ym-btn" type="button" aria-label="选择年份" @click="openYmModal('year')">
          <span class="cal-ym-text">{{ store.viewYear }}年</span>
        </button>
      </div>
      <button
        class="soft-btn year-order-btn"
        type="button"
        :aria-label="`当前${orderLabel}，切换月份顺序`"
        :aria-pressed="descending"
        @click="toggleMonthOrder"
      >
        <ArrowDownUp :size="15" aria-hidden="true" />
        {{ orderLabel }}
      </button>
      <div class="header-actions desktop-header-actions">
        <button class="icon-circle-btn" type="button" aria-label="上一年" @click="onShiftYear(-1, 'horizontal')">
          <ChevronLeft :size="18" :stroke-width="2" />
        </button>
        <button
          class="soft-btn"
          :class="{ 'is-away': store.viewYear !== todayYear }"
          type="button"
          @click="goThisYear"
        >
          今年
        </button>
        <button class="icon-circle-btn" type="button" aria-label="下一年" @click="onShiftYear(1, 'horizontal')">
          <ChevronRight :size="18" :stroke-width="2" />
        </button>
      </div>
    </header>

    <!-- 支持鼠标滚轮、鼠标按住上下/左右跟手拖拽、手机触摸滑动切年 -->
    <div
      class="year-viewport"
      :class="{ 'is-dragging': isDragging }"
      @wheel="onWheel"
      @mousedown="onMouseDown"
      @touchstart.passive="onTouchStart"
      @touchmove="onTouchMove"
      @touchend.passive="onTouchEnd"
    >
      <div class="drag-layer" :style="dragStyle">
        <Transition :name="slideTransitionName" mode="out-in">
          <div :key="store.viewYear" class="year-grid">
            <button
              v-for="m in months"
              :key="m.month"
              type="button"
              class="glass-card mini-month-card"
              :class="{ 'is-current-month': m.isCurrentMonth }"
              @click="onMonthClick(m.month)"
            >
              <div class="mini-month-head">
                <span class="mini-month-name">{{ m.month }}月</span>
              </div>
              <div class="mini-weekdays">
                <span
                  v-for="w in weekHeads"
                  :key="w.label"
                  :class="{ 'is-weekend-head': w.isWeekend }"
                >
                  {{ w.label }}
                </span>
              </div>
              <div class="mini-days">
                <span v-for="i in m.offset" :key="'e' + i" class="mini-day"></span>
                <span
                  v-for="d in m.days"
                  :key="d.dateKey"
                  class="mini-day"
                  :class="[
                    {
                      'is-today': d.dateKey === todayKey,
                      'is-work': d.dateKey !== todayKey && d.badge === 'work',
                      'is-weekend': d.dateKey !== todayKey && d.isWeekend && d.badge !== 'work',
                    },
                    d.restSegClass,
                  ]"
                  :style="d.restSegStyle"
                >
                  {{ d.day }}
                </span>
              </div>
            </button>
          </div>
        </Transition>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 页面 2：年历全景视图
 * 支持连休一体化渐变色带、鼠标滚轮与跟手拖拽、手机触摸滑动切换年份
 */
import { computed, onBeforeUnmount, ref } from 'vue';
import { ArrowDownUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { dateToKey, getDayInfo, getMiniDayInfo, getYearHolidays } from '../lib/calendarEngine.js';
import { jumpToCalendarDate, openYmModal, store, todayKey, updatePrefs } from '../stores/appStore.js';

const todayYear = Number(todayKey.split('-')[0]);
const todayMonth = Number(todayKey.split('-')[1]);

const slideTransitionName = ref('month-next');
const descending = computed(() => store.prefs.yearMonthOrder === 'desc');
const orderLabel = computed(() => descending.value ? '倒序' : '正序');

/** 切换年历月份的排列顺序，并保存到下次打开。 */
function toggleMonthOrder() {
  updatePrefs({ yearMonthOrder: descending.value ? 'asc' : 'desc' });
}

function onShiftYear(step, axis = 'horizontal') {
  const next = Math.max(1950, Math.min(2099, store.viewYear + step));
  if (next === store.viewYear) return;
  if (axis === 'vertical') {
    slideTransitionName.value = step > 0 ? 'month-down' : 'month-up';
  } else {
    slideTransitionName.value = step > 0 ? 'month-next' : 'month-prev';
  }
  store.viewYear = next;
}

function goThisYear() {
  if (store.viewYear === todayYear) return;
  slideTransitionName.value = todayYear > store.viewYear ? 'month-next' : 'month-prev';
  store.viewYear = todayYear;
}

// 鼠标滚轮切年（280ms 节流）
let lastWheelTime = 0;
function onWheel(e) {
  const absX = Math.abs(e.deltaX);
  const absY = Math.abs(e.deltaY);
  const isHoriz = absX > absY;
  const dom = isHoriz ? e.deltaX : e.deltaY;
  if (Math.abs(dom) < 20) return;

  e.preventDefault();
  const now = Date.now();
  if (now - lastWheelTime < 280) return;
  lastWheelTime = now;
  onShiftYear(dom > 0 ? 1 : -1, isHoriz ? 'horizontal' : 'vertical');
}

// 跟手阻尼拖拽状态（鼠标 + 触摸共用）
const isDragging = ref(false);
const dragOffsetX = ref(0);
const dragOffsetY = ref(0);
let startX = 0;
let startY = 0;
let suppressClick = false;

const dragStyle = computed(() => {
  if (!isDragging.value && dragOffsetX.value === 0 && dragOffsetY.value === 0) return {};
  return {
    transform: `translate3d(${dragOffsetX.value}px, ${dragOffsetY.value}px, 0)`,
    transition: isDragging.value ? 'none' : 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
  };
});

function onMouseDown(e) {
  if (e.button !== 0) return;
  startX = e.clientX;
  startY = e.clientY;
  isDragging.value = true;
  suppressClick = false;
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
}

function onMouseMove(e) {
  if (!isDragging.value) return;
  const dx = e.clientX - startX;
  const dy = e.clientY - startY;
  if (Math.abs(dx) > 6 || Math.abs(dy) > 6) suppressClick = true;
  dragOffsetX.value = Math.max(-44, Math.min(44, dx * 0.28));
  dragOffsetY.value = Math.max(-44, Math.min(44, dy * 0.28));
}

function onMouseUp(e) {
  window.removeEventListener('mousemove', onMouseMove);
  window.removeEventListener('mouseup', onMouseUp);
  finishDrag(e.clientX - startX, e.clientY - startY);
}

let touchActive = false;
// 手机端左右滑已让给全局切换主菜单，此处仅在宽屏触屏设备启用触摸横向切年
function onTouchStart(e) {
  if (window.innerWidth < 920 || e.touches.length !== 1) return;
  startX = e.touches[0].clientX;
  startY = e.touches[0].clientY;
  touchActive = true;
  isDragging.value = true;
  suppressClick = false;
}

function onTouchMove(e) {
  if (!touchActive || e.touches.length !== 1) return;
  const dx = e.touches[0].clientX - startX;
  const dy = e.touches[0].clientY - startY;
  // 手机年历需要纵向滚动看 12 个月，仅在明确横向滑动时阻止默认滚动并跟手
  if (Math.abs(dx) > Math.abs(dy) * 1.15 && Math.abs(dx) > 10) {
    e.preventDefault();
    suppressClick = true;
    dragOffsetX.value = Math.max(-48, Math.min(48, dx * 0.35));
    dragOffsetY.value = 0;
  }
}

function onTouchEnd(e) {
  if (!touchActive || e.changedTouches.length !== 1) return;
  touchActive = false;
  const dx = e.changedTouches[0].clientX - startX;
  const dy = e.changedTouches[0].clientY - startY;
  if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.2) {
    finishDrag(dx, 0);
  } else {
    isDragging.value = false;
    dragOffsetX.value = 0;
    dragOffsetY.value = 0;
  }
}

function finishDrag(dx, dy) {
  isDragging.value = false;
  dragOffsetX.value = 0;
  dragOffsetY.value = 0;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (Math.max(absX, absY) > 52) {
    suppressClick = true;
    if (absX >= absY) onShiftYear(dx < 0 ? 1 : -1, 'horizontal');
    else onShiftYear(dy < 0 ? 1 : -1, 'vertical');
    setTimeout(() => {
      suppressClick = false;
    }, 90);
  } else {
    suppressClick = false;
  }
}

onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onMouseMove);
  window.removeEventListener('mouseup', onMouseUp);
});

const yearInfo = computed(() => getDayInfo(store.viewYear, 6, 1));

const weekHeads = computed(() =>
  store.prefs.weekStart === 1
    ? [
        { label: '一', isWeekend: false },
        { label: '二', isWeekend: false },
        { label: '三', isWeekend: false },
        { label: '四', isWeekend: false },
        { label: '五', isWeekend: false },
        { label: '六', isWeekend: true },
        { label: '日', isWeekend: true },
      ]
    : [
        { label: '日', isWeekend: true },
        { label: '一', isWeekend: false },
        { label: '二', isWeekend: false },
        { label: '三', isWeekend: false },
        { label: '四', isWeekend: false },
        { label: '五', isWeekend: false },
        { label: '六', isWeekend: true },
      ]
);

/**
 * 构建 12 个月数据，并为同一行内的连续法定休假日计算一体化渐变色带位置
 */
const monthSummaries = computed(() => {
  const year = store.viewYear;
  const weekStart = store.prefs.weekStart;
  const holidays = getYearHolidays(year);
  const tagMap = new Map();
  for (const h of holidays) {
    const m = Number(h.startKey.split('-')[1]);
    if (!tagMap.has(m)) tagMap.set(m, h.name);
  }

  return Array.from({ length: 12 }, (_, idx) => {
    const month = idx + 1;
    const first = new Date(year, month - 1, 1);
    const offset = (first.getDay() - weekStart + 7) % 7;
    const totalDays = new Date(year, month, 0).getDate();

    const rawDays = [];
    for (let d = 1; d <= totalDays; d++) {
      rawDays.push(getMiniDayInfo(year, month, d));
    }

    // 按同一星期行识别连续法定休假日段，赋予共享一体化色差渐变
    const days = rawDays.map((info, i) => {
      const isRest = info.dateKey !== todayKey && info.badge === 'rest';
      if (!isRest) {
        return { ...info, restSegClass: '', restSegStyle: null };
      }

      const col = (offset + i) % 7;
      // 向左找同段起点
      let startIdx = i;
      while (
        startIdx > 0 &&
        (offset + startIdx) % 7 > 0 &&
        rawDays[startIdx - 1].dateKey !== todayKey &&
        rawDays[startIdx - 1].badge === 'rest'
      ) {
        startIdx--;
      }
      // 向右找同段终点
      let endIdx = i;
      while (
        endIdx < rawDays.length - 1 &&
        (offset + endIdx) % 7 < 6 &&
        rawDays[endIdx + 1].dateKey !== todayKey &&
        rawDays[endIdx + 1].badge === 'rest'
      ) {
        endIdx++;
      }

      const segLen = endIdx - startIdx + 1;
      const segIdx = i - startIdx;
      const segPos = segLen > 1 ? segIdx / (segLen - 1) : 0;

      let restSegClass = 'rest-seg-single';
      if (segLen > 1) {
        if (segIdx === 0) restSegClass = 'rest-seg-start';
        else if (segIdx === segLen - 1) restSegClass = 'rest-seg-end';
        else restSegClass = 'rest-seg-mid';
      }

      return {
        ...info,
        restSegClass: `is-rest-seg ${restSegClass}`,
        restSegStyle: {
          '--seg-len': segLen,
          '--seg-pos': segPos,
        },
      };
    });

    return {
      month,
      offset,
      days,
      holidayTag: tagMap.get(month) || '',
      isCurrentMonth: year === todayYear && month === todayMonth,
    };
  });
});

// 只调整展示顺序，保留每个月原有的数据和星期排列。
const months = computed(() => descending.value ? [...monthSummaries.value].reverse() : monthSummaries.value);

function onMonthClick(month) {
  if (suppressClick) return;
  jumpToCalendarDate(dateToKey(new Date(store.viewYear, month - 1, 1)));
}
</script>

<style scoped>
.year-order-btn {
  gap: 6px;
  margin-inline-start: auto;
  pointer-events: auto;
  white-space: nowrap;
}

.cal-ym-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px 2px 0;
  border-radius: 12px;
  transition: background 0.16s ease;
}

.cal-ym-btn:hover {
  background: var(--glass-bg-soft);
}

.cal-ym-text {
  font-size: 26px;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.025em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ym-chev {
  color: var(--ink-3);
}

.year-gz-pill {
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-2);
}

@media (max-width: 919px) {
  .desktop-header-actions {
    display: none;
  }
}

@media (max-width: 560px) {
  .cal-ym-text {
    font-size: 20px;
  }
}

.year-viewport {
  overflow: hidden;
  padding: 8px 6px 14px;
  margin: -8px -6px -14px;
  user-select: none;
  cursor: grab;
}

.year-viewport.is-dragging {
  cursor: grabbing;
}

.drag-layer {
  will-change: transform;
}

/* 手机端采用 2 列宽松舒适布局（保留顶部严格齐平与周末标红），电脑端 4 列全景 */
.year-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  align-items: stretch;
}

.mini-month-card {
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: stretch;
  padding: 15px 13px 13px;
  border-radius: var(--radius-lg);
  text-align: left;
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.18s ease,
    box-shadow 0.2s ease;
}

.mini-month-card:hover {
  background: var(--glass-bg-strong);
  transform: translateY(-2px);
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.08), var(--glass-inset);
}

.mini-month-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
}

.mini-month-name {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.2;
}

.mini-month-card.is-current-month .mini-month-name {
  color: var(--accent);
}

.mini-month-tag {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--rest);
}

.mini-weekdays,
.mini-days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  text-align: center;
  row-gap: 3px;
}

.mini-weekdays {
  font-size: 9.5px;
  font-weight: 600;
  color: var(--ink-3);
  margin-bottom: 4px;
}

.mini-weekdays .is-weekend-head {
  color: var(--rest);
}

.mini-day {
  height: 21px;
  font-size: 10.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  color: var(--ink-2);
}

.mini-day.is-weekend {
  color: var(--rest);
}

/* 连休一体化渐变色带（整段共享一条柔滑色差过渡，彻底无缝） */
.mini-day.is-rest-seg {
  color: var(--rest);
  font-weight: 700;
  background-image: linear-gradient(90deg, var(--rest-grad-start), var(--rest-grad-end));
  background-size: calc(var(--seg-len) * 100%) 100%;
  background-position: calc(var(--seg-pos) * 100%) 0;
}

.mini-day.rest-seg-single {
  border-radius: 5px;
}

.mini-day.rest-seg-start {
  border-radius: 5px 0 0 5px;
}

.mini-day.rest-seg-mid {
  border-radius: 0;
}

.mini-day.rest-seg-end {
  border-radius: 0 5px 5px 0;
}

.mini-day.is-work {
  background: var(--work-soft);
  color: var(--work);
}

.mini-day.is-today {
  background: var(--accent-grad);
  color: #ffffff;
  font-weight: 700;
}

@media (min-width: 920px) {
  .mobile-only-settings {
    display: none;
  }

  .year-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
  }

  .mini-month-card {
    padding: 15px 13px 13px;
    border-radius: var(--radius-lg);
  }

  .mini-month-head {
    margin-bottom: 8px;
    padding: 0;
  }

  .mini-month-name {
    font-size: 15px;
  }

  .mini-weekdays,
  .mini-days {
    row-gap: 3px;
  }

  .mini-weekdays {
    font-size: 9.5px;
    margin-bottom: 4px;
  }

  .mini-day {
    height: 21px;
    font-size: 10.5px;
    border-radius: 6px;
  }

  .mini-day.rest-seg-single {
    border-radius: 7px;
  }

  .mini-day.rest-seg-start {
    border-radius: 7px 0 0 7px;
  }

  .mini-day.rest-seg-end {
    border-radius: 0 7px 7px 0;
  }
}
</style>
