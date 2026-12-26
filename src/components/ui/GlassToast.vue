<template>
  <Teleport to="body">
    <Transition name="toast-pop">
      <div v-if="store.toast.visible" class="g-toast" :class="`is-${store.toast.type}`" role="status">
        <span class="g-toast-dot"></span>
        <span>{{ store.toast.message }}</span>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
/**
 * 统一毛玻璃轻提示气泡组件（彻底替代原生 alert）
 */
import { store } from '../../stores/appStore.js';
</script>

<style scoped>
.g-toast {
  position: fixed;
  top: max(18px, env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  z-index: 90;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border-radius: 999px;
  background: var(--glass-bg-strong);
  backdrop-filter: blur(26px) saturate(180%);
  -webkit-backdrop-filter: blur(26px) saturate(180%);
  border: 1px solid var(--glass-border);
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.16);
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ink);
  white-space: nowrap;
}

.g-toast-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
}

.g-toast.is-success .g-toast-dot {
  background: var(--term);
}

.g-toast.is-error .g-toast-dot {
  background: var(--rest);
}

.toast-pop-enter-active,
.toast-pop-leave-active {
  transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.toast-pop-enter-from,
.toast-pop-leave-to {
  opacity: 0;
  transform: translate(-50%, -12px);
}
</style>
