<template>
  <div class="time-page">
    <!-- 1. 顶部整合：倒数日区块（去掉套娃外框，恢复大气独立毛玻璃卡片与正常舒展字号） -->
    <section class="cd-section">
      <div class="cd-section-head">
        <span class="cd-section-title">倒数日</span>
        <button class="primary-btn cd-head-add" type="button" @click="openCreateCd">
          <Plus :size="15" :stroke-width="2.3" />
          <span>新建</span>
        </button>
      </div>

      <div v-if="cdItems.length === 0" class="glass-card cd-empty-row" @click="openCreateCd">
        <span>暂无倒数日</span>
      </div>

      <div v-else class="cd-cards-stack">
        <article
          v-for="{ item, status } in cdItems"
          :key="item.id"
          class="glass-card cd-card"
          :class="{ 'is-pinned': item.pinned }"
        >
          <button class="cd-left" type="button" @click="jumpToCalendarDate(status.targetKey)">
            <div class="cd-title-row">
              <span class="cd-title">{{ item.title }}</span>
              <span class="cd-tag">{{ item.category || '重要' }}</span>
            </div>
            <span class="cd-meta">
              {{ status.targetKey }} · {{ item.repeat === 'yearly' ? '每年重复' : '单次' }}
            </span>
          </button>

          <div class="cd-right">
            <div class="cd-counter">
              <span class="cd-unit">
                {{ status.days === 0 ? '就是今天' : status.days > 0 ? '还有' : '已过' }}
              </span>
              <template v-if="status.days !== 0">
                <span class="cd-num">{{ Math.abs(status.days) }}</span>
                <span class="cd-unit">天</span>
              </template>
            </div>
            <div class="cd-ops">
              <button
                class="cd-icon-btn"
                type="button"
                :title="item.pinned ? '取消置顶' : '置顶高亮'"
                aria-label="置顶"
                @click="pinCountdownItem(item.id)"
              >
                <Pin :size="15" :stroke-width="1.9" />
              </button>
              <button
                class="cd-icon-btn"
                type="button"
                title="删除"
                aria-label="删除"
                @click="removeCountdownItem(item.id)"
              >
                <Trash2 :size="15" :stroke-width="1.9" />
              </button>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- 2. 实时时钟与今日流逝大卡 -->
    <section class="glass-card today-hero">
      <div class="th-top">
        <div class="th-left">
          <div class="th-badges">
            <span class="th-badge">
              <span class="live-dot" aria-hidden="true"></span>
              {{ greetingText }}
            </span>
            <span class="th-lunar-pill">{{ todayInfo.lunarFullText }} · {{ todayInfo.ganZhiYear }}</span>
          </div>
          <div class="th-clock">
            <span class="clock-seg">{{ clockParts.h }}</span>
            <span class="clock-colon" aria-hidden="true">:</span>
            <span class="clock-seg">{{ clockParts.m }}</span>
            <span class="clock-colon" aria-hidden="true">:</span>
            <span class="clock-seg">{{ clockParts.s }}</span>
          </div>
        </div>
        <div class="th-right">
          <span class="th-pct">{{ dayProgress.percent }}%</span>
          <span class="th-sub">今日已过</span>
        </div>
      </div>
      <div class="bar-track is-lg">
        <div class="bar-fill is-shimmer" :style="{ width: dayProgress.percent + '%' }"></div>
      </div>
      <div class="bar-foot">
        <span>已过 {{ dayProgress.passedHours }} 小时</span>
        <span>今日剩余 {{ dayProgress.remainHours }} 小时</span>
      </div>
    </section>

    <!-- 2. 四维时间进度网格：本周 / 本月 / 本季 / 本年 -->
    <div class="metrics-grid">
      <section
        v-for="(m, idx) in periodMetrics"
        :key="m.id"
        class="glass-card metric-card stagger-in"
        :style="{ animationDelay: `${40 + idx * 30}ms` }"
      >
        <div class="mc-head">
          <span class="mc-title">{{ m.title }}</span>
          <span class="mc-pct">{{ m.percent }}%</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill" :style="{ width: m.percent + '%' }"></div>
        </div>
        <div class="bar-foot">
          <span>{{ m.leftText }}</span>
          <span>{{ m.rightText }}</span>
        </div>
      </section>
    </div>

    <!-- 3. 紧凑阻尼可滑「二十四节气卷轴」（无模糊边 Bug、仅展日期与节气名） -->
    <section class="glass-card scroll-track-card stagger-in" style="animation-delay: 140ms">
      <div class="tk-head">
        <div>
          <span class="tk-kicker">二十四节气</span>
          <div class="tk-title-row">
            <strong class="tk-main">{{ termTrack.currentName }}</strong>
            <span class="tk-meta">距 {{ termTrack.nextName }} {{ termTrack.daysToNext }} 天</span>
          </div>
        </div>
        <span class="tk-count">{{ termTrack.passedCount }} / 24</span>
      </div>

      <div
        ref="termScrollerRef"
        class="h-scroller is-terms"
        :class="{ 'is-dragging': termDrag.active }"
        @mousedown="(e) => startInertiaDrag(e, termScrollerRef, termDrag)"
        @wheel="(e) => onHorizontalWheel(e, termScrollerRef, termDrag)"
      >
        <button
          v-for="item in termTrack.list"
          :key="item.dateKey"
          :data-current="item.isCurrent ? 'true' : undefined"
          type="button"
          class="ts-chip"
          :class="[`s-${item.seasonKey}`, { 'is-current': item.isCurrent, 'is-past': item.isPast }]"
          @click="onScrollItemClick(termDrag, item.dateKey)"
        >
          <span class="ts-name">{{ item.name }}</span>
          <span class="ts-date">{{ formatShortMd(item.dateKey) }}</span>
        </button>
      </div>
    </section>

    <!-- 4. 有趣直观的「年度假期票根卷轴」（带阻尼可左右滑动，与节气样式完全区分） -->
    <section class="glass-card scroll-track-card stagger-in" style="animation-delay: 185ms">
      <div class="tk-head">
        <div>
          <span class="tk-kicker">{{ todayInfo.year }} 假期</span>
          <div class="tk-title-row">
            <strong class="tk-main">{{ holidayTrack.headline }}</strong>
            <span class="tk-meta">{{ holidayTrack.subline }}</span>
          </div>
        </div>
        <div class="tk-counts-group">
          <span class="tk-count">休 {{ holidayTrack.passedRest }} / {{ holidayTrack.totalRest }} 天</span>
          <span v-if="holidayTrack.totalWork > 0" class="tk-count is-makeup">
            补 {{ holidayTrack.totalWork }} 天
          </span>
        </div>
      </div>

      <div
        ref="holidayScrollerRef"
        class="h-scroller is-tickets"
        :class="{ 'is-dragging': holidayDrag.active }"
        @mousedown="(e) => startInertiaDrag(e, holidayScrollerRef, holidayDrag)"
        @wheel="(e) => onHorizontalWheel(e, holidayScrollerRef, holidayDrag)"
      >
        <button
          v-for="stop in holidayTrack.stops"
          :key="stop.name + stop.startKey"
          :data-focus="stop.state === 'next' || stop.state === 'now' ? 'true' : undefined"
          type="button"
          class="ticket-card"
          :class="[`tk-${stop.tone}`, `is-${stop.state}`]"
          @click="onScrollItemClick(holidayDrag, stop.startKey)"
        >
          <div class="tk-card-top">
            <span class="tk-card-name">{{ stop.name }}</span>
            <span class="tk-days-badge">休{{ stop.restCount }}天</span>
          </div>
          <div class="tk-perf-line" aria-hidden="true"></div>
          <div class="tk-card-foot">
            <span class="tk-card-date">{{ stop.rangeText }}</span>
            <span v-if="stop.countdownLabel" class="tk-card-cd">{{ stop.countdownLabel }}</span>
          </div>
        </button>
      </div>
    </section>

    <!-- 5. 极简重构：日期推算（去冗余文字，通透 3 列细分隔数据条） -->
    <section class="glass-card calc-card">
      <div class="calc-head">
        <h2 class="sec-card-title">日期推算</h2>
        <GlassSegmented
          v-model="calcMode"
          :options="[
            { label: '算间隔', value: 'diff' },
            { label: '推日期', value: 'offset' },
          ]"
        />
      </div>

      <div v-if="calcMode === 'diff'" class="calc-body">
        <GlassRangePicker v-model:start-key="diffStartKey" v-model:end-key="diffEndKey" />

        <div class="calc-trio-bar">
          <div class="calc-trio-col">
            <strong class="ct-num is-accent">{{ diffResult.totalDiff }}</strong>
            <span class="ct-lbl">相隔天</span>
          </div>
          <span class="ct-div" aria-hidden="true"></span>
          <div class="calc-trio-col">
            <strong class="ct-num">{{ diffResult.workDays }}</strong>
            <span class="ct-lbl">工作日</span>
          </div>
          <span class="ct-div" aria-hidden="true"></span>
          <div class="calc-trio-col">
            <strong class="ct-num is-rest">{{ diffResult.restDays }}</strong>
            <span class="ct-lbl">休息日</span>
          </div>
        </div>
      </div>

      <div v-else class="calc-body">
        <div class="calc-offset-grid">
          <GlassDatePicker v-model="offsetBaseKey" />
          <div class="offset-ctrl-row">
            <GlassSegmented
              v-model="offsetDir"
              :options="[
                { label: '往后', value: 1 },
                { label: '往前', value: -1 },
              ]"
            />
            <input
              v-model.number="offsetDays"
              class="glass-num-input"
              type="number"
              min="0"
              max="36500"
              aria-label="天数"
            />
            <span class="offset-unit">天</span>
          </div>
        </div>

        <div class="quick-days-row">
          <button
            v-for="opt in quickDayOptions"
            :key="opt.days"
            type="button"
            class="quick-day-pill"
            :class="{ 'is-active': offsetDays === opt.days }"
            @click="offsetDays = opt.days"
          >
            {{ opt.label }}
          </button>
        </div>

        <button class="offset-result-banner" type="button" @click="jumpToCalendarDate(offsetResult.targetKey)">
          <div class="orb-left">
            <span class="orb-date">{{ offsetResult.dateText }}</span>
            <span class="orb-meta">{{ offsetResult.info.weekdayCn }} · {{ offsetResult.info.lunarFullText }}</span>
          </div>
          <ChevronRight :size="16" :stroke-width="2" class="orb-arrow" />
        </button>
      </div>
    </section>

    <!-- 新建倒数日统一底部抽屉 -->
    <GlassModal v-model="cdModalOpen" title="新建倒数日">
      <form class="cd-form" @submit.prevent="submitCreateCd">
        <div class="field-group">
          <label class="field-label" for="time-cd-title">名称</label>
          <input
            id="time-cd-title"
            v-model="cdForm.title"
            class="field-input"
            type="text"
            maxlength="30"
            placeholder="例如：生日、纪念日、出发"
            autocomplete="off"
          />
        </div>
        <div class="field-group">
          <span class="field-label">日期</span>
          <GlassDatePicker v-model="cdForm.dateKey" />
        </div>
        <div class="field-group">
          <span class="field-label">分类</span>
          <GlassSegmented v-model="cdForm.category" :options="cdCategoryOptions" wrap />
        </div>
        <div class="field-group">
          <span class="field-label">重复</span>
          <GlassSegmented v-model="cdForm.repeat" :options="cdRepeatOptions" block />
        </div>
      </form>
      <template #footer>
        <button class="soft-btn" type="button" @click="cdModalOpen = false">取消</button>
        <button class="primary-btn" type="button" @click="submitCreateCd">保存</button>
      </template>
    </GlassModal>
  </div>
