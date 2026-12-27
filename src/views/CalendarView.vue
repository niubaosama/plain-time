<template>
  <div class="cal-page">
    <header class="page-header">
      <div class="page-title-group">
        <button class="cal-ym-btn" type="button" aria-label="选择年月" @click="openYmModal('ym')">
          <span class="cal-ym-text">{{ store.viewYear }}年{{ store.viewMonth }}月</span>
        </button>
      </div>

      <!-- 顶部右侧：手机与电脑均保留一键切换「上下/左右」翻页模式钮，电脑端旁列 < 今天 > -->
      <div class="cal-header-right">
        <button
          class="icon-circle-btn swipe-mode-btn"
          type="button"
          :title="swipeDir === 'vertical' ? '当前：上下滑动翻月（点击切换左右）' : '当前：左右滑动翻月（点击切换上下）'"
          :aria-label="swipeDir === 'vertical' ? '切换为左右滑动翻月' : '切换为上下滑动翻月'"
          @click="toggleSwipeMode"
        >
          <ArrowUpDown v-if="swipeDir === 'vertical'" :size="16" :stroke-width="2" />
          <ArrowLeftRight v-else :size="16" :stroke-width="2" />
        </button>

        <div class="header-actions desktop-header-actions">
          <button class="icon-circle-btn" type="button" aria-label="上个月" title="上个月" @click="animateStepMonth(-1)">
            <ChevronLeft :size="18" :stroke-width="2" />
          </button>
          <button
            class="soft-btn"
            :class="{ 'is-away': !isViewingToday }"
            type="button"
            aria-label="回到今天"
            @click="goToday"
          >
            今天
          </button>
          <button class="icon-circle-btn" type="button" aria-label="下个月" title="下个月" @click="animateStepMonth(1)">
            <ChevronRight :size="18" :stroke-width="2" />
          </button>
        </div>
      </div>
    </header>

    <div class="cal-grid-layout">
      <!-- 左侧/主体：真·跟手物理滑动 3 月连体轨道（上下垂直列表 / 左右水平列表 + 1号正上方月份标注） -->
      <section class="glass-card cal-board" aria-label="日历面板" @wheel="onWheel">
        <div
          class="weekdays-row"
          :class="{ 'has-week-num': store.prefs.showWeekNumber }"
          aria-hidden="true"
        >
          <span v-if="store.prefs.showWeekNumber" class="week-num-head"></span>
          <span v-for="w in weekLabels" :key="w.t" :class="{ 'is-weekend-head': w.isWeekend }">{{ w.t }}</span>
        </div>

        <div
          ref="stageRef"
          class="days-stage"
          :class="[`swipe-${swipeDir}`, `rows-${activeRowCount}`, { 'is-moving': isMovingTrack }]"
          @touchstart.passive="onTouchStart"
          @touchmove="onTouchMove"
          @touchend.passive="onTouchEnd"
          @touchcancel.passive="onTouchCancel"
          @mousedown="onMouseDown"
        >
          <!-- 常驻背景月份数字水印（支持在设置中实时微调透明度、字重、字距与大小） -->
          <span
            v-if="store.prefs.watermarkEnabled !== false"
            class="month-watermark"
            :style="watermarkStyle"
            aria-hidden="true"
          >
            {{ String(store.viewMonth).padStart(2, '0') }}
          </span>

          <!-- 三月连体跟手轨道：[上月, 本月, 下月]，手指拖到哪跟到哪，松手弹性吸附定格 -->
          <div
            class="month-track"
            :class="[`is-${swipeDir}`, { 'is-snapping': isSnapping }]"
            :style="trackStyle"
          >
            <div
              v-for="pane in threeMonthPanes"
              :key="pane.key"
              class="month-pane"
              role="grid"
              :aria-label="`${pane.year}年${pane.month}月`"
            >
              <!-- 仅在上下滑动模式下于 1 号正上方独立占位显示纯文字「X月」，绝不遮挡 1 号数字；左右翻页不显示 -->
              <div
                v-if="swipeDir === 'vertical'"
                class="month-inline-head"
                :class="{ 'has-week-num': store.prefs.showWeekNumber }"
                aria-hidden="true"
              >
                <span v-if="store.prefs.showWeekNumber" class="mih-wk-pad"></span>
                <span
                  class="mih-label"
                  :style="{ gridColumnStart: (store.prefs.showWeekNumber ? 2 : 1) + pane.firstOffset }"
                >
                  {{ pane.month }}月
                </span>
              </div>

              <!-- 纯净当月网格（无跨月灰色重复行，绝不出现重复周） -->
              <div
                class="days-grid"
                :class="{ 'has-week-num': store.prefs.showWeekNumber }"
                :data-rows="pane.rows.length"
              >
                <template v-for="row in pane.rows" :key="row.key">
                  <span
                    v-if="store.prefs.showWeekNumber"
                    class="week-num-cell"
                    :class="{ 'is-current-week': row.isCurrentWeek }"
                    role="rowheader"
                    :title="`${row.weekYear}年第${row.weekNum}周`"
                    aria-hidden="true"
                  >
                    {{ row.weekNum }}
                  </span>

                  <template v-for="(cell, cIdx) in row.cells" :key="cell ? cell.dateKey : `${row.key}-e${cIdx}`">
                    <span v-if="!cell" class="day-spacer" aria-hidden="true"></span>
                    <button
                      v-else
                      type="button"
                      role="gridcell"
                      class="day-cell"
                      :class="[
                        {
                          'is-weekend': cell.isWeekend,
                          'is-rest-day': store.prefs.showHolidayBadge && cell.badge === 'rest',
                          'is-work-day': store.prefs.showHolidayBadge && cell.badge === 'work',
                          'is-today': cell.dateKey === todayKey,
                          'is-selected': cell.dateKey === store.selectedKey,
                          'has-countdown': cell.hasCountdown,
                        },
                        cell.subClass,
                      ]"
                      :aria-selected="String(cell.dateKey === store.selectedKey)"
                      :aria-label="`${cell.year}年${cell.month}月${cell.day}日 ${cell.lunarFullText}`"
                      @click="onCellClick(cell)"
                    >
                      <span
                        v-if="cell.cornerBadge"
                        class="corner-badge"
                        :class="cell.cornerBadge.cls"
                      >
                        {{ cell.cornerBadge.text }}
                      </span>
                      <span class="day-solar">{{ cell.day }}</span>
                      <span class="day-sub">{{ cell.subText }}</span>
                    </button>
                  </template>
                </template>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 右侧 / 手机端下方：选中日详情（手机端采用轻日历紧凑详情卡，电脑端展示丰富实用侧栏） -->
      <aside class="cal-aside" aria-label="日期详情">
        <!-- 手机端紧凑轻日历风详情卡（零滚动首屏，含农历/干支/宜忌/距离倒数） -->
        <section class="glass-card mobile-detail-card" aria-live="polite">
          <div class="md-top">
            <div class="md-lunar-col">
              <div class="md-lunar-title">{{ selectedInfo.lunarMonthName }}{{ selectedInfo.lunarDayName }}</div>
              <div class="md-lunar-sub">{{ selectedInfo.ganZhiYear }} · {{ selectedInfo.weekdayCn }}</div>
            </div>
            <div v-if="Boolean(store.prefs.showAlmanac)" class="md-almanac-col">
              <div class="md-alm-line">
                <span class="almanac-tag is-yi">宜</span>
                <span class="md-alm-val">{{ selectedInfo.dayYi.slice(0, 4).join(' · ') || '诸事不宜' }}</span>
              </div>
              <div class="md-alm-line">
                <span class="almanac-tag is-ji">忌</span>
                <span class="md-alm-val">{{ selectedInfo.dayJi.slice(0, 3).join(' · ') || '无' }}</span>
              </div>
            </div>
            <div v-else-if="heroHighlight.text" class="md-highlight-fallback" :class="heroHighlight.cls">
              {{ heroHighlight.text }}
            </div>
          </div>
          <div class="md-bottom">
            <Clock :size="13" :stroke-width="1.9" class="md-clock-icon" />
            <span>{{ detailCountdownText }}</span>
          </div>
        </section>

        <!-- 电脑端：完整今日/选中日卡片 -->
        <section class="glass-card hero-card desktop-only-block" aria-live="polite">
          <div class="hero-clock-bar">
            <span class="live-greet">
              <span class="live-dot" aria-hidden="true"></span>
              {{ greetingText }}
            </span>
            <span class="clock-digits">{{ clockText }}</span>
          </div>

          <div class="hero-row">
            <div class="hero-day-box">{{ selectedInfo.day }}</div>
            <div class="hero-text">
              <div class="hero-lunar-row">
                <span class="hero-lunar">
                  {{ selectedInfo.lunarMonthName }}{{ selectedInfo.lunarDayName }}
                </span>
                <span class="diff-pill" :class="{ 'is-today': selectedDelta === 0 }">
                  {{ formatDiffLabel(selectedDelta) }}
                </span>
              </div>
              <p class="hero-sub">
                {{ selectedInfo.year }}年{{ selectedInfo.month }}月 · {{ selectedInfo.weekdayCn }} · {{ selectedInfo.ganZhiYear }}
              </p>
              <p v-if="heroHighlight.text" class="hero-highlight" :class="heroHighlight.cls">
                {{ heroHighlight.text }}
              </p>
            </div>
          </div>
        </section>

        <!-- 快捷情报双卡（手机端隐藏多余占高项保持极简，或保留假期/节气在电脑端） -->
        <div class="pulse-grid">
          <button class="glass-card pulse-card" type="button" @click="goNextHoliday">
            <div class="pulse-top">
              <span class="pulse-kicker">下个法定假期</span>
              <Sparkles :size="16" :stroke-width="1.9" class="holiday-icon" />
            </div>
            <span class="pulse-main">{{ nextHoliday ? nextHoliday.name : '暂无数据' }}</span>
            <span class="pulse-sub is-rest">
              <template v-if="nextHoliday">
                {{
                  nextHoliday.status === 'ongoing'
                    ? `假期中 · 休${nextHoliday.restCount}天`
                    : `还有 ${nextHoliday.daysLeft} 天 · 休${nextHoliday.restCount}天`
                }}
              </template>
              <template v-else>暂无安排</template>
            </span>
          </button>

          <div class="glass-card pulse-card is-static">
            <div class="pulse-top">
              <span class="pulse-kicker">当前节气</span>
              <Leaf :size="16" :stroke-width="1.9" class="term-icon" />
            </div>
            <span class="pulse-main">{{ termProgress.current.name }}</span>
            <span class="pulse-sub">
              距 {{ termProgress.next.name }} {{ termProgress.daysToNext }} 天
            </span>
          </div>
        </div>

        <!-- 有倒数日时直接醒目展示在日历页下方（点击直达目标日期） -->
        <div v-if="upcomingCountdowns.length > 0" class="cal-cd-stack">
          <button
            v-for="cd in upcomingCountdowns"
            :key="cd.id"
            type="button"
            class="glass-card cal-cd-card"
            :class="{ 'is-pinned': cd.pinned }"
            @click="selectDate(cd.targetKey)"
          >
            <div class="ccd-left">
              <div class="ccd-top">
                <span class="ccd-title">{{ cd.title }}</span>
                <span class="ccd-tag">{{ cd.category || '重要' }}</span>
              </div>
              <span class="ccd-date">{{ cd.targetKey }}</span>
            </div>
            <div class="ccd-right">
              <span class="ccd-unit">{{ cd.days === 0 ? '就是今天' : '还有' }}</span>
              <strong v-if="cd.days !== 0" class="ccd-num">{{ cd.days }}</strong>
              <span v-if="cd.days !== 0" class="ccd-unit">天</span>
            </div>
          </button>
        </div>

        <!-- 电脑端专属丰富信息区 -->
        <div class="desktop-extras">
          <section v-if="Boolean(store.prefs.showAlmanac)" class="glass-card almanac-card stagger-in" aria-label="今日宜忌">
            <div class="almanac-head">
              <span class="almanac-title">黄历宜忌</span>
              <span class="almanac-meta">{{ selectedInfo.ganZhiYear }}</span>
            </div>
            <div class="almanac-row">
              <span class="almanac-tag is-yi">宜</span>
              <div class="almanac-items">
                <span v-for="item in selectedInfo.dayYi" :key="'yi-' + item" class="almanac-chip">{{ item }}</span>
              </div>
            </div>
            <div class="almanac-row">
              <span class="almanac-tag is-ji">忌</span>
              <div class="almanac-items">
                <span v-for="item in selectedInfo.dayJi" :key="'ji-' + item" class="almanac-chip">{{ item }}</span>
              </div>
            </div>
            <div v-if="selectedInfo.dayChong || selectedInfo.dayNaYin || selectedInfo.dayTianShen" class="almanac-facts">
              <span v-if="selectedInfo.dayChong">{{ selectedInfo.dayChong }}</span>
              <span v-if="selectedInfo.dayNaYin">{{ selectedInfo.dayNaYin }}</span>
              <span v-if="selectedInfo.dayTianShen">值神 · {{ selectedInfo.dayTianShen }}</span>
            </div>
          </section>

          <!-- 独立卡片 1：本月通透双栏概览（去掉生硬色块，用细分隔线 + 柔和色点融入毛玻璃调性） -->
          <section class="glass-card month-overview-card stagger-in" style="animation-delay: 40ms" aria-label="本月概览">
            <div class="desk-prog-head">
              <span class="almanac-title">{{ store.viewMonth }}月概览</span>
              <span class="mo-total-pill">共 {{ currentMonthStats.daysInMonth }} 天</span>
            </div>

            <div class="mo-split-row">
              <div class="mo-col">
                <div class="mo-col-head">
                  <span class="mo-dot is-work"></span>
                  <span class="mo-tile-label">工作日</span>
                  <span
                    v-if="currentMonthStats.workDaysPassed > 0 && currentMonthStats.workDaysPassed < currentMonthStats.workDays"
                    class="mo-rem-tag"
                  >
                    余{{ currentMonthStats.workDays - currentMonthStats.workDaysPassed }}天
                  </span>
                </div>
                <div class="mo-tile-ratio">
                  <strong>{{ currentMonthStats.workDaysPassed }}</strong>
                  <span>/ {{ currentMonthStats.workDays }} 天</span>
                </div>
              </div>

              <span class="mo-divider" aria-hidden="true"></span>

              <div class="mo-col">
                <div class="mo-col-head">
                  <span class="mo-dot is-rest"></span>
                  <span class="mo-tile-label">休息日</span>
                  <span
                    v-if="currentMonthStats.restDaysPassed > 0 && currentMonthStats.restDaysPassed < currentMonthStats.restDays"
                    class="mo-rem-tag is-rest"
                  >
                    余{{ currentMonthStats.restDays - currentMonthStats.restDaysPassed }}天
                  </span>
                </div>
                <div class="mo-tile-ratio">
                  <strong class="is-rest-num">{{ currentMonthStats.restDaysPassed }}</strong>
                  <span>/ {{ currentMonthStats.restDays }} 天</span>
                </div>
              </div>
            </div>
          </section>

          <!-- 独立卡片 2：时间进度与近期倒数 -->
          <section class="glass-card desk-progress-card stagger-in" style="animation-delay: 85ms" aria-label="时间进度">
            <div class="desk-prog-head">
              <span class="almanac-title">时间进度</span>
              <button class="desk-link-btn" type="button" @click="navigate('time')">更多时光</button>
            </div>

            <div class="desk-prog-list">
              <div class="desk-prog-item">
                <div class="desk-prog-label">
                  <span>本月已过</span>
                  <strong>{{ desktopProgress.monthPct }}%</strong>
                </div>
                <div class="desk-prog-track">
                  <span class="desk-prog-fill" :style="{ width: desktopProgress.monthPct + '%' }"></span>
                </div>
              </div>
              <div class="desk-prog-item">
                <div class="desk-prog-label">
                  <span>{{ todayDate.getFullYear() }} 年进度</span>
                  <strong>{{ desktopProgress.yearPct }}%</strong>
                </div>
                <div class="desk-prog-track">
                  <span class="desk-prog-fill is-year" :style="{ width: desktopProgress.yearPct + '%' }"></span>
                </div>
              </div>
            </div>

            <button
              v-if="nearestCountdown"
              class="desk-cd-banner"
              type="button"
              @click="navigate('countdown')"
            >
              <span class="desk-cd-title">{{ nearestCountdown.title }}</span>
              <span class="desk-cd-days">
                {{ nearestCountdown.days === 0 ? '就在今天' : `还有 ${nearestCountdown.days} 天` }}
              </span>
            </button>
          </section>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup>
