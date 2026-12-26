<template>
  <div class="cd-page">
    <div v-if="items.length === 0" class="glass-card cd-empty-card">
      <div class="cd-empty-icon" aria-hidden="true">
        <Hourglass :size="24" :stroke-width="1.8" />
      </div>
      <div class="cd-empty-title">暂无倒数日</div>
      <button class="primary-btn cd-empty-btn" type="button" @click="openCreate">
        <Plus :size="15" :stroke-width="2.2" />
        <span>添加倒数日</span>
      </button>
    </div>

    <div v-else class="countdown-list">
      <article
        v-for="{ item, status } in items"
        :key="item.id"
        class="glass-card cd-card"
        :class="{ 'is-pinned': item.pinned }"
      >
        <div class="cd-left" @click="jumpToCalendarDate(status.targetKey)">
          <div class="cd-title-row">
            <span class="cd-title">{{ item.title }}</span>
            <span class="cd-tag">{{ item.category || '重要' }}</span>
          </div>
          <span class="cd-meta">
            {{ status.targetKey }} · {{ item.repeat === 'yearly' ? '每年重复' : '单次' }}
          </span>
        </div>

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
              @click.stop="pinCountdownItem(item.id)"
            >
              <Pin :size="15" :stroke-width="1.9" />
            </button>
            <button
              class="cd-icon-btn"
              type="button"
              title="删除"
              aria-label="删除"
              @click.stop="removeCountdownItem(item.id)"
            >
              <Trash2 :size="15" :stroke-width="1.9" />
            </button>
          </div>
        </div>
      </article>
    </div>

    <!-- 有倒数日时，右下角浮现与「今」同款的极简纯圆 + 悬浮钮，顶部零多余占行 -->
    <Teleport to="body">
      <button
        v-if="items.length > 0 && !createOpen && !store.settingsOpen"
        class="cd-add-fab"
        type="button"
        aria-label="新建倒数日"
        title="新建倒数日"
        @click="openCreate"
      >
        <Plus :size="22" :stroke-width="2.3" />
      </button>
    </Teleport>

    <!-- 全统一毛玻璃表单弹窗 -->
    <GlassModal v-model="createOpen" title="新建倒数日 / 纪念日">
      <form class="cd-form" @submit.prevent="submitCreate">
        <div class="field-group">
          <label class="field-label" for="cd-title-input">名称</label>
          <input
            id="cd-title-input"
            v-model="form.title"
            class="field-input"
            type="text"
            maxlength="30"
            placeholder="例如：妈妈生日、发薪日、旅行出发"
            autocomplete="off"
          />
        </div>

        <div class="field-group">
          <span class="field-label">目标日期</span>
          <GlassDatePicker v-model="form.dateKey" />
        </div>

        <div class="field-group">
          <span class="field-label">分类标签</span>
          <GlassSegmented v-model="form.category" :options="categoryOptions" wrap />
        </div>

        <div class="field-group">
          <span class="field-label">重复方式</span>
          <GlassSegmented v-model="form.repeat" :options="repeatOptions" block />
        </div>
      </form>

      <template #footer>
        <button class="soft-btn" type="button" @click="createOpen = false">取消</button>
        <button class="primary-btn" type="button" @click="submitCreate">保存</button>
      </template>
    </GlassModal>
  </div>
</template>

<script setup>
/**
 * 页面 4：倒数日 / 纪念日页（Lucide 图标统一 + 全自研毛玻璃组件）
 */
import { computed, reactive, ref } from 'vue';
import { Hourglass, Pin, Plus, Trash2 } from 'lucide-vue-next';
import GlassModal from '../components/ui/GlassModal.vue';
import GlassDatePicker from '../components/ui/GlassDatePicker.vue';
import GlassSegmented from '../components/ui/GlassSegmented.vue';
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

const createOpen = ref(false);
const form = reactive({
  title: '',
  dateKey: store.selectedKey,
  category: '重要',
  repeat: 'yearly',
});