</template>

<script setup>
/**
 * 页面 5：时光进度与实用推算页
 * 实时时钟、四维进度、紧凑无模糊边二十四节气阻尼卷轴、假期票根阻尼卷轴与底部日期推算器
 */
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { ChevronRight, Pin, Plus, Trash2 } from 'lucide-vue-next';
import GlassSegmented from '../components/ui/GlassSegmented.vue';
import GlassDatePicker from '../components/ui/GlassDatePicker.vue';
import GlassRangePicker from '../components/ui/GlassRangePicker.vue';
import GlassModal from '../components/ui/GlassModal.vue';
import {
  dateToKey,
  diffDays,
  formatShortMd,
  getCurrentSolarTermProgress,
  getDayInfo,
  getNextStatutoryHoliday,
  getRangeWorkSummary,
  getYearHolidays,
  getYearSolarTerms,
  parseDateKey,
} from '../lib/calendarEngine.js';
import { resolveCountdownStatus } from '../lib/storage.js';
import {
  createCountdownItem,
  jumpToCalendarDate,
  pinCountdownItem,
  removeCountdownItem,
  showToast,
  store,
  todayKey,
} from '../stores/appStore.js';

// ==================== 顶部倒数日区块状态 ====================
const cdModalOpen = ref(false);
const cdForm = reactive({
  title: '',
  dateKey: todayKey,
  category: '纪念',
  repeat: 'yearly',
});
const cdCategoryOptions = [
  { label: '纪念', value: '纪念' },
  { label: '生日', value: '生日' },
  { label: '工作', value: '工作' },
  { label: '生活', value: '生活' },
];
const cdRepeatOptions = [
  { label: '每年重复', value: 'yearly' },
  { label: '仅此一次', value: 'none' },
];
const quickDayOptions = [
  { label: '7天', days: 7 },
  { label: '30天', days: 30 },
  { label: '100天', days: 100 },
  { label: '1年', days: 365 },
];