/**
 * 页面 1：月历主页（融合「轻日历」单页 6 周桌面 / 智能 5-6 周手机网格、零冷却连续滚轮与方向翻页动效）
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  ArrowLeftRight,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Leaf,
  Sparkles,
} from 'lucide-vue-next';
import {
  diffDays,
  formatDiffLabel,
  getCurrentSolarTermProgress,
  getDayInfo,
  getIsoWeekNumber,
  getMonthGrid,
  getMonthWorkStats,
  getNextStatutoryHoliday,
  parseDateKey,
} from '../lib/calendarEngine.js';
import { getCountdownsOnDate, resolveCountdownStatus } from '../lib/storage.js';
import { navigate, openYmModal, selectDate, shiftMonth, store, todayKey, updatePrefs } from '../stores/appStore.js';

const todayDate = parseDateKey(todayKey);
const todayIsoWeek = getIsoWeekNumber(todayKey);
const todayYear = todayDate.getFullYear();

// 实时电子时钟（电脑端）
const nowClock = ref(new Date());
let clockTimer = null;

onMounted(() => {
  clockTimer = setInterval(() => {
    nowClock.value = new Date();
  }, 1000);
});

onBeforeUnmount(() => {
  if (clockTimer) clearInterval(clockTimer);
  clearSnapTimer();
  window.removeEventListener('mousemove', onMouseMove);
  window.removeEventListener('mouseup', onMouseUp);
});

const clockText = computed(() => {
  const d = nowClock.value;
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
});

const greetingText = computed(() => {
  const h = nowClock.value.getHours();
  if (h < 6) return '夜深了';
  if (h < 11) return '上午好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
});

// 翻月方向（由顶部切换钮与设置抽屉双向同步：'horizontal' 左右滑 | 'vertical' 上下滑）
const swipeDir = computed(() => store.prefs.swipeDirection || 'vertical');

function toggleSwipeMode() {
  const next = swipeDir.value === 'vertical' ? 'horizontal' : 'vertical';
  updatePrefs({ swipeDirection: next });
}

// 月历背景数字水印实时样式（与设置抽屉中的 4 项滑块联动）
const watermarkStyle = computed(() => {
  const opacity = (store.prefs.watermarkOpacity ?? 10) / 100;
  const weight = store.prefs.watermarkWeight ?? 500;
  const spacing = `${((store.prefs.watermarkSpacing ?? 6) / 100).toFixed(2)}em`;
  const size = `${store.prefs.watermarkSize ?? 120}px`;
  return {
    '--wm-opacity': opacity,
    '--wm-weight': weight,
    '--wm-spacing': spacing,
    '--wm-size': size,
  };
});

// ==================== 真·跟手物理滑动 3 月连体轨道（上下垂直列表 / 左右水平列表） ====================
const stageRef = ref(null);
const dragOffset = ref(0);
const isSnapping = ref(false);
const snapTarget = ref(0); // 0=停在中间(-100%), -1=滑向上月(0%), 1=滑向下月(-200%)
let snapTimer = null;

// 是否处于跟手拖动或弹性吸附中：仅此时展示跨月 1 号正上方的「X月」标注，静止停稳后自动隐藏
const isMovingTrack = computed(() => Math.abs(dragOffset.value) > 4 || isSnapping.value);

// 当前可见月份的真实行数（4/5/6 行），驱动舞台平滑自适应高度，杜绝 2 月方格被拉长变形
const activeRowCount = computed(() => {
  const targetIdx = snapTarget.value === -1 ? 0 : snapTarget.value === 1 ? 2 : 1;
  const pane = threeMonthPanes.value[targetIdx] || threeMonthPanes.value[1];
  return pane ? pane.rows.length : 5;
});

// 计算单个月份块在垂直模式下的精确像素高度（含 36px/40px 舒展月份标题行，与下方节日红底保持 8px 呼吸净距）
function getVerticalMetrics() {
  const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 920;
  return {
    headH: isDesktop ? 40 : 36,
    rowH: isDesktop ? 76 : 52,
    gap: isDesktop ? 8 : 4,
  };
}

function getPaneHeightPx(rowCount) {
  const { headH, rowH, gap } = getVerticalMetrics();
  return headH + rowCount * rowH + Math.max(0, rowCount - 1) * gap;
}

const trackStyle = computed(() => {
  if (swipeDir.value === 'horizontal') {
    const basePct = -100 - snapTarget.value * 100;
    return {
      transform: `translate3d(calc(${basePct}% + ${dragOffset.value}px), 0, 0)`,
    };
  }
  const { headH } = getVerticalMetrics();
  const panes = threeMonthPanes.value;
  const prevH = getPaneHeightPx(panes[0] ? panes[0].rows.length : 5);
  const curH = getPaneHeightPx(panes[1] ? panes[1].rows.length : 5);
  // 静止居中时多上移 headH，刚好藏住当前月标题；滑动到上/下月时同样精准对齐该月第一行
  let baseY = -(prevH + headH);
  if (snapTarget.value === -1) baseY = -headH;
  else if (snapTarget.value === 1) baseY = -(prevH + curH + headH);
  return {
    transform: `translate3d(0, ${baseY + dragOffset.value}px, 0)`,
  };
});

function clearSnapTimer() {
  if (snapTimer) {
    clearTimeout(snapTimer);
    snapTimer = null;
  }
}

/**
 * 带真·物理滑移吸附的翻月动作（按钮、滚轮、松手拖拽统一走此路径）
 */
