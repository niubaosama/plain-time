<template>
  <div>
    <header class="page-header">
      <div class="page-title-group">
        <button class="cal-ym-btn" type="button" aria-label="选择年份" @click="openYmModal('year')">
          <span class="cal-ym-text">{{ store.viewYear }}年</span>
        </button>
      </div>
      <div class="header-actions desktop-header-actions">
        <button class="icon-circle-btn" type="button" aria-label="上一年" @click="store.viewYear = Math.max(1950, store.viewYear - 1)">
          <ChevronLeft :size="18" :stroke-width="2" />
        </button>
        <button
          class="soft-btn"
          :class="{ 'is-away': store.viewYear !== todayYear }"
          type="button"
          @click="store.viewYear = todayYear"
        >
          今年
        </button>
        <button class="icon-circle-btn" type="button" aria-label="下一年" @click="store.viewYear = Math.min(2099, store.viewYear + 1)">
          <ChevronRight :size="18" :stroke-width="2" />
        </button>
      </div>
    </header>

    <!-- 顶部切换与持久化过滤栏 -->
    <div class="fest-bar">
      <GlassSegmented
        v-model="festivalTab"
        :options="[
          { label: '法定节假日', value: 'holidays' },
          { label: '二十四节气', value: 'terms' },
        ]"
      />

      <button
        v-if="store.viewYear === todayYear"
        type="button"
        class="filter-pill"
        :class="{ 'is-active': !showPast }"
        @click="toggleShowPast"
      >
        <Eye v-if="showPast" :size="13" :stroke-width="2" />
        <EyeOff v-else :size="13" :stroke-width="2" />
        <span>{{ showPast ? '全年' : '仅未过' }}</span>
      </button>
    </div>

    <!-- 法定节假日：低饱和莫兰迪多色 + 严格等高 + 补班同行标示 + 无多余角落图标与对勾 -->
    <template v-if="festivalTab === 'holidays'">
      <div v-if="allHolidays.length === 0" class="glass-card empty-state">
        暂未收录 {{ store.viewYear }} 年放假安排
      </div>
      <div v-else-if="visibleHolidays.length === 0" class="glass-card empty-filter-card stagger-in">
        <p class="ef-text">{{ store.viewYear }} 年暂无未过假期</p>
        <button class="soft-btn" type="button" @click="toggleShowPast">查看全年安排</button>
      </div>
      <div v-else class="festival-cards-grid">
        <button
          v-for="h in visibleHolidays"
          :key="h.name + h.startKey"
          type="button"
          class="glass-card holiday-card"
          :class="[`h-tone-${h.tone}`, { 'is-past-card': h.isPast, 'is-ongoing-card': h.isOngoing }]"
          @click="jumpToCalendarDate(h.startKey)"
        >
          <div class="hc-main">
            <div class="hc-title-row">
              <span class="hc-name">{{ h.name }}</span>
              <span class="hc-days-pill">休 {{ h.restCount }} 天</span>
            </div>
            <div class="hc-sub-row">
              <span class="hc-range">{{ h.rangeText }}</span>
              <span v-if="h.makeupText" class="hc-makeup-inline" :title="`调休补班：${h.makeupText}`">
                补 {{ h.makeupText }}
              </span>
            </div>
          </div>

          <span v-if="!h.isPast" class="hc-status" :class="{ 'is-ongoing': h.isOngoing }">
            {{ h.statusText }}
          </span>
        </button>
      </div>
    </template>

    <!-- 二十四节气：四季 4 张通透大毛玻璃卡（春/夏/秋/冬），彻底消除 24 块碎卡片杂乱感 -->
    <template v-else>
      <div v-if="seasonGroups.length === 0" class="glass-card empty-filter-card">
        <p class="ef-text">{{ store.viewYear }} 年暂无未过节气</p>
        <button class="soft-btn" type="button" @click="toggleShowPast">查看全年 24 节气</button>
      </div>
      <div v-else class="season-groups-grid">
        <section
          v-for="group in seasonGroups"
          :key="group.key"
          class="glass-card season-group-card"
          :class="`season-${group.key}`"
        >
          <header class="sg-head">
            <div class="sg-title-wrap">
              <span class="sg-dot" aria-hidden="true"></span>
              <span class="sg-name">{{ group.label }}</span>
            </div>
            <span class="sg-range">{{ group.range }}</span>
          </header>

          <div class="sg-terms-grid">
            <button
              v-for="t in group.terms"
              :key="t.dateKey"
              type="button"
              class="sg-term-item"
              :class="{ 'is-current': t.isCurrent, 'is-past-term': t.isPast }"
              @click="jumpToCalendarDate(t.dateKey)"
            >
              <span class="sgt-name">{{ t.name }}</span>
              <span class="sgt-date">{{ formatShortMd(t.dateKey) }}</span>
            </button>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup>