const cdItems = computed(() =>
  store.countdowns
    .map((item) => ({ item, status: resolveCountdownStatus(item, todayKey) }))
    .sort((a, b) => {
      if (a.item.pinned !== b.item.pinned) return a.item.pinned ? -1 : 1;
      if (a.status.isPast !== b.status.isPast) return a.status.isPast ? 1 : -1;
      return a.status.days - b.status.days;
    })
);

function openCreateCd() {
  cdForm.title = '';
  cdForm.dateKey = store.selectedKey || todayKey;
  cdForm.category = '纪念';
  cdForm.repeat = 'yearly';
  cdModalOpen.value = true;
}

function submitCreateCd() {
  if (!cdForm.title.trim()) {
    showToast('请先输入名称', 'error');
    return;
  }
  createCountdownItem({
    title: cdForm.title,
    dateKey: cdForm.dateKey,
    category: cdForm.category,
    repeat: cdForm.repeat,
  });
  cdModalOpen.value = false;
}

const todayDate = parseDateKey(todayKey);
const todayInfo = getDayInfo(todayDate.getFullYear(), todayDate.getMonth() + 1, todayDate.getDate());
const todayFullLabel = `${todayInfo.year}年${todayInfo.month}月${todayInfo.day}日 · ${todayInfo.weekdayCn}`;

