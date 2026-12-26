<template>
  <div>
    <header class="page-header">
      <div class="page-title-group">
        <h1 class="page-title">假期与节气</h1>
        <button class="fest-year-btn" type="button" aria-label="选择年份" @click="store.ymModalOpen = true">
          {{ store.viewYear }} 年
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
        v-model="store.festivalTab"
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
    <template v-if="store.festivalTab === 'holidays'">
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
          <span class="hc-emblem" aria-hidden="true">
            <FestivalGlyph :name="h.name" :size="19" />
          </span>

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

    <!-- 二十四节气：低饱和莫兰迪四季微色 + 紧凑双行（仅节气名与日期）+ 无右下角图标与对勾 -->
    <template v-else>
      <div v-if="visibleTerms.length === 0" class="glass-card empty-filter-card stagger-in">
        <p class="ef-text">{{ store.viewYear }} 年暂无未过节气</p>
        <button class="soft-btn" type="button" @click="toggleShowPast">查看全年 24 节气</button>
      </div>
      <div v-else class="terms-grid">
        <button
          v-for="t in visibleTerms"
          :key="t.dateKey"
          type="button"
          class="glass-card term-card"
          :class="[`season-${t.seasonKey}`, { 'is-current': t.isCurrent, 'is-past-card': t.isPast }]"
          @click="jumpToCalendarDate(t.dateKey)"
        >
          <div class="tc-top">
            <span class="tc-name">{{ t.name }}</span>
            <span class="tc-season-pill">{{ t.season }}</span>
          </div>
          <div class="tc-foot">
            <span class="tc-date">{{ formatShortMd(t.dateKey) }}</span>
            <span v-if="t.isCurrent" class="tc-live-dot" aria-label="当前节气" title="当前节气"></span>
            <span v-else-if="!t.isPast" class="tc-days">{{ t.daysText }}</span>
          </div>
        </button>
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
import { ChevronLeft, ChevronRight, Eye, EyeOff } from 'lucide-vue-next';
import GlassSegmented from '../components/ui/GlassSegmented.vue';
import FestivalGlyph from '../components/ui/FestivalGlyph.vue';
import {
  diffDays,
  formatShortMd,
  getCurrentSolarTermProgress,
  getYearHolidays,
  getYearSolarTerms,
} from '../lib/calendarEngine.js';
import { jumpToCalendarDate, store, todayKey, updatePrefs } from '../stores/appStore.js';

const todayYear = Number(todayKey.split('-')[0]);
const showPast = computed(() => Boolean(store.prefs.showPastFestivals));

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
</script>

<style scoped>
.fest-year-btn {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border-subtle);
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
}

@media (max-width: 919px) {
  .desktop-header-actions {
    display: none;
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
  width: 38px;
  height: 38px;
  border-radius: 13px;
  background: var(--h-bg);
  color: var(--h-fg);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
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

/* ==================== 二十四节气（与法定假日同源视觉语言 + 更鲜明的四季低饱和区分） ==================== */
.terms-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.term-card {
  --s-fg: #3b8269;
  --s-bg: rgba(59, 130, 105, 0.14);
  --s-glow: rgba(59, 130, 105, 0.14);
  --s-border: rgba(59, 130, 105, 0.24);
  position: relative;
  overflow: hidden;
  padding: 11px 12px;
  border-radius: 16px;
  border-color: var(--s-border);
  display: flex;
  flex-direction: column;
  gap: 6px;
  text-align: left;
}

.term-card::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(150px circle at 10% 0%, var(--s-glow), transparent 76%);
}

/* 更清晰的四季低饱和莫兰迪色区分：春竹绿 / 夏珊瑚 / 秋琥珀 / 冬雾蓝 */
.season-spring {
  --s-fg: #2f8564;
  --s-bg: rgba(47, 133, 100, 0.14);
  --s-glow: rgba(47, 133, 100, 0.18);
  --s-border: rgba(47, 133, 100, 0.24);
}
.season-summer {
  --s-fg: #c2555a;
  --s-bg: rgba(194, 85, 90, 0.14);
  --s-glow: rgba(194, 85, 90, 0.18);
  --s-border: rgba(194, 85, 90, 0.24);
}
.season-autumn {
  --s-fg: #b87a2e;
  --s-bg: rgba(184, 122, 46, 0.15);
  --s-glow: rgba(184, 122, 46, 0.18);
  --s-border: rgba(184, 122, 46, 0.24);
}
.season-winter {
  --s-fg: #426cb0;
  --s-bg: rgba(66, 108, 176, 0.14);
  --s-glow: rgba(66, 108, 176, 0.18);
  --s-border: rgba(66, 108, 176, 0.24);
}

html[data-theme='dark'] .season-spring { --s-fg: #6fc9a7; --s-bg: rgba(111, 201, 167, 0.15); --s-glow: rgba(111, 201, 167, 0.16); --s-border: rgba(111, 201, 167, 0.22); }
html[data-theme='dark'] .season-summer { --s-fg: #e88e93; --s-bg: rgba(232, 142, 147, 0.15); --s-glow: rgba(232, 142, 147, 0.16); --s-border: rgba(232, 142, 147, 0.22); }
html[data-theme='dark'] .season-autumn { --s-fg: #e2b16e; --s-bg: rgba(226, 177, 110, 0.15); --s-glow: rgba(226, 177, 110, 0.16); --s-border: rgba(226, 177, 110, 0.22); }
html[data-theme='dark'] .season-winter { --s-fg: #87afe8; --s-bg: rgba(135, 175, 232, 0.15); --s-glow: rgba(135, 175, 232, 0.16); --s-border: rgba(135, 175, 232, 0.22); }

.term-card:hover {
  background: var(--glass-bg-strong);
  transform: translateY(-2px);
}

.term-card.is-current {
  border-color: var(--s-fg);
  box-shadow: 0 6px 18px var(--s-bg);
}

.term-card.is-past-card {
  opacity: 0.54;
}

.term-card.is-past-card:hover {
  opacity: 0.9;
}

.tc-top,
.tc-foot {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.tc-name {
  font-size: 14.5px;
  font-weight: 700;
  color: var(--ink);
}

.term-card.is-current .tc-name {
  color: var(--s-fg);
}

.tc-season-pill {
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--s-bg);
  color: var(--s-fg);
  font-size: 10px;
  font-weight: 700;
  line-height: 1.4;
}

.tc-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--s-fg);
  box-shadow: 0 0 0 3px var(--s-bg);
  flex-shrink: 0;
}

.tc-days {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--s-fg);
  white-space: nowrap;
}

.tc-date {
  font-size: 11.5px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

@media (min-width: 920px) {
  .festival-cards-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
  }

  .terms-grid {
    grid-template-columns: repeat(6, 1fr);
    gap: 9px;
  }
}
</style>