/**
 * 页面 3：假期与节气专题页
 * 低饱和莫兰迪多色体系；法定假日等高同行补班；二十四节气极简紧凑（仅展示节气名与日期）
 */
import { computed } from 'vue';
import { ChevronDown, ChevronLeft, ChevronRight, Eye, EyeOff } from 'lucide-vue-next';
import GlassSegmented from '../components/ui/GlassSegmented.vue';
import {
  diffDays,
  formatShortMd,
  getCurrentSolarTermProgress,
  getYearHolidays,
  getYearSolarTerms,
} from '../lib/calendarEngine.js';
import { jumpToCalendarDate, openYmModal, store, todayKey, updatePrefs } from '../stores/appStore.js';

const todayYear = Number(todayKey.split('-')[0]);
const showPast = computed(() => Boolean(store.prefs.showPastFestivals));
// 记住上次看的标签页，与“全年”过滤偏好一起保存。
const festivalTab = computed({
  get: () => store.prefs.festivalTab === 'terms' ? 'terms' : 'holidays',
  set: (value) => updatePrefs({ festivalTab: value }),
});

function toggleShowPast() {
  updatePrefs({ showPastFestivals: !showPast.value });
}

const HOLIDAY_TONES = {
  元旦: 'sky',
  春节: 'rose',
  清明节: 'sage',
  劳动节: 'amber',
  端午节: 'teal',
  中秋节: 'iris',
  国庆节: 'coral',
};

const SEASON_META = [
  { key: 'spring', cn: '春', label: '春季', range: '2~4月' },
  { key: 'summer', cn: '夏', label: '夏季', range: '5~7月' },
  { key: 'autumn', cn: '秋', label: '秋季', range: '8~10月' },
  { key: 'winter', cn: '冬', label: '冬季', range: '11~1月' },
];

// 传统二十四节气标准顺序（确保冬季为立冬→小雪→大雪→冬至→小寒→大寒，不让 1 月跑到 12 月前面）
const SOLAR_TERM_ORDER = [
  '立春', '雨水', '惊蛰', '春分', '清明', '谷雨',
  '立夏', '小满', '芒种', '夏至', '小暑', '大暑',
  '立秋', '处暑', '白露', '秋分', '寒露', '霜降',
  '立冬', '小雪', '大雪', '冬至', '小寒', '大寒',
];

function getSeasonKey(cn) {
  if (cn === '春') return 'spring';
  if (cn === '夏') return 'summer';
  if (cn === '秋') return 'autumn';
  return 'winter';
}

const allHolidays = computed(() =>
  getYearHolidays(store.viewYear).map((h) => {
    const rangeText =
      h.startKey === h.endKey
        ? formatShortMd(h.startKey)
        : `${formatShortMd(h.startKey)} — ${formatShortMd(h.endKey)}`;
    const makeupText = h.workDays.length > 0 ? h.workDays.map(formatShortMd).join(' / ') : '';
    const tone = HOLIDAY_TONES[h.name] || 'sky';

    let statusText = '';
    let isPast = false;
    let isOngoing = false;
    if (todayKey >= h.startKey && todayKey <= h.endKey) {
      statusText = '假期中';
      isOngoing = true;
    } else if (todayKey < h.startKey) {
      statusText = `${diffDays(h.startKey, todayKey)} 天后`;
    } else {
      isPast = true;
    }

    return { ...h, tone, rangeText, makeupText, statusText, isPast, isOngoing };
  })
);

