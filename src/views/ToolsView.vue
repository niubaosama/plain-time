<template>
  <div class="tools-page">
    <!-- 卡片 1：日期间隔计算（极简聚焦，去掉割裂的模式切换按钮） -->
    <section class="glass-card tool-card">
      <div class="tool-head">
        <h2 class="tool-title">日期间隔</h2>
      </div>

      <div class="tool-body">
        <GlassRangePicker v-model:start-key="diffStartKey" v-model:end-key="diffEndKey" />

        <div class="trio-bar">
          <div class="trio-col">
            <strong class="ct-num is-accent">{{ diffResult.totalDiff }}</strong>
            <span class="ct-lbl">相隔天</span>
          </div>
          <span class="ct-div" aria-hidden="true"></span>
          <div class="trio-col">
            <strong class="ct-num">{{ diffResult.workDays }}</strong>
            <span class="ct-lbl">工作日</span>
          </div>
          <span class="ct-div" aria-hidden="true"></span>
          <div class="trio-col">
            <strong class="ct-num is-rest">{{ diffResult.restDays }}</strong>
            <span class="ct-lbl">休息日</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 卡片 2：年龄与生日 -->
    <section class="glass-card tool-card">
      <div class="tool-head">
        <h2 class="tool-title">年龄与生日</h2>
        <span class="tool-badge">{{ ageResult.zodiac }} · {{ ageResult.constellation }}</span>
      </div>

      <div class="tool-body">
        <GlassDatePicker v-model="birthDateKey" />

        <div class="trio-bar">
          <div class="trio-col">
            <strong class="ct-num is-accent">{{ ageResult.exactAge }}</strong>
            <span class="ct-lbl">周岁</span>
          </div>
          <span class="ct-div" aria-hidden="true"></span>
          <div class="trio-col">
            <strong class="ct-num">{{ ageResult.nominalAge }}</strong>
            <span class="ct-lbl">虚岁</span>
          </div>
          <span class="ct-div" aria-hidden="true"></span>
          <div class="trio-col">
            <strong class="ct-num is-rest">{{ ageResult.nextBdayDays }}</strong>
            <span class="ct-lbl">距下次生日(天)</span>
          </div>
        </div>

        <div class="age-foot-line">
          <span>已来到这个世界 <strong>{{ ageResult.livedDays.toLocaleString() }}</strong> 天</span>
          <span>农历 {{ ageResult.lunarBirth }}</span>
        </div>
      </div>
    </section>

    <!-- 卡片 3：十二星座日期速查（直接平铺展示，当前日期所属星座自动主题高亮） -->
    <section class="glass-card tool-card">
      <div class="tool-head">
        <h2 class="tool-title">十二星座</h2>
        <span class="tool-badge">当前 · {{ currentZodiacName }}</span>
      </div>

      <div class="zodiac-grid">
        <div
          v-for="z in ZODIAC_LIST"
          :key="z.name"
          class="zodiac-item"
          :class="{ 'is-current': z.name === currentZodiacName }"
        >
          <span class="zd-symbol" aria-hidden="true">
            <ZodiacIcon :name="z.name" :size="20" />
          </span>
          <span class="zd-name">{{ z.name }}</span>
          <span class="zd-range">{{ z.range }}</span>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
/**
 * 页面 5：实用日历小工具集（单页卡片流：日期间隔 · 年龄与生日 · 十二星座速查）
 */
import { computed, ref } from 'vue';
import GlassDatePicker from '../components/ui/GlassDatePicker.vue';
import GlassRangePicker from '../components/ui/GlassRangePicker.vue';
import ZodiacIcon from '../components/ui/ZodiacIcon.vue';
import {
  dateToKey,
  diffDays,
  getDayInfo,
  getRangeWorkSummary,
  parseDateKey,
} from '../lib/calendarEngine.js';
import { todayKey } from '../stores/appStore.js';

const todayDate = parseDateKey(todayKey);
const todayInfo = getDayInfo(todayDate.getFullYear(), todayDate.getMonth() + 1, todayDate.getDate());
const currentZodiacName = todayInfo.xingZuo;