const now = ref(new Date());
let timer = null;

// ==================== 通用物理阻尼横向拖拽引擎（供节气与假期双卷轴复用） ====================
const termScrollerRef = ref(null);
const holidayScrollerRef = ref(null);

function createDragState() {
  return reactive({
    active: false,
    startX: 0,
    startScroll: 0,
    lastX: 0,
    velocity: 0,
    rafId: 0,
    suppressClick: false,
  });
}

const termDrag = createDragState();
const holidayDrag = createDragState();

function stopInertia(st) {
  if (st.rafId) {
    cancelAnimationFrame(st.rafId);
    st.rafId = 0;
  }
}

function startInertiaDrag(e, el, st) {
  if (e.button !== 0 || !el) return;
  stopInertia(st);
  st.active = true;
  st.suppressClick = false;
  st.startX = e.clientX;
  st.lastX = e.clientX;
  st.startScroll = el.scrollLeft;
  st.velocity = 0;

  const onMove = (ev) => {
    if (!st.active) return;
    const dx = ev.clientX - st.startX;
    if (Math.abs(dx) > 5) st.suppressClick = true;
    st.velocity = ev.clientX - st.lastX;
    st.lastX = ev.clientX;
    el.scrollLeft = st.startScroll - dx;
  };

  const onUp = () => {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    if (!st.active) return;
    st.active = false;
    if (Math.abs(st.velocity) < 1.2) return;
    let v = -st.velocity * 1.15;
    const step = () => {
      el.scrollLeft += v;
      v *= 0.92;
      if (Math.abs(v) > 0.45) {
        st.rafId = requestAnimationFrame(step);
      } else {
        st.rafId = 0;
      }
    };
    st.rafId = requestAnimationFrame(step);
  };

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
}

function onHorizontalWheel(e, el, st) {
  if (!el) return;
  const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (Math.abs(delta) < 2) return;
  e.preventDefault();
  stopInertia(st);
  el.scrollLeft += delta * 0.85;
}

function onScrollItemClick(st, dateKey) {
  if (st.suppressClick) {
    st.suppressClick = false;
    return;
  }
  jumpToCalendarDate(dateKey);
}

onMounted(() => {
  timer = setInterval(() => {
    now.value = new Date();
  }, 1000);

  nextTick(() => {
    const tEl = termScrollerRef.value;
    if (tEl) {
      const cur = tEl.querySelector('[data-current="true"]');
      if (cur) tEl.scrollLeft = Math.max(0, cur.offsetLeft - tEl.clientWidth / 2 + cur.clientWidth / 2);
    }
    const hEl = holidayScrollerRef.value;
    if (hEl) {
      const focus = hEl.querySelector('[data-focus="true"]');
      if (focus) hEl.scrollLeft = Math.max(0, focus.offsetLeft - hEl.clientWidth / 2 + focus.clientWidth / 2);
    }
  });
});

onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
  stopInertia(termDrag);
  stopInertia(holidayDrag);
});

const clockParts = computed(() => {
  const d = now.value;
  return {
    h: String(d.getHours()).padStart(2, '0'),
    m: String(d.getMinutes()).padStart(2, '0'),
    s: String(d.getSeconds()).padStart(2, '0'),
  };
});

