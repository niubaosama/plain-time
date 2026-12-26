<template>
  <div class="gseg-wrap" :class="{ 'is-block': block, 'is-wrap': wrap }" role="tablist">
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      role="tab"
      class="gseg-item"
      :class="{ 'is-active': modelValue === opt.value }"
      :aria-selected="String(modelValue === opt.value)"
      @click="$emit('update:modelValue', opt.value, $event)"
    >
      {{ opt.label }}
    </button>
  </div>
</template>

<script setup>
/**
 * 统一毛玻璃分段 / 胶囊单选组件（用于替代浏览器原生 select 下拉框及 Tab 切换）
 */
defineProps({
  modelValue: { type: [String, Number], required: true },
  options: { type: Array, required: true }, // [{ label, value }]
  block: { type: Boolean, default: false },
  wrap: { type: Boolean, default: false },
});
defineEmits(['update:modelValue']);
</script>

<style scoped>
.gseg-wrap {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  border-radius: 999px;
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border);
}

.gseg-wrap.is-block {
  display: flex;
  width: 100%;
}

.gseg-wrap.is-block .gseg-item {
  flex: 1;
}

.gseg-wrap.is-wrap {
  flex-wrap: wrap;
  border-radius: 16px;
  padding: 5px;
}

.gseg-item {
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-2);
  white-space: nowrap;
  transition: background 0.18s ease, color 0.18s ease, box-shadow 0.18s ease, transform 0.1s ease;
}

.gseg-item:hover:not(.is-active) {
  color: var(--ink);
  background: var(--glass-bg);
}

.gseg-item:active {
  transform: scale(0.95);
}

.gseg-item.is-active {
  background: var(--accent-grad);
  color: #ffffff;
  box-shadow: 0 4px 14px var(--accent-shadow);
}
</style>