// 按月份自然顺序排列的十二星座表
const ZODIAC_LIST = [
  { symbol: '♑', name: '摩羯座', range: '12.22-1.19' },
  { symbol: '♒', name: '水瓶座', range: '1.20-2.18' },
  { symbol: '♓', name: '双鱼座', range: '2.19-3.20' },
  { symbol: '♈', name: '白羊座', range: '3.21-4.19' },
  { symbol: '♉', name: '金牛座', range: '4.20-5.20' },
  { symbol: '♊', name: '双子座', range: '5.21-6.21' },
  { symbol: '♋', name: '巨蟹座', range: '6.22-7.22' },
  { symbol: '♌', name: '狮子座', range: '7.23-8.22' },
  { symbol: '♍', name: '处女座', range: '8.23-9.22' },
  { symbol: '♎', name: '天秤座', range: '9.23-10.23' },
  { symbol: '♏', name: '天蝎座', range: '10.24-11.22' },
  { symbol: '♐', name: '射手座', range: '11.23-12.21' },
];

// ==================== 工具 1：日期间隔 ====================
const defaultEnd = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + 30);
const diffStartKey = ref(todayKey);
const diffEndKey = ref(dateToKey(defaultEnd));
const diffResult = computed(() => getRangeWorkSummary(diffStartKey.value, diffEndKey.value));

// ==================== 工具 2：年龄与生日 ====================
const birthDateKey = ref('2000-01-01');
const ageResult = computed(() => {
  const b = parseDateKey(birthDateKey.value);
  const info = getDayInfo(b.getFullYear(), b.getMonth() + 1, b.getDate());
  const ty = todayDate.getFullYear();
  const tm = todayDate.getMonth() + 1;
  const td = todayDate.getDate();
  const bm = b.getMonth() + 1;
  const bd = b.getDate();

  let exactAge = ty - b.getFullYear();
  if (tm < bm || (tm === bm && td < bd)) exactAge -= 1;
  exactAge = Math.max(0, exactAge);
  const nominalAge = Math.max(1, ty - b.getFullYear() + 1);
  const livedDays = Math.max(0, diffDays(todayKey, birthDateKey.value));

  let nextBday = new Date(ty, bm - 1, bd);
  if (dateToKey(nextBday) < todayKey) {
    nextBday = new Date(ty + 1, bm - 1, bd);
  }
  const nextBdayDays = Math.max(0, diffDays(dateToKey(nextBday), todayKey));

  return {
    exactAge,
    nominalAge,
    livedDays,
    nextBdayDays,
    zodiac: info.ganZhiYear.slice(-2, -1) + '年',
    constellation: info.xingZuo,
    lunarBirth: `${info.lunarMonthName}${info.lunarDayName}`,
  };
});
</script>

<style scoped>
.tools-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tool-card {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tool-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.tool-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: var(--ink);
}

.tool-badge {
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 11.5px;
  font-weight: 700;
}

.tool-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.trio-bar {
  padding: 12px 6px;
  border-radius: 16px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border-subtle);
  display: grid;
  grid-template-columns: minmax(0, 1fr) 1px minmax(0, 1fr) 1px minmax(0, 1fr);
  align-items: center;
}

.trio-col {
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

.age-foot-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--ink-2);
  padding: 2px 2px 0;
}

.age-foot-line strong {
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}

/* 十二星座 3x4 极简通透网格（桌面端 4x3），当前星座主题渐变高亮 */
.zodiac-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
}

.zodiac-item {
  padding: 10px 6px 9px;
  border-radius: 14px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border-subtle);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  text-align: center;
}

.zodiac-item.is-current {
  background: var(--accent-grad);
  border-color: transparent;
  box-shadow: 0 6px 16px -2px var(--accent-shadow);
}

.zd-symbol {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
}

.zodiac-item.is-current .zd-symbol {
  color: #ffffff;
}

.zd-name {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink);
}

.zodiac-item.is-current .zd-name {
  color: #ffffff;
}

.zd-range {
  font-size: 10px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.zodiac-item.is-current .zd-range {
  color: rgba(255, 255, 255, 0.86);
}

@media (min-width: 720px) {
  .zodiac-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }
}
</style>