function animateStepMonth(step) {
  if (!step) return;
  if (Math.abs(step) > 1 || store.prefs.motion === 'reduced') {
    clearSnapTimer();
    isSnapping.value = false;
    snapTarget.value = 0;
    dragOffset.value = 0;
    shiftMonth(step);
    return;
  }
  clearSnapTimer();
  isSnapping.value = true;
  dragOffset.value = 0;
  snapTarget.value = step > 0 ? 1 : -1;
  snapTimer = setTimeout(() => {
    isSnapping.value = false;
    snapTarget.value = 0;
    dragOffset.value = 0;
    shiftMonth(step);
  }, 240);
}

// 零冷却动量累加滚轮：连续滚多格瞬间跟上
let wheelSum = 0;
let wheelDir = 0;
let lastWheelTs = 0;
const WHEEL_THRESHOLD = 90;

function onWheel(e) {
  if (e.ctrlKey) return;
  const dominant = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  e.preventDefault();

  const delta = e.deltaMode === 1 ? dominant * 16 : e.deltaMode === 2 ? dominant * 500 : dominant;
  const dir = Math.sign(delta);
  if (!dir) return;

  if (dir !== wheelDir) {
    wheelSum = 0;
    wheelDir = dir;
  }
  const now = performance.now();
  if (now - lastWheelTs > 240) wheelSum = 0;
  lastWheelTs = now;

  wheelSum += delta;
  const steps = Math.min(12, Math.floor(Math.abs(wheelSum) / WHEEL_THRESHOLD));
  if (steps) {
    wheelSum -= dir * steps * WHEEL_THRESHOLD;
    animateStepMonth(dir * steps);
  }
}

