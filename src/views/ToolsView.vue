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
        <button
          v-for="z in ZODIAC_LIST"
          :key="z.name"
          type="button"
          class="zodiac-item"
          :class="{ 'is-current': z.name === currentZodiacName }"
          aria-haspopup="dialog"
          @click="openZodiac(z)"
        >
          <span class="zd-symbol" aria-hidden="true">
            <ZodiacIcon :name="z.name" :size="20" />
          </span>
          <span class="zd-name">{{ z.name }}</span>
          <span class="zd-range">{{ z.range }}</span>
        </button>
      </div>
    </section>

    <GlassModal v-model="zodiacOpen" :title="selectedZodiac?.name ?? ''">
      <div v-if="selectedZodiac" class="zodiac-details">
        <div class="zodiac-detail-head">
          <ZodiacIcon :name="selectedZodiac.name" :size="32" />
          <span>{{ selectedZodiac.range }} · {{ selectedZodiac.element }}</span>
        </div>
        <div class="zodiac-tags">
          <span v-for="tag in selectedZodiac.tags" :key="tag">{{ tag }}</span>
        </div>
        <p>{{ selectedZodiac.description }}</p>
        <small>星座文化，仅供娱乐</small>
      </div>
    </GlassModal>
  </div>
</template>

<script setup>
/**
 * 页面 5：实用日历小工具集（单页卡片流：日期间隔 · 年龄与生日 · 十二星座速查）
 */
import { computed, ref, watch } from 'vue';
import GlassDatePicker from '../components/ui/GlassDatePicker.vue';
import GlassModal from '../components/ui/GlassModal.vue';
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
import { loadToolInputs, saveToolInputs } from '../lib/storage.js';

const todayDate = parseDateKey(todayKey);
const todayInfo = getDayInfo(todayDate.getFullYear(), todayDate.getMonth() + 1, todayDate.getDate());
const currentZodiacName = todayInfo.xingZuo;

// 按月份自然顺序排列的十二星座表
const ZODIAC_LIST = [
  { name: '摩羯座', range: '12.22–1.19', element: '土象', tags: ['务实', '耐心', '有计划'], description: '习惯把大目标拆成小步骤，哪怕进展慢，也愿意一步步做完。' },
  { name: '水瓶座', range: '1.20–2.18', element: '风象', tags: ['独立', '好奇', '有创意'], description: '喜欢从不同角度看同一件事，也乐于尝试别人没考虑过的做法。' },
  { name: '双鱼座', range: '2.19–3.20', element: '水象', tags: ['细腻', '富想象力', '有同理心'], description: '容易察觉身边人的情绪，也常从音乐、故事和日常小事里获得灵感。' },
  { name: '白羊座', range: '3.21–4.19', element: '火象', tags: ['直接', '主动', '敢尝试'], description: '有了想法就愿意先试一步，遇到新挑战时很容易被点燃热情。' },
  { name: '金牛座', range: '4.20–5.20', element: '土象', tags: ['踏实', '稳定', '重视感受'], description: '喜欢按自己的节奏做事，常常格外在意食物、气味和触感这些生活细节。' },
  { name: '双子座', range: '5.21–6.21', element: '风象', tags: ['机敏', '善交流', '兴趣广'], description: '很容易被新鲜话题吸引，擅长在聊天中把原本不相干的点子连起来。' },
  { name: '巨蟹座', range: '6.22–7.22', element: '水象', tags: ['体贴', '敏感', '重感情'], description: '记得熟悉的人有哪些小习惯，也乐意为自己珍惜的人留出时间。' },
  { name: '狮子座', range: '7.23–8.22', element: '火象', tags: ['热情', '大方', '有表现力'], description: '愿意主动活跃气氛，也乐于肯定别人做得好的地方。' },
  { name: '处女座', range: '8.23–9.22', element: '土象', tags: ['细心', '有条理', '讲实际'], description: '容易发现流程里的小问题，喜欢把东西理顺，让之后每一步都更省力。' },
  { name: '天秤座', range: '9.23–10.23', element: '风象', tags: ['讲分寸', '善协调', '重审美'], description: '习惯先听听不同意见，再试着找一个彼此都能接受的做法。' },
  { name: '天蝎座', range: '10.24–11.22', element: '水象', tags: ['专注', '敏锐', '重信任'], description: '对真正感兴趣的事愿意深究，也会花时间观察和建立信任。' },
  { name: '射手座', range: '11.23–12.21', element: '火象', tags: ['坦率', '乐观', '爱探索'], description: '容易被新的地方和观点吸引，喜欢通过亲身经历打开眼界。' },
];
const selectedZodiac = ref(null);
const zodiacOpen = ref(false);

/** 点星座卡片时，用同一套弹层展示日期和文化描述。 */
function openZodiac(zodiac) {
  selectedZodiac.value = zodiac;
  zodiacOpen.value = true;
}

// ==================== 工具 1：日期间隔 ====================
const defaultEnd = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + 30);
const savedInputs = loadToolInputs();
const diffStartKey = ref(savedDate(savedInputs.diffStartKey, todayKey));
const diffEndKey = ref(savedDate(savedInputs.diffEndKey, dateToKey(defaultEnd)));
const diffResult = computed(() => getRangeWorkSummary(diffStartKey.value, diffEndKey.value));

// ==================== 工具 2：年龄与生日 ====================
const birthDateKey = ref(savedDate(savedInputs.birthDateKey, '2000-01-01'));

/** 只恢复合法日期，避免旧备份里的坏值影响计算器。 */
function savedDate(value, fallback) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback;
  return value >= '1900-01-01' && value <= '2100-12-31' && dateToKey(parseDateKey(value)) === value
    ? value
    : fallback;
}

// 日期选择器确认后立即保存，切页或结束进程后都能恢复。
watch([diffStartKey, diffEndKey, birthDateKey], ([start, end, birth]) => {
  saveToolInputs({ diffStartKey: start, diffEndKey: end, birthDateKey: birth });
}, { flush: 'sync' });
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
  font: inherit;
  cursor: pointer;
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

.zodiac-item:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.zodiac-details {
  display: grid;
  gap: 12px;
  line-height: 1.6;
}

.zodiac-detail-head,
.zodiac-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  color: var(--accent);
}

.zodiac-tags span {
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  background: var(--glass-bg-soft);
  font-size: 12px;
}

.zodiac-details p {
  margin: 0;
}

.zodiac-details small {
  color: var(--ink-3);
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