const greetingText = computed(() => {
  const h = now.value.getHours();
  if (h < 6) return '夜深了';
  if (h < 11) return '上午好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
});

const dayProgress = computed(() => {
  const d = now.value;
  const secs = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
  const percent = ((secs / 86400) * 100).toFixed(1);
  const passedHours = (secs / 3600).toFixed(1);
  const remainHours = Math.max(0, 24 - secs / 3600).toFixed(1);
  return { percent, passedHours, remainHours };
});

const periodMetrics = computed(() => {
  const y = todayDate.getFullYear();
  const m = todayDate.getMonth();
  const d = todayDate.getDate();

  const wd = todayDate.getDay() || 7;
  const weekPct = ((wd / 7) * 100).toFixed(1);

  const monthTotal = new Date(y, m + 1, 0).getDate();
  const monthPct = ((d / monthTotal) * 100).toFixed(1);

  const qIndex = Math.floor(m / 3);
  const qStart = new Date(y, qIndex * 3, 1);
  const qEnd = new Date(y, qIndex * 3 + 3, 1);
  const qTotal = Math.round((qEnd - qStart) / 86400000);
  const qPassed = Math.round((todayDate - qStart) / 86400000) + 1;
  const qPct = ((qPassed / qTotal) * 100).toFixed(1);

  const yStart = new Date(y, 0, 1);
  const yEnd = new Date(y + 1, 0, 1);
  const yTotal = Math.round((yEnd - yStart) / 86400000);
  const yPassed = Math.round((todayDate - yStart) / 86400000) + 1;
  const yPct = ((yPassed / yTotal) * 100).toFixed(1);

  return [
    { id: 'week', title: '本周进度', percent: weekPct, leftText: `第 ${wd} 天`, rightText: `剩余 ${7 - wd} 天` },
    { id: 'month', title: `${m + 1} 月进度`, percent: monthPct, leftText: `已过 ${d} 天`, rightText: `剩余 ${monthTotal - d} 天` },
    { id: 'quarter', title: `第 ${qIndex + 1} 季度`, percent: qPct, leftText: `已过 ${qPassed} 天`, rightText: `剩余 ${qTotal - qPassed} 天` },
    { id: 'year', title: `${y} 年度进度`, percent: yPct, leftText: `已过 ${yPassed} 天`, rightText: `剩余 ${yTotal - yPassed} 天` },
  ];
});

function getSeasonKey(cn) {
  if (cn === '春') return 'spring';
  if (cn === '夏') return 'summer';
  if (cn === '秋') return 'autumn';
  return 'winter';
}

const termTrack = computed(() => {
  const y = todayDate.getFullYear();
  const terms = getYearSolarTerms(y);
  const progress = getCurrentSolarTermProgress(todayKey);
  const curKey = progress.current.dateKey;
  const passedCount = terms.filter((t) => t.dateKey <= todayKey).length;

  const list = terms.map((t) => ({
    ...t,
    seasonKey: getSeasonKey(t.season),
    isCurrent: t.dateKey === curKey,
    isPast: t.dateKey !== curKey && t.dateKey < todayKey,
  }));

  return {
    passedCount,
    currentName: progress.current.name,
    nextName: progress.next.name,
    daysToNext: progress.daysToNext,
    list,
  };
});

const HOLIDAY_TONES = {
  元旦: 'sky',
  春节: 'rose',
  清明节: 'sage',
  劳动节: 'amber',
  端午节: 'teal',
  中秋节: 'iris',
  国庆节: 'coral',
};

const holidayTrack = computed(() => {
  const y = todayDate.getFullYear();
  const list = getYearHolidays(y);
  const allRestDays = list.flatMap((h) => h.restDays);
  const passedRest = allRestDays.filter((k) => k <= todayKey).length;
  const totalWork = list.reduce((acc, h) => acc + h.workDays.length, 0);
  const next = getNextStatutoryHoliday(todayKey);

  const stops = list.map((h) => {
    let state = 'upcoming';
    let countdownLabel = '';
    if (todayKey > h.endKey) {
      state = 'done';
    } else if (todayKey >= h.startKey && todayKey <= h.endKey) {
      state = 'now';
      countdownLabel = '进行中';
    } else {
      const days = diffDays(h.startKey, todayKey);
      countdownLabel = `${days}天后`;
      if (next && next.name === h.name && next.startKey === h.startKey) state = 'next';
    }
    const rangeText =
      h.startKey === h.endKey
        ? formatShortMd(h.startKey)
        : `${formatShortMd(h.startKey)}-${formatShortMd(h.endKey)}`;
    return {
      ...h,
      tone: HOLIDAY_TONES[h.name] || 'sky',
      rangeText,
      countdownLabel,
      state,
    };
  });

  return {
    totalRest: allRestDays.length,
    passedRest,
    totalWork,
    headline: next ? next.name : `${y} 年法定假期`,
    subline: next
      ? next.status === 'ongoing'
        ? `假期中 · 休${next.restCount}天`
        : `还有 ${next.daysLeft} 天 · 休${next.restCount}天`
      : `共休 ${allRestDays.length} 天${totalWork ? ` · 调休 ${totalWork} 天` : ''}`,
    stops,
  };
});