// 手机触摸 + 电脑鼠标实时跟手拖拽
let touchStart = null;
let mouseStart = null;
let suppressClickUntil = 0;

function onMouseDown(e) {
  if (e.button !== 0) return;
  clearSnapTimer();
  isSnapping.value = false;
  snapTarget.value = 0;
  mouseStart = { x: e.clientX, y: e.clientY, locked: false, time: performance.now() };
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
}

function onMouseMove(e) {
  if (!mouseStart) return;
  const dx = e.clientX - mouseStart.x;
  const dy = e.clientY - mouseStart.y;
  const useVertical = swipeDir.value === 'vertical';
  const primary = useVertical ? dy : dx;
  const secondary = useVertical ? dx : dy;
  if (!mouseStart.locked && Math.abs(primary) > 6 && Math.abs(primary) > Math.abs(secondary) * 1.1) {
    mouseStart.locked = true;
  }
  if (mouseStart.locked) {
    dragOffset.value = primary;
  }
}

function onMouseUp(e) {
  window.removeEventListener('mousemove', onMouseMove);
  window.removeEventListener('mouseup', onMouseUp);
  if (!mouseStart) return;
  const start = mouseStart;
  mouseStart = null;
  if (!start.locked) {
    dragOffset.value = 0;
    return;
  }
  suppressClickUntil = Date.now() + 260;
  const primary = swipeDir.value === 'vertical' ? e.clientY - start.y : e.clientX - start.x;
  const dt = Math.max(16, performance.now() - start.time);
  const velocity = Math.abs(primary) / dt;
  if (Math.abs(primary) > 46 || (Math.abs(primary) > 22 && velocity > 0.35)) {
    animateStepMonth(primary < 0 ? 1 : -1);
  } else {
    isSnapping.value = true;
    dragOffset.value = 0;
    snapTimer = setTimeout(() => {
      isSnapping.value = false;
    }, 220);
  }
}

function onTouchStart(e) {
  if (e.touches.length !== 1) return;
  if (swipeDir.value === 'horizontal') {
    e.stopPropagation();
  }
  clearSnapTimer();
  isSnapping.value = false;
  snapTarget.value = 0;
  const t = e.touches[0];
  touchStart = { x: t.clientX, y: t.clientY, locked: false, time: performance.now() };
}

function onTouchMove(e) {
  if (!touchStart || e.touches.length !== 1) return;
  const t = e.touches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  const useVertical = swipeDir.value === 'vertical';
  const primary = useVertical ? dy : dx;
  const secondary = useVertical ? dx : dy;

  if (!touchStart.locked) {
    if (Math.abs(primary) > 8 && Math.abs(primary) > Math.abs(secondary) * 1.08) {
      touchStart.locked = true;
    } else if (Math.abs(secondary) > 14 && Math.abs(secondary) > Math.abs(primary) * 1.15) {
      // 垂直模式下左右滑放行给外层 App.vue 切主菜单
      touchStart = null;
      return;
    }
  }
  if (touchStart && touchStart.locked) {
    e.stopPropagation();
    if (e.cancelable) e.preventDefault();
    dragOffset.value = primary;
  }
}

function onTouchEnd(e) {
  if (!touchStart) return;
  const start = touchStart;
  touchStart = null;
  if (swipeDir.value === 'horizontal') {
    e.stopPropagation();
  }
  if (!start.locked) {
    dragOffset.value = 0;
    return;
  }
  e.stopPropagation();
  suppressClickUntil = Date.now() + 260;
  const t = e.changedTouches && e.changedTouches[0];
  const primary = t
    ? swipeDir.value === 'vertical'
      ? t.clientY - start.y
      : t.clientX - start.x
    : dragOffset.value;
  const dt = Math.max(16, performance.now() - start.time);
  const velocity = Math.abs(primary) / dt;

  if (Math.abs(primary) > 42 || (Math.abs(primary) > 20 && velocity > 0.32)) {
    animateStepMonth(primary < 0 ? 1 : -1);
  } else {
    isSnapping.value = true;
    dragOffset.value = 0;
    snapTimer = setTimeout(() => {
      isSnapping.value = false;
    }, 220);
  }
}

function onTouchCancel() {
  touchStart = null;
  isSnapping.value = true;
  dragOffset.value = 0;
  snapTimer = setTimeout(() => {
    isSnapping.value = false;
  }, 200);
}

function onCellClick(cell) {
  if (Date.now() < suppressClickUntil) return;
  selectDate(cell.dateKey);
}

// ==================== 构建单个纯净月份块（仅当月真实日期 + 1号正上方月份标题） ====================
function buildMonthPane(year, month) {
  const weekStart = store.prefs.weekStart;
  const showBadge = store.prefs.showHolidayBadge;
  const showSolarTerms = store.prefs.showSolarTerms;
  const showLunar = store.prefs.showLunar;
  const first = new Date(year, month - 1, 1);
  const firstOffset = (first.getDay() - weekStart + 7) % 7;
  const totalDays = new Date(year, month, 0).getDate();
  const totalRows = Math.ceil((firstOffset + totalDays) / 7);

  const flat = new Array(totalRows * 7).fill(null);
  for (let d = 1; d <= totalDays; d++) {
    const cell = getDayInfo(year, month, d);
    const isStatutoryRest = showBadge && cell.badge === 'rest';
    const isStatutoryWork = showBadge && cell.badge === 'work';
    const isToday = cell.dateKey === todayKey;

    let subText = '';
    let subClass = '';
    if (cell.subType === 'festival') {
      subText = cell.subLabel;
      subClass = isStatutoryRest ? 'sub-rest' : 'sub-festival';
    } else if (cell.subType === 'solar-term' && showSolarTerms) {
      subText = cell.subLabel;
      subClass = 'sub-solar-term';
    } else if (showLunar) {
      subText = cell.subLabel;
      if (isStatutoryRest) subClass = 'sub-rest';
      else if (cell.subType === 'lunar-month') subClass = 'sub-lunar-month';
    }

    let cornerBadge = null;
    if (isStatutoryWork) cornerBadge = { text: '班', cls: 'is-work-badge' };
    else if (isStatutoryRest) cornerBadge = { text: '休', cls: 'is-rest-badge' };
    else if (isToday) cornerBadge = { text: '今', cls: 'is-today-badge' };

    const cds = getCountdownsOnDate(cell.dateKey, store.countdowns);
    const hasCountdown = cds.length > 0;

    flat[firstOffset + d - 1] = {
      ...cell,
      subText,
      subClass,
      cornerBadge,
      hasCountdown,
    };
  }

  const rows = [];
  for (let r = 0; r < totalRows; r++) {
    const slice = flat.slice(r * 7, r * 7 + 7);
    const refCell = slice.find(Boolean);
    const weekNum = refCell ? getIsoWeekNumber(refCell.dateKey) : 1;
    const isCurrentWeek =
      Boolean(refCell) &&
      refCell.year === todayYear &&
      weekNum === todayIsoWeek &&
      slice.some((c) => c && c.dateKey === todayKey);
    rows.push({
      key: `${year}-${month}-r${r}`,
      weekYear: refCell ? refCell.year : year,
      weekNum,
      isCurrentWeek,
      cells: slice,
    });
  }

  return {
    key: `${year}-${month}`,
    year,
    month,
    firstOffset,
    rows,
  };
}

