<template>
  <button
    class="gs-switch"
    type="button"
    role="switch"
    :aria-checked="String(modelValue)"
    @click="$emit('update:modelValue', !modelValue, $event)"
  >
    <span class="gs-knob"></span>
  </button>
</template>

<script setup>
/**
 * 统一毛玻璃弹簧开关组件
 */
defineProps({
  modelValue: { type: Boolean, default: false },
});
defineEmits(['update:modelValue']);
</script>

<style scoped>
.gs-switch {
  width: 48px;
  height: 28px;
  border-radius: 999px;
  background: var(--glass-border-subtle);
  border: 1px solid var(--glass-border);
  padding: 3px;
  display: inline-flex;
  align-items: center;
  transition: background 0.2s ease, border-color 0.2s ease;
  flex-shrink: 0;
}

.gs-switch[aria-checked='true'] {
  background: var(--accent-grad);
  border-color: transparent;
}

.gs-knob {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.gs-switch[aria-checked='true'] .gs-knob {
  transform: translateX(20px);
}
</style>