const calcMode = ref('diff');
const defaultEnd = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + 30);
const diffStartKey = ref(todayKey);
const diffEndKey = ref(dateToKey(defaultEnd));

const diffResult = computed(() => {
  const sum = getRangeWorkSummary(diffStartKey.value, diffEndKey.value);
  const w = Math.floor(sum.totalDiff / 7);
  const r = sum.totalDiff % 7;
  const weeksText = w > 0 ? `${w}周${r ? `${r}天` : ''}` : `${r}天`;
  return { ...sum, weeksText };
});

const offsetBaseKey = ref(todayKey);
const offsetDir = ref(1);
const offsetDays = ref(100);

const offsetResult = computed(() => {
  const safeDays = Math.max(0, Math.min(36500, Number(offsetDays.value) || 0));
  const base = parseDateKey(offsetBaseKey.value);
  const target = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offsetDir.value * safeDays);
  const targetKey = dateToKey(target);
  const info = getDayInfo(target.getFullYear(), target.getMonth() + 1, target.getDate());
  return {
    targetKey,
    dateText: `${info.year}年${info.month}月${info.day}日`,
    info,
  };
});
</script>

<style scoped>
.time-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* ==================== 顶部整合倒数日区块（大气独立毛玻璃卡片，与原倒数日页同规格正常字号） ==================== */
.cd-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cd-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px;
}

.cd-section-title {
  font-size: 17px;
  font-weight: 700;
  color: var(--ink);
}

.cd-head-add {
  height: 34px;
  padding: 0 14px;
  font-size: 13px;
}

.cd-empty-row {
  padding: 20px 18px;
  text-align: center;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink-3);
  cursor: pointer;
}

.cd-cards-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cd-card {
  padding: 16px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.cd-card.is-pinned {
  border-color: color-mix(in srgb, var(--accent) 40%, transparent);
}

.cd-left {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
  text-align: left;
}

.cd-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cd-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cd-tag {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 11px;
  font-weight: 600;
  flex-shrink: 0;
}

.cd-meta {
  font-size: 12.5px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.cd-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.cd-counter {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  font-variant-numeric: tabular-nums;
}

.cd-num {
  font-size: 28px;
  font-weight: 800;
  color: var(--accent);
  line-height: 1;
}

.cd-unit {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}

.cd-ops {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.cd-icon-btn {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border-subtle);
  color: var(--ink-3);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s ease, color 0.15s ease;
}

.cd-icon-btn:hover {
  background: var(--glass-bg-strong);
  color: var(--ink);
}

.cd-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
}

.field-input {
  height: 42px;
  padding: 0 14px;
  border-radius: 14px;
  border: 1px solid var(--glass-border);
  background: var(--glass-bg-soft);
  font-size: 14px;
  outline: none;
}

.field-input:focus {
  border-color: var(--accent);
  background: var(--glass-bg-strong);
}

.today-hero {
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.th-top {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.th-left {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.th-badges {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.th-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-2);
}

.th-lunar-pill {
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border-subtle);
  font-size: 11.5px;
  color: var(--ink-3);
}

.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--term);
  box-shadow: 0 0 0 3px var(--term-soft);
}

.th-clock {
  display: inline-flex;
  align-items: center;
  font-size: 36px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
}

.clock-seg {
  display: inline-flex;
  align-items: center;
  line-height: 1;
}

.clock-colon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin: 0 3px;
  line-height: 1;
  transform: translateY(-0.08em);
  opacity: 0.65;
  animation: colon-pulse 1.2s ease-in-out infinite;
}

@keyframes colon-pulse {
  0%,
  100% {
    opacity: 0.75;
  }
  50% {
    opacity: 0.25;
  }
}