const categoryOptions = [
  { label: '重要', value: '重要' },
  { label: '生日', value: '生日' },
  { label: '纪念日', value: '纪念日' },
  { label: '节日', value: '节日' },
  { label: '生活', value: '生活' },
];

const repeatOptions = [
  { label: '每年重复', value: 'yearly' },
  { label: '单次倒计时', value: 'none' },
];

const items = computed(() =>
  store.countdowns
    .map((item) => ({
      item,
      status: resolveCountdownStatus(item, todayKey),
    }))
    .sort((a, b) => {
      if (a.item.pinned !== b.item.pinned) return a.item.pinned ? -1 : 1;
      return Math.abs(a.status.days) - Math.abs(b.status.days);
    })
);

function openCreate() {
  form.title = '';
  form.dateKey = store.selectedKey;
  form.category = '重要';
  form.repeat = 'yearly';
  createOpen.value = true;
}

function submitCreate() {
  if (!form.title.trim()) {
    showToast('请先输入倒数日名称', 'error');
    return;
  }
  createCountdownItem({
    title: form.title,
    dateKey: form.dateKey,
    category: form.category,
    repeat: form.repeat,
  });
  createOpen.value = false;
}
</script>

<style scoped>
.countdown-list {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}

.cd-add-fab {
  position: fixed;
  right: max(18px, calc((100vw - min(calc(100vw - 28px), 430px)) / 2 + 2px));
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + 78px);
  z-index: 35;
  width: 50px;
  height: 50px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--accent-grad);
  border: none;
  color: #ffffff;
  box-shadow: 0 8px 22px var(--accent-shadow), inset 0 1px 0 rgba(255, 255, 255, 0.32);
  transition: transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.18s ease;
}

.cd-add-fab:hover {
  transform: translateY(-2px) scale(1.04);
}

.cd-add-fab:active {
  transform: scale(0.92);
}

@media (min-width: 920px) {
  .cd-add-fab {
    right: 28px;
    bottom: 34px;
    width: 48px;
    height: 48px;
  }
}

.cd-empty-card {
  padding: 40px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 10px;
}

.cd-empty-icon {
  width: 52px;
  height: 52px;
  border-radius: 18px;
  background: var(--accent-soft);
  color: var(--accent);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 2px;
}

.cd-empty-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--ink);
}

.cd-empty-desc {
  margin: 0;
  max-width: 280px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--ink-3);
}

.cd-empty-btn {
  margin-top: 6px;
}

.cd-card {
  padding: 18px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  transition: transform 0.14s ease, background 0.16s ease;
}

.cd-card.is-pinned {
  background: var(--accent-grad);
  color: #ffffff;
  border-color: transparent;
  box-shadow: 0 14px 32px var(--accent-shadow);
}

.cd-card.is-pinned .cd-meta,
.cd-card.is-pinned .cd-unit {
  color: rgba(255, 255, 255, 0.84);
}

.cd-card.is-pinned .cd-tag {
  background: rgba(255, 255, 255, 0.22);
  color: #ffffff;
}

.cd-card.is-pinned .cd-icon-btn {
  color: rgba(255, 255, 255, 0.86);
}

.cd-left {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
  cursor: pointer;
}

.cd-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cd-title {
  font-size: 16px;
  font-weight: 700;
}

.cd-tag {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 11px;
  font-weight: 600;
}

.cd-meta {
  font-size: 12.5px;
  color: var(--ink-3);
}

.cd-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.cd-counter {
  display: flex;
  align-items: baseline;
  gap: 3px;
}

.cd-num {
  font-size: 30px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.cd-unit {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}

.cd-ops {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.cd-icon-btn {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ink-3);
}

.cd-icon-btn:hover {
  background: rgba(15, 23, 42, 0.08);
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
  gap: 7px;
}

.field-label {
  font-size: 12.5px;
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
  transition: border-color 0.16s ease, background 0.16s ease;
}

.field-input:focus {
  border-color: var(--accent);
  background: var(--glass-bg-strong);
}

@media (min-width: 920px) {
  .mobile-only-settings {
    display: none;
  }

  .countdown-list {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