// 三月连体数据：[上月, 本月, 下月]
const threeMonthPanes = computed(() => {
  const prevD = new Date(store.viewYear, store.viewMonth - 2, 1);
  const nextD = new Date(store.viewYear, store.viewMonth, 1);
  return [
    buildMonthPane(prevD.getFullYear(), prevD.getMonth() + 1),
    buildMonthPane(store.viewYear, store.viewMonth),
    buildMonthPane(nextD.getFullYear(), nextD.getMonth() + 1),
  ];
});

const midInfo = computed(() => getDayInfo(store.viewYear, store.viewMonth, 15));

const isViewingToday = computed(
  () =>
    store.selectedKey === todayKey &&
    store.viewYear === todayDate.getFullYear() &&
    store.viewMonth === todayDate.getMonth() + 1
);

const weekLabels = computed(() =>
  store.prefs.weekStart === 1
    ? [
        { t: '一', isWeekend: false },
        { t: '二', isWeekend: false },
        { t: '三', isWeekend: false },
        { t: '四', isWeekend: false },
        { t: '五', isWeekend: false },
        { t: '六', isWeekend: true },
        { t: '日', isWeekend: true },
      ]
    : [
        { t: '日', isWeekend: true },
        { t: '一', isWeekend: false },
        { t: '二', isWeekend: false },
        { t: '三', isWeekend: false },
        { t: '四', isWeekend: false },
        { t: '五', isWeekend: false },
        { t: '六', isWeekend: true },
      ]
);

const selectedInfo = computed(() => {
  const d = parseDateKey(store.selectedKey);
  return getDayInfo(d.getFullYear(), d.getMonth() + 1, d.getDate());
});

const selectedDelta = computed(() => diffDays(store.selectedKey, todayKey));

const heroHighlight = computed(() => {
  const info = selectedInfo.value;
  const cds = getCountdownsOnDate(store.selectedKey, store.countdowns);

  if (info.badge === 'rest') {
    return { text: `法定休假 · ${info.statutoryName}`, cls: 'is-rest' };
  }
  if (info.badge === 'work') {
    return { text: `调休补班 · ${info.statutoryName}`, cls: 'is-work' };
  }
  if (info.solarTerm) {
    return { text: `二十四节气 · ${info.solarTerm}`, cls: 'is-term' };
  }
  if (cds.length > 0) {
    return { text: `纪念日 · ${cds[0].title}`, cls: 'is-accent' };
  }
  if (info.allFestivals.length > 0) {
    return { text: info.allFestivals[0], cls: 'is-accent' };
  }
  return { text: '', cls: '' };
});

const nextHoliday = computed(() => getNextStatutoryHoliday(todayKey));
const termProgress = computed(() => getCurrentSolarTermProgress(todayKey));
const currentMonthStats = computed(() =>
  getMonthWorkStats(store.viewYear, store.viewMonth, todayKey)
);

// 复刻「轻日历」底部倒数一句（含周数换算，直观清晰）
function formatRelativeWeeks(days) {
  const abs = Math.abs(days);
  if (abs < 7) return '';
  const w = Math.floor(abs / 7);
  const r = abs % 7;
  return `（${w}周${r ? `${r}天` : ''}）`;
}

const detailCountdownText = computed(() => {
  if (selectedDelta.value === 0) {
    if (nextHoliday.value) {
      if (nextHoliday.value.status === 'ongoing') {
        return `${nextHoliday.value.name}假期中 · 共休${nextHoliday.value.restCount}天`;
      }
      const d = nextHoliday.value.daysLeft;
      return `距离 ${nextHoliday.value.name} 还有 ${d} 天${formatRelativeWeeks(d)} · 休${nextHoliday.value.restCount}天`;
    }
    return `当前节气 ${termProgress.value.current.name} · 距 ${termProgress.value.next.name} ${termProgress.value.daysToNext} 天`;
  }
  const info = selectedInfo.value;
  const name = info.statutoryName || info.solarTerm || info.allFestivals[0] || `${info.month}月${info.day}日`;
  const d = selectedDelta.value;
  const status = d > 0 ? `还有 ${d} 天` : `已过去 ${Math.abs(d)} 天`;
  return `距离 ${info.year}年${name} ${status}${formatRelativeWeeks(d)}`;
});

// 电脑端右侧：本月/今年进度 + 最近一条倒数日速览
const desktopProgress = computed(() => {
  const y = todayDate.getFullYear();
  const m = todayDate.getMonth() + 1;
  const d = todayDate.getDate();
  const daysInMonth = new Date(y, m, 0).getDate();
  const yearStart = new Date(y, 0, 1);
  const yearEnd = new Date(y + 1, 0, 1);
  const totalYearDays = Math.round((yearEnd - yearStart) / 86400000);
  const passedYearDays = Math.floor((todayDate - yearStart) / 86400000) + 1;
  return {
    monthPct: Math.min(100, Math.round((d / daysInMonth) * 100)),
    yearPct: Math.min(100, Number(((passedYearDays / totalYearDays) * 100).toFixed(1))),
  };
});

const upcomingCountdowns = computed(() =>
  store.countdowns
    .map((item) => {
      const st = resolveCountdownStatus(item, todayKey);
      return { ...item, ...st };
    })
    .filter((item) => !item.isPast)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.days - b.days)
);

const nearestCountdown = computed(() => upcomingCountdowns.value[0] || null);

function goToday() {
  selectDate(todayKey);
}

function goNextHoliday() {
  if (!nextHoliday.value) return;
  selectDate(nextHoliday.value.startKey);
}
</script>

<style scoped>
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

.cal-ganzhi-pill {
  display: none;
  padding: 4px 11px;
  border-radius: var(--radius-pill);
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border);
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
}