.th-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.th-pct {
  font-size: 26px;
  font-weight: 700;
  color: var(--accent);
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.th-sub {
  font-size: 12px;
  color: var(--ink-3);
}

.bar-track {
  position: relative;
  height: 7px;
  border-radius: 999px;
  background: var(--glass-border-subtle);
  overflow: hidden;
}

.bar-track.is-lg {
  height: 9px;
}

.bar-fill {
  position: relative;
  height: 100%;
  border-radius: 999px;
  background: var(--accent-grad);
  overflow: hidden;
  transition: width 0.55s cubic-bezier(0.22, 1, 0.36, 1);
}

.bar-fill.is-shimmer::after {
  content: '';
  position: absolute;
  inset: 0;
  width: 45%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.42), transparent);
  animation: bar-shimmer 2.8s ease-in-out infinite;
}

.bar-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.metric-card {
  padding: 15px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.metric-card:hover {
  transform: translateY(-2px);
}

.mc-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.mc-title {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
}

.mc-pct {
  font-size: 15px;
  font-weight: 700;
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}

/* ==================== 双阻尼横向卷轴（无两侧模糊 mask-image，边缘锐利清晰） ==================== */
.scroll-track-card,
.calc-card {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.tk-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.tk-kicker {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}

.tk-title-row {
  margin-top: 3px;
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
}

.tk-main {
  font-size: 19px;
  font-weight: 700;
  color: var(--ink);
}

.tk-meta {
  font-size: 12px;
  color: var(--ink-2);
}

.tk-counts-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.tk-count {
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border-subtle);
  font-size: 11.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--ink-2);
  white-space: nowrap;
}

.tk-count.is-makeup {
  background: var(--work-soft);
  border-color: transparent;
  color: var(--work);
}

/* 预留充足内边距并负外边距抵消，避免横向滚动容器裁切高亮卡片投影 */
.h-scroller {
  display: flex;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  -webkit-overflow-scrolling: touch;
  padding: 10px 10px 14px;
  margin: -10px -10px -14px;
  cursor: grab;
  user-select: none;
}

.h-scroller.is-dragging {
  cursor: grabbing;
}

.h-scroller.is-terms {
  gap: 6px;
}

.h-scroller.is-tickets {
  gap: 10px;
}

/* 紧凑节气胶囊（仅日期 + 节气名，低饱和四季微色） */
.ts-chip {
  --s-fg: #4c8675;
  --s-tint: rgba(76, 134, 117, 0.1);
  flex: 0 0 68px;
  padding: 9px 6px;
  border-radius: 13px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border-subtle);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  transition: transform 0.15s ease, border-color 0.15s ease, background 0.15s ease;
}