const visibleHolidays = computed(() => {
  if (store.viewYear !== todayYear || showPast.value) return allHolidays.value;
  return allHolidays.value.filter((h) => !h.isPast);
});

const currentTermKey = computed(() => getCurrentSolarTermProgress(todayKey).current.dateKey);

const allTerms = computed(() =>
  getYearSolarTerms(store.viewYear).map((t) => {
    const isCurrent = t.dateKey === currentTermKey.value;
    const isPast = !isCurrent && t.dateKey < todayKey;
    const delta = diffDays(t.dateKey, todayKey);
    const daysText = delta === 0 ? '今日' : `${delta}天后`;
    return {
      ...t,
      seasonKey: getSeasonKey(t.season),
      isCurrent,
      isPast,
      daysText,
    };
  })
);

const visibleTerms = computed(() => {
  if (store.viewYear !== todayYear || showPast.value) return allTerms.value;
  return allTerms.value.filter((t) => !t.isPast);
});

// 将二十四节气按四季归为 4 张通透大玻璃卡，并按标准节气序排列（立冬→大寒）
const seasonGroups = computed(() => {
  const list = visibleTerms.value;
  return SEASON_META.map((meta) => ({
    ...meta,
    terms: list
      .filter((t) => t.seasonKey === meta.key)
      .sort((a, b) => SOLAR_TERM_ORDER.indexOf(a.name) - SOLAR_TERM_ORDER.indexOf(b.name)),
  })).filter((g) => g.terms.length > 0);
});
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

.fest-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}

.filter-pill {
  height: 34px;
  padding: 0 13px;
  border-radius: 999px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.filter-pill.is-active {
  background: var(--accent-soft);
  border-color: transparent;
  color: var(--accent);
}

.empty-filter-card {
  padding: 36px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
}

.ef-text {
  margin: 0;
  font-size: 14px;
  color: var(--ink-2);
}

/* ==================== 法定节假日（低饱和莫兰迪和谐多色 + 严格等高） ==================== */
.festival-cards-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}

.holiday-card {
  --h-fg: #5267a8;
  --h-bg: rgba(82, 103, 168, 0.11);
  --h-glow: rgba(82, 103, 168, 0.08);
  position: relative;
  overflow: hidden;
  height: 76px;
  padding: 0 18px;
  display: flex;
  align-items: center;
  gap: 13px;
  text-align: left;
}