.cal-grid-layout {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cal-board {
  padding: 12px 8px 12px 5px;
  user-select: none;
  -webkit-user-select: none;
}

.weekdays-row {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  column-gap: 3px;
  text-align: center;
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}

.weekdays-row .is-weekend-head {
  color: var(--rest);
}

.weekdays-row.has-week-num {
  grid-template-columns: 15px repeat(7, minmax(0, 1fr));
}

.week-num-head {
  display: block;
}

.cal-header-right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.swipe-mode-btn {
  width: 34px;
  height: 34px;
  color: var(--ink-2);
}

/* 自适应当前月真实行数高度（每行固定 52px 黄金方格，4/5/6 行平滑伸缩绝不变形拉长） */
.days-stage {
  --row-h: 52px;
  --row-gap: 4px;
  position: relative;
  height: calc(5 * var(--row-h) + 4 * var(--row-gap) + 4px);
  padding: 2px;
  overflow: hidden;
  cursor: grab;
  touch-action: none;
  transition: height 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.days-stage.rows-4 {
  height: calc(4 * var(--row-h) + 3 * var(--row-gap) + 4px);
}

.days-stage.rows-5 {
  height: calc(5 * var(--row-h) + 4 * var(--row-gap) + 4px);
}

.days-stage.rows-6 {
  height: calc(6 * var(--row-h) + 5 * var(--row-gap) + 4px);
}

.days-stage:active {
  cursor: grabbing;
}

/* 三月连体真跟手物理轨道：水平并排或垂直堆叠 */
.month-track {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  display: flex;
  will-change: transform;
}

.month-track.is-horizontal {
  flex-direction: row;
}

.month-track.is-vertical {
  flex-direction: column;
  height: auto;
}

.month-track.is-snapping {
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.month-pane {
  position: relative;
  flex: 0 0 100%;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.month-track.is-vertical .month-pane {
  flex: 0 0 auto;
  height: auto;
}

/* 仅上下滑动时的独立跨月月份标题行（36px 舒展留白，与下方带边框节日格拉开 8px 净距，柔和主题渐变字感） */
.month-inline-head {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  column-gap: 3px;
  align-items: center;
  height: 36px;
  padding: 8px 0 8px;
  flex-shrink: 0;
  pointer-events: none;
}

.month-inline-head.has-week-num {
  grid-template-columns: 15px repeat(7, minmax(0, 1fr));
}

.mih-label {
  justify-self: center;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--accent);
  line-height: 1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* 常驻月历数字水印（由设置滑块实时驱动：透明度、字重、字距、大小） */
.month-watermark {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-site);
  font-size: var(--wm-size, 120px);
  font-weight: var(--wm-weight, 500);
  line-height: 1;
  letter-spacing: var(--wm-spacing, 0.06em);
  text-indent: var(--wm-spacing, 0.06em);
  font-variant-numeric: tabular-nums;
  background: linear-gradient(180deg, var(--accent) 25%, color-mix(in srgb, var(--accent) 36%, transparent) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  opacity: var(--wm-opacity, 0.1);
  pointer-events: none;
  user-select: none;
  z-index: 0;
  transition: opacity 0.15s ease, font-size 0.15s ease;
}

/* 单月纯净网格（固定行高 52px，绝不拉伸变形） */
.days-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  grid-auto-rows: var(--row-h);
  column-gap: 3px;
  row-gap: var(--row-gap);
}

.days-grid.has-week-num {
  grid-template-columns: 15px repeat(7, minmax(0, 1fr));
}

.day-spacer {
  display: block;
}

/* 4 套翻月过渡动效（全程禁止小数 scale，退场层 inset: 2px 与网格像素级对齐，彻底杜绝字体模糊与位移抖动） */
.cal-slide-up-enter-active,
.cal-slide-up-leave-active,
.cal-slide-down-enter-active,
.cal-slide-down-leave-active,
.cal-slide-left-enter-active,
.cal-slide-left-leave-active,
.cal-slide-right-enter-active,
.cal-slide-right-leave-active {
  transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease;
}

.cal-float-up-enter-active,
.cal-float-up-leave-active,
.cal-float-down-enter-active,
.cal-float-down-leave-active,
.cal-float-left-enter-active,
.cal-float-left-leave-active,
.cal-float-right-enter-active,
.cal-float-right-leave-active {
  transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.26s ease;
}

.cal-fade-enter-active,
.cal-fade-leave-active {
  transition: opacity 0.22s ease;
}

.cal-blur-enter-active,
.cal-blur-leave-active {
  transition: opacity 0.22s ease, filter 0.22s ease;
}

.cal-slide-up-leave-active,
.cal-slide-down-leave-active,
.cal-slide-left-leave-active,
.cal-slide-right-leave-active,
.cal-float-up-leave-active,
.cal-float-down-leave-active,
.cal-float-left-leave-active,
.cal-float-right-leave-active,
.cal-fade-leave-active,
.cal-blur-leave-active {
  position: absolute;
  inset: 2px;
  pointer-events: none;
  z-index: 0;
}

/* 1. 推移（纯整数像素位移，锐利干脆） */
.cal-slide-up-enter-from { opacity: 0; transform: translate3d(0, 26px, 0); }
.cal-slide-up-leave-to { opacity: 0; transform: translate3d(0, -22px, 0); }
.cal-slide-down-enter-from { opacity: 0; transform: translate3d(0, -26px, 0); }
.cal-slide-down-leave-to { opacity: 0; transform: translate3d(0, 22px, 0); }
.cal-slide-left-enter-from { opacity: 0; transform: translate3d(32px, 0, 0); }
.cal-slide-left-leave-to { opacity: 0; transform: translate3d(-26px, 0, 0); }
.cal-slide-right-enter-from { opacity: 0; transform: translate3d(-32px, 0, 0); }
.cal-slide-right-leave-to { opacity: 0; transform: translate3d(26px, 0, 0); }

/* 2. 微浮（轻盈短距浮现，高级耐看） */
.cal-float-up-enter-from { opacity: 0; transform: translate3d(0, 14px, 0); }
.cal-float-up-leave-to { opacity: 0; transform: translate3d(0, -8px, 0); }
.cal-float-down-enter-from { opacity: 0; transform: translate3d(0, -14px, 0); }
.cal-float-down-leave-to { opacity: 0; transform: translate3d(0, 8px, 0); }
.cal-float-left-enter-from { opacity: 0; transform: translate3d(16px, 0, 0); }
.cal-float-left-leave-to { opacity: 0; transform: translate3d(-10px, 0, 0); }
.cal-float-right-enter-from { opacity: 0; transform: translate3d(-16px, 0, 0); }
.cal-float-right-leave-to { opacity: 0; transform: translate3d(10px, 0, 0); }

/* 3. 淡入（零位移纯粹呼吸渐变） */
.cal-fade-enter-from,
.cal-fade-leave-to { opacity: 0; }

/* 4. 柔焦（极轻度毛玻璃景深定焦） */
.cal-blur-enter-from,
.cal-blur-leave-to {
  opacity: 0;
  filter: blur(4px);
}

.week-num-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 9.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--ink-3);
  opacity: 0.56;
  user-select: none;
}

.week-num-cell.is-current-week {
  color: var(--accent);
  font-weight: 700;
  opacity: 1;
}

.day-cell {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  border: 1.5px solid transparent;
  background: transparent;
  color: var(--ink);
  transition: background-color 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
}

.day-cell:hover {
  background: var(--glass-bg-soft);
}

.day-cell:active {
  transform: scale(0.94);
}

/* 周六日日期数字标红（调休补班日除外，保持正常字色；即使今天或选中也保持红色） */
.day-cell.is-weekend:not(.is-work-day) .day-solar {
  color: var(--rest);
}

/* 法定休假：柔和粉红底 + 红色文字 */
.day-cell.is-rest-day {
  background: var(--rest-band);
}

.day-cell.is-rest-day:hover {
  background: var(--rest-band-hover);
}

.day-cell.is-rest-day .day-solar,
.day-cell.is-rest-day .day-sub {
  color: var(--rest);
}

/* 调休补班：柔和灰底 + 正常黑色数字（绝不标红） */
.day-cell.is-work-day {
  background: var(--work-band);
}

.day-cell.is-work-day:hover {
  background: var(--work-band-hover);
}

.day-cell.is-work-day .day-solar {
  color: var(--ink);
}

/* 倒数日标记：保留完整农历，采用极淡主题描边方框 + 主题色日期数字（与今天实底、选中粗框形成清晰克制区分） */
.day-cell.has-countdown:not(.is-today):not(.is-selected):not(.is-rest-day) {
  background: color-mix(in srgb, var(--accent) 6%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 34%, transparent);
}

.day-cell.has-countdown:not(.is-rest-day):not(.is-weekend) .day-solar {
  color: var(--accent);
}

/* 今天：柔和主题浅底（若今天本身是周末或法定休假，数字仍保持红色） */
.day-cell.is-today:not(.is-rest-day) {
  background: var(--accent-soft);
}

.day-cell.is-today:not(.is-rest-day):not(.is-weekend) .day-solar {
  color: var(--accent);
}

/* 选中态：柔和主题柔底 + 内描边（绝不被容器裁切顶部圆角，点击微缩回弹更克制高级） */
@keyframes day-select-pop {
  0% {
    transform: scale(0.95);
  }
  100% {
    transform: scale(1);
  }
}

.day-cell.is-selected {
  border-color: transparent;
  background: var(--accent-soft);
  box-shadow: inset 0 0 0 1.6px var(--accent), 0 4px 12px var(--accent-soft);
  animation: day-select-pop 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.day-cell.is-selected:not(.is-rest-day):not(.is-weekend) .day-solar {
  color: var(--accent);
}

.day-cell.is-selected.is-work-day .day-solar {
  color: var(--accent);
}

.day-cell.is-selected.is-rest-day,
.day-cell.is-selected.is-rest-day:hover {
  background: var(--rest-band);
  box-shadow: inset 0 0 0 1.6px var(--accent);
}

/* 跨月日期弱化 */
.day-cell.is-outside {
  opacity: 0.36;
}

.day-solar {
  margin-top: 2px;
  font-size: clamp(16px, 4.5vw, 19px);
  font-weight: 700;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.day-sub {
  margin-top: 2px;
  max-width: 92%;
  font-size: clamp(9.5px, 2.6vw, 11px);
  line-height: 1.2;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.day-cell.sub-solar-term .day-sub {
  color: var(--term);
  font-weight: 600;
}

.day-cell.sub-festival:not(.is-rest-day) .day-sub,
.day-cell.sub-countdown:not(.is-rest-day) .day-sub {
  color: var(--accent);
  font-weight: 600;
}

.day-cell.sub-lunar-month .day-sub {
  color: var(--ink-2);
  font-weight: 600;
}

.corner-badge {
  position: absolute;
  top: 1px;
  right: 1px;
  min-width: 13px;
  height: 13px;
  padding: 0 2px;
  border-radius: 4px;
  font-size: 8.5px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  color: #ffffff;
}

.corner-badge.is-rest-badge {
  background: var(--rest);
}

.corner-badge.is-work-badge {
  background: var(--work);
}

.corner-badge.is-today-badge {
  background: var(--accent);
}

.cd-bar {
  position: absolute;
  bottom: 3px;
  width: 14px;
  height: 2.5px;
  border-radius: 999px;
  background: var(--accent);
  opacity: 0.78;
}

/* ==================== 右侧 / 手机端详情区 ==================== */
.cal-aside {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* 手机端紧凑轻日历风详情卡（单屏零滚动） */
.mobile-detail-card {
  padding: 12px 14px 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.md-top {
  display: grid;
  grid-template-columns: 98px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
}

.md-lunar-title {
  font-size: 17px;
  font-weight: 700;
  color: var(--ink);
  line-height: 1.25;
}

.md-lunar-sub {
  margin-top: 3px;
  font-size: 11px;
  color: var(--ink-3);
  white-space: nowrap;
}

.md-almanac-col {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.md-alm-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.md-alm-val {
  font-size: 12px;
  color: var(--ink-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.md-highlight-fallback {
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-2);
}

.md-bottom {
  padding-top: 8px;
  border-top: 1px solid var(--glass-border-subtle);
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--ink-2);
}

.md-clock-icon {
  color: var(--accent);
  flex-shrink: 0;
}

.almanac-tag {
  width: 19px;
  height: 19px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.almanac-tag.is-yi {
  background: var(--term-soft);
  color: var(--term);
}

.almanac-tag.is-ji {
  background: var(--rest-soft);
  color: var(--rest);
}

.desktop-only-block,
.desktop-extras {
  display: none;
}

.pulse-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.pulse-card {
  padding: 11px 14px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  text-align: left;
  transition: transform 0.14s ease, background 0.16s ease;
}

.pulse-card:hover {
  background: var(--glass-bg-strong);
  transform: translateY(-2px);
}

.pulse-card.is-static {
  cursor: default;
}

.pulse-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 2px;
}

.pulse-kicker {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}

.holiday-icon {
  color: var(--rest);
}

.term-icon {
  color: var(--term);
}

.pulse-main {
  font-size: 16px;
  font-weight: 700;
  color: var(--ink);
}

.pulse-sub {
  font-size: 12px;
  font-weight: 600;
  color: var(--accent);
}

.pulse-sub.is-rest {
  color: var(--rest);
}

/* 日历页醒目倒数日卡片列表 */
.cal-cd-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cal-cd-card {
  width: 100%;
  padding: 12px 15px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  text-align: left;
  transition: transform 0.16s ease, background 0.16s ease;
}

.cal-cd-card:hover {
  background: var(--glass-bg-strong);
  transform: translateY(-2px);
}

.cal-cd-card.is-pinned {
  background: linear-gradient(
    145deg,
    color-mix(in srgb, var(--accent) 14%, var(--glass-bg-strong)) 0%,
    color-mix(in srgb, var(--accent) 6%, var(--glass-bg-strong)) 100%
  );
  border-color: color-mix(in srgb, var(--accent) 36%, transparent);
}

.ccd-left {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.ccd-top {
  display: flex;
  align-items: center;
  gap: 7px;
}

.ccd-title {
  font-size: 14.5px;
  font-weight: 700;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ccd-tag {
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 10.5px;
  font-weight: 600;
  flex-shrink: 0;
}

.ccd-date {
  font-size: 11.5px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.ccd-right {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}

.ccd-num {
  font-size: 24px;
  font-weight: 800;
  color: var(--accent);
  line-height: 1;
}

.ccd-unit {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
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

/* ==================== 电脑端宽屏布局（固定 6 周 + 丰富侧栏 + 上下翻页动效） ==================== */
@media (min-width: 920px) {
  .cal-ganzhi-pill {
    display: inline-flex;
  }

  .cal-grid-layout {
    display: grid;
    grid-template-columns: minmax(0, 1.85fr) minmax(320px, 1fr);
    align-items: start;
    gap: 22px;
  }

  .cal-board {
    padding: 20px 22px 20px;
  }

  .weekdays-row {
    column-gap: 8px;
    margin-bottom: 10px;
    font-size: 13px;
  }

  .weekdays-row.has-week-num {
    grid-template-columns: 30px repeat(7, minmax(0, 1fr));
  }

  .month-watermark {
    font-size: calc(var(--wm-size, 120px) * 1.28);
  }

  .days-stage {
    --row-h: 76px;
    --row-gap: 8px;
    padding: 3px;
    touch-action: auto;
  }

  .month-inline-head {
    height: 40px;
    padding: 10px 0 8px;
    column-gap: 8px;
  }

  .month-inline-head.has-week-num {
    grid-template-columns: 30px repeat(7, minmax(0, 1fr));
  }

  .mih-label {
    font-size: 14.5px;
  }

  .days-grid {
    column-gap: 8px;
  }

  .days-grid.has-week-num {
    grid-template-columns: 30px repeat(7, minmax(0, 1fr));
  }

  .week-num-cell {
    font-size: 11.5px;
  }

  .day-cell {
    aspect-ratio: auto;
    height: 100%;
    border-radius: 16px;
    border-width: 2px;
  }

  .day-solar {
    margin-top: 0;
    font-size: 21px;
  }

  .day-sub {
    margin-top: 4px;
    font-size: 11.5px;
  }

  .corner-badge {
    top: 5px;
    right: 5px;
    min-width: 18px;
    height: 18px;
    font-size: 10px;
    border-radius: 6px;
  }

  .mobile-detail-card {
    display: none;
  }

  .desktop-only-block {
    display: block;
  }

  .cal-aside {
    gap: 14px;
  }

  .hero-card {
    padding: 18px 20px 20px;
  }

  /* 统一电脑端右侧所有玻璃卡片的克制灵动悬浮反馈（轻浮微亮，整体调性一致） */
  .hero-card,
  .pulse-card,
  .almanac-card,
  .month-overview-card,
  .desk-progress-card {
    transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.2s ease,
      border-color 0.2s ease, box-shadow 0.22s ease;
  }

  .hero-card:hover,
  .pulse-card:hover,
  .almanac-card:hover,
  .month-overview-card:hover,
  .desk-progress-card:hover {
    background: var(--glass-bg-strong);
    transform: translateY(-2px);
    box-shadow: 0 14px 32px rgba(15, 23, 42, 0.08), var(--glass-inset);
  }

  .hero-card:hover .hero-day-box {
    transform: scale(1.03);
    box-shadow: 0 10px 24px var(--accent-shadow);
  }

  .hero-clock-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 12px;
    margin-bottom: 14px;
    border-bottom: 1px solid var(--glass-border-subtle);
  }

  .live-greet {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--ink-2);
  }

  .live-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--term);
    box-shadow: 0 0 0 4px var(--term-soft);
  }

  .clock-digits {
    font-size: 15px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.02em;
  }

  .hero-row {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .hero-day-box {
    width: 64px;
    height: 64px;
    border-radius: 20px;
    background: var(--accent-grad);
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 32px;
    font-weight: 700;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
    box-shadow: 0 8px 22px var(--accent-shadow);
    flex-shrink: 0;
    transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s ease;
  }

  .hero-text {
    flex: 1;
    min-width: 0;
  }

  .hero-lunar-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .hero-lunar {
    font-size: 20px;
    font-weight: 700;
  }

  .diff-pill {
    padding: 2px 9px;
    border-radius: var(--radius-pill);
    background: var(--glass-bg-soft);
    border: 1px solid var(--glass-border);
    font-size: 11.5px;
    font-weight: 600;
    color: var(--ink-2);
  }

  .diff-pill.is-today {
    background: var(--accent-soft);
    border-color: transparent;
    color: var(--accent);
  }

  .hero-sub {
    margin: 4px 0 0;
    font-size: 13px;
    color: var(--ink-2);
  }

  .hero-highlight {
    margin: 4px 0 0;
    font-size: 12.5px;
    line-height: 1.4;
    min-height: 18px;
    color: var(--ink-3);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .hero-highlight.is-rest {
    color: var(--rest);
    font-weight: 600;
  }

  .hero-highlight.is-work {
    color: var(--work);
    font-weight: 600;
  }

  .hero-highlight.is-term {
    color: var(--term);
    font-weight: 600;
  }

  .hero-highlight.is-accent {
    color: var(--accent);
    font-weight: 600;
  }

  .pulse-card {
    padding: 14px 16px;
    gap: 4px;
  }

  .desktop-extras {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .almanac-card,
  .month-overview-card,
  .desk-progress-card {
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .almanac-head,
  .desk-prog-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .almanac-title {
    font-size: 13px;
    font-weight: 700;
    color: var(--ink);
  }

  .almanac-meta {
    font-size: 11.5px;
    color: var(--ink-3);
  }

  .almanac-row {
    display: flex;
    align-items: flex-start;
    gap: 8px;
  }

  .almanac-items {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }

  .almanac-chip {
    padding: 2px 7px;
    border-radius: 6px;
    background: var(--glass-bg-soft);
    border: 1px solid var(--glass-border-subtle);
    font-size: 11.5px;
    color: var(--ink-2);
  }

  .almanac-facts {
    margin-top: 2px;
    padding-top: 8px;
    border-top: 1px solid var(--glass-border-subtle);
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
    font-size: 11.5px;
    color: var(--ink-3);
  }

  /* 独立月度概览卡：轻透双栏 + 柔和色点 + 细竖分隔线，完全融入毛玻璃体系 */
  .mo-total-pill {
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--glass-bg-soft);
    border: 1px solid var(--glass-border-subtle);
    font-size: 11px;
    font-weight: 600;
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
  }

  .mo-split-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 1px minmax(0, 1fr);
    align-items: center;
    gap: 14px;
    padding-top: 2px;
  }

  .mo-divider {
    width: 1px;
    height: 36px;
    background: var(--glass-border-subtle);
  }

  .mo-col {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  .mo-col-head {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .mo-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .mo-dot.is-work {
    background: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
  }

  .mo-dot.is-rest {
    background: var(--rest);
    box-shadow: 0 0 0 3px var(--rest-soft);
  }

  .mo-tile-label {
    font-size: 12px;
    font-weight: 600;
    color: var(--ink-2);
  }

  .mo-rem-tag {
    margin-left: auto;
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 10.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .mo-rem-tag.is-rest {
    background: var(--rest-soft);
    color: var(--rest);
  }

  .mo-tile-ratio {
    display: flex;
    align-items: baseline;
    gap: 4px;
    font-variant-numeric: tabular-nums;
  }

  .mo-tile-ratio strong {
    font-size: 23px;
    font-weight: 700;
    line-height: 1.1;
    color: var(--ink);
  }

  .mo-tile-ratio strong.is-rest-num {
    color: var(--rest);
  }

  .mo-tile-ratio span {
    font-size: 12px;
    color: var(--ink-3);
  }

  .desk-link-btn {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--accent);
    padding: 2px 6px;
    border-radius: 6px;
    transition: background 0.14s ease;
  }

  .desk-link-btn:hover {
    background: var(--accent-soft);
  }

  .desk-prog-list {
    display: flex;
    flex-direction: column;
    gap: 9px;
  }

  .desk-prog-item {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .desk-prog-label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12px;
    color: var(--ink-2);
  }

  .desk-prog-label strong {
    font-variant-numeric: tabular-nums;
    color: var(--ink);
  }

  .desk-prog-track {
    height: 6px;
    border-radius: 999px;
    background: var(--glass-border-subtle);
    overflow: hidden;
  }

  .desk-prog-fill {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: var(--accent-grad);
    transition: width 0.35s ease;
  }

  .desk-prog-fill.is-year {
    background: linear-gradient(90deg, var(--term) 0%, var(--accent) 100%);
  }

  .desk-cd-banner {
    margin-top: 2px;
    padding: 9px 12px;
    border-radius: 12px;
    background: var(--accent-soft);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    transition: filter 0.15s ease;
  }

  .desk-cd-banner:hover {
    filter: brightness(0.96);
  }

  .desk-cd-title {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--ink);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .desk-cd-days {
    font-size: 12px;
    font-weight: 700;
    color: var(--accent);
    flex-shrink: 0;
  }
}
</style>