.ts-chip.s-spring { --s-fg: #4d8a72; --s-tint: rgba(77, 138, 114, 0.12); }
.ts-chip.s-summer { --s-fg: #b86968; --s-tint: rgba(184, 105, 104, 0.12); }
.ts-chip.s-autumn { --s-fg: #ae804a; --s-tint: rgba(174, 128, 74, 0.12); }
.ts-chip.s-winter { --s-fg: #5474a6; --s-tint: rgba(84, 116, 166, 0.12); }

html[data-theme='dark'] .ts-chip.s-spring { --s-fg: #82bfa7; }
html[data-theme='dark'] .ts-chip.s-summer { --s-fg: #df9998; }
html[data-theme='dark'] .ts-chip.s-autumn { --s-fg: #d9b07d; }
html[data-theme='dark'] .ts-chip.s-winter { --s-fg: #8eabdc; }

.ts-chip:hover {
  background: var(--glass-bg-strong);
  transform: translateY(-2px);
}

.ts-chip.is-past {
  opacity: 0.5;
}

/* 当前期限内的节气：精致主题渐变实心高亮，柔和投影绝不被裁切 */
.ts-chip.is-current {
  background: var(--accent-grad);
  border-color: transparent;
  opacity: 1;
  box-shadow: 0 6px 14px -2px var(--accent-shadow);
}

.ts-name {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
}

.ts-chip.is-current .ts-name {
  color: #ffffff;
}

.ts-date {
  font-size: 10.5px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.ts-chip.is-current .ts-date {
  color: rgba(255, 255, 255, 0.86);
}

/* 有趣直观的「假期列车票根」卡片 */
.ticket-card {
  --h-fg: #4e6fa8;
  --h-bg: rgba(78, 111, 168, 0.12);
  flex: 0 0 138px;
  padding: 11px 12px;
  border-radius: 15px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border-subtle);
  display: flex;
  flex-direction: column;
  gap: 8px;
  text-align: left;
  transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease;
}

.tk-sky { --h-fg: #4e6fa8; --h-bg: rgba(78, 111, 168, 0.13); }
.tk-rose { --h-fg: #b85c6b; --h-bg: rgba(184, 92, 107, 0.13); }
.tk-sage { --h-fg: #4c8675; --h-bg: rgba(76, 134, 117, 0.13); }
.tk-amber { --h-fg: #b07846; --h-bg: rgba(176, 120, 70, 0.13); }
.tk-teal { --h-fg: #3f828a; --h-bg: rgba(63, 130, 138, 0.13); }
.tk-iris { --h-fg: #6c62a6; --h-bg: rgba(108, 98, 166, 0.13); }
.tk-coral { --h-fg: #b86258; --h-bg: rgba(184, 98, 88, 0.13); }

html[data-theme='dark'] .tk-sky { --h-fg: #8faee3; }
html[data-theme='dark'] .tk-rose { --h-fg: #df929f; }
html[data-theme='dark'] .tk-sage { --h-fg: #84bfa9; }
html[data-theme='dark'] .tk-amber { --h-fg: #dba978; }
html[data-theme='dark'] .tk-teal { --h-fg: #7dbcc4; }
html[data-theme='dark'] .tk-iris { --h-fg: #a89fe0; }
html[data-theme='dark'] .tk-coral { --h-fg: #df958b; }

.ticket-card:hover {
  background: var(--glass-bg-strong);
  transform: translateY(-2px);
}

.ticket-card.is-done {
  opacity: 0.54;
}

.ticket-card.is-next,
.ticket-card.is-now {
  background: var(--h-bg);
  border-color: var(--h-fg);
  opacity: 1;
}

.tk-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.tk-card-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
}

.tk-days-badge {
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--h-bg);
  color: var(--h-fg);
  font-size: 10.5px;
  font-weight: 700;
  white-space: nowrap;
}

.tk-perf-line {
  height: 0;
  border-top: 1px dashed var(--glass-border-subtle);
}

.tk-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.tk-card-date {
  color: var(--ink-3);
  white-space: nowrap;
}

.tk-card-cd {
  font-weight: 700;
  color: var(--h-fg);
  white-space: nowrap;
}

/* ==================== 底部日期推算器 ==================== */
.calc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.sec-card-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--ink);
}

.sec-card-sub {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: var(--ink-3);
}

.calc-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.calc-inputs-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}

.calc-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.calc-label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}

.calc-offset-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}

.offset-ctrl-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.offset-unit {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-3);
  flex-shrink: 0;
}

.glass-num-input {
  flex: 1;
  min-width: 64px;
  height: 38px;
  padding: 0 12px;
  border-radius: 12px;
  border: 1px solid var(--glass-border);
  background: var(--glass-bg-soft);
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  outline: none;
  transition: border-color 0.16s ease, background 0.16s ease;
}

.glass-num-input:focus {
  border-color: var(--accent);
  background: var(--glass-bg-strong);
}

.quick-days-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.quick-day-pill {
  height: 30px;
  border-radius: 10px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border-subtle);
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.quick-day-pill.is-active {
  background: var(--accent-soft);
  border-color: transparent;
  color: var(--accent);
}

/* 极简通透 3 列细分隔数据条（与 12 月概览同源高级风格） */
.calc-trio-bar {
  padding: 12px 6px;
  border-radius: 16px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border-subtle);
  display: grid;
  grid-template-columns: minmax(0, 1fr) 1px minmax(0, 1fr) 1px minmax(0, 1fr);
  align-items: center;
}

.calc-trio-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.ct-div {
  width: 1px;
  height: 28px;
  background: var(--glass-border-subtle);
}

.ct-num {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}

.ct-num.is-accent {
  color: var(--accent);
}

.ct-num.is-rest {
  color: var(--rest);
}

.ct-lbl {
  font-size: 11px;
  color: var(--ink-3);
}

.offset-result-banner {
  width: 100%;
  padding: 12px 14px;
  border-radius: 15px;
  background: var(--accent-soft);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  text-align: left;
  transition: transform 0.14s ease, filter 0.14s ease;
}

.offset-result-banner:active {
  transform: scale(0.98);
}

.orb-left {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.orb-date {
  font-size: 16.5px;
  font-weight: 700;
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}

.orb-meta {
  font-size: 12px;
  color: var(--ink-2);
}

.orb-arrow {
  color: var(--accent);
  flex-shrink: 0;
}

@media (min-width: 720px) {
  .metrics-grid {
    grid-template-columns: repeat(4, 1fr);
  }

  .calc-offset-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