/* 低饱和莫兰迪 7 色体系（与毛玻璃底色柔美融合，绝不刺眼） */
.h-tone-sky { --h-fg: #4e6fa8; --h-bg: rgba(78, 111, 168, 0.12); --h-glow: rgba(78, 111, 168, 0.09); }
.h-tone-rose { --h-fg: #b85c6b; --h-bg: rgba(184, 92, 107, 0.12); --h-glow: rgba(184, 92, 107, 0.09); }
.h-tone-sage { --h-fg: #4c8675; --h-bg: rgba(76, 134, 117, 0.12); --h-glow: rgba(76, 134, 117, 0.09); }
.h-tone-amber { --h-fg: #b07846; --h-bg: rgba(176, 120, 70, 0.12); --h-glow: rgba(176, 120, 70, 0.09); }
.h-tone-teal { --h-fg: #3f828a; --h-bg: rgba(63, 130, 138, 0.12); --h-glow: rgba(63, 130, 138, 0.09); }
.h-tone-iris { --h-fg: #6c62a6; --h-bg: rgba(108, 98, 166, 0.12); --h-glow: rgba(108, 98, 166, 0.09); }
.h-tone-coral { --h-fg: #b86258; --h-bg: rgba(184, 98, 88, 0.12); --h-glow: rgba(184, 98, 88, 0.09); }

html[data-theme='dark'] .h-tone-sky { --h-fg: #8faee3; }
html[data-theme='dark'] .h-tone-rose { --h-fg: #df929f; }
html[data-theme='dark'] .h-tone-sage { --h-fg: #84bfa9; }
html[data-theme='dark'] .h-tone-amber { --h-fg: #dba978; }
html[data-theme='dark'] .h-tone-teal { --h-fg: #7dbcc4; }
html[data-theme='dark'] .h-tone-iris { --h-fg: #a89fe0; }
html[data-theme='dark'] .h-tone-coral { --h-fg: #df958b; }

.holiday-card::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(240px circle at 6% 10%, var(--h-glow), transparent 72%);
}

.holiday-card:hover {
  background: var(--glass-bg-strong);
  transform: translateY(-2px);
}

.holiday-card.is-ongoing-card {
  border-color: var(--h-fg);
}

.holiday-card.is-past-card {
  opacity: 0.56;
}

.holiday-card.is-past-card:hover {
  opacity: 0.88;
}

.hc-emblem {
  position: relative;
  z-index: 1;
  width: 40px;
  height: 40px;
  border-radius: 13px;
  background: linear-gradient(145deg, var(--h-bg) 0%, color-mix(in srgb, var(--h-bg) 60%, transparent) 100%);
  border: 1px solid color-mix(in srgb, var(--h-fg) 22%, transparent);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.52);
  color: var(--h-fg);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.hc-seal-char {
  font-family: 'LXGW WenKai Screen', 'Noto Serif SC', 'Kaiti SC', 'Songti SC', serif;
  font-size: 19px;
  font-weight: 700;
  line-height: 1;
}

.hc-main {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.hc-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.hc-name {
  font-size: 15.5px;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
}

.hc-days-pill {
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  background: var(--h-bg);
  color: var(--h-fg);
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.hc-sub-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.hc-range {
  font-size: 12.5px;
  color: var(--ink-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.hc-makeup-inline {
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border-subtle);
  font-size: 10.5px;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hc-status {
  position: relative;
  z-index: 1;
  font-size: 13px;
  font-weight: 700;
  color: var(--h-fg);
  white-space: nowrap;
}

/* ==================== 二十四节气：四季 4 张通透大毛玻璃卡（清爽秩序感） ==================== */
.season-groups-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}

.season-group-card {
  --s-fg: #2f8564;
  --s-bg: rgba(47, 133, 100, 0.13);
  padding: 14px 14px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.season-spring { --s-fg: #2f8564; --s-bg: rgba(47, 133, 100, 0.13); }
.season-summer { --s-fg: #c2555a; --s-bg: rgba(194, 85, 90, 0.13); }
.season-autumn { --s-fg: #b87a2e; --s-bg: rgba(184, 122, 46, 0.14); }
.season-winter { --s-fg: #426cb0; --s-bg: rgba(66, 108, 176, 0.13); }

html[data-theme='dark'] .season-spring { --s-fg: #6fc9a7; --s-bg: rgba(111, 201, 167, 0.16); }
html[data-theme='dark'] .season-summer { --s-fg: #e88e93; --s-bg: rgba(232, 142, 147, 0.16); }
html[data-theme='dark'] .season-autumn { --s-fg: #e2b16e; --s-bg: rgba(226, 177, 110, 0.16); }
html[data-theme='dark'] .season-winter { --s-fg: #87afe8; --s-bg: rgba(135, 175, 232, 0.16); }

.sg-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 2px 8px;
  border-bottom: 1px solid var(--glass-border-subtle);
}

.sg-title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.sg-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--s-fg);
  box-shadow: 0 0 0 3px var(--s-bg);
}

.sg-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
}

.sg-range {
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.sg-terms-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.sg-term-item {
  padding: 9px 6px;
  border-radius: 13px;
  background: transparent;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  transition: background-color 0.15s ease, transform 0.12s ease;
}

.sg-term-item:hover:not(.is-current) {
  background: var(--s-bg);
}

.sg-term-item:active {
  transform: scale(0.95);
}

.sg-term-item.is-past-term {
  opacity: 0.48;
}

.sg-term-item.is-current {
  background: var(--accent-grad);
  box-shadow: 0 6px 16px -2px var(--accent-shadow), inset 0 1px 0 rgba(255, 255, 255, 0.35);
  opacity: 1;
}

.sgt-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
}

.sg-term-item.is-current .sgt-name {
  color: #ffffff;
}

.sgt-date {
  font-size: 11px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.sg-term-item.is-current .sgt-date {
  color: rgba(255, 255, 255, 0.88);
}

@media (min-width: 920px) {
  .festival-cards-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
  }

  .season-groups-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 14px;
  }
}
</style>
