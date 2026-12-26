<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="modelValue" class="gm-root" @keydown.esc="close">
        <div class="gm-backdrop" @click="close"></div>
        <section class="gm-sheet" role="dialog" aria-modal="true" :aria-label="title">
          <div class="gm-handle" aria-hidden="true"></div>
          <header v-if="title || $slots.header" class="gm-header">
            <slot name="header">
              <h3 class="gm-title">{{ title }}</h3>
            </slot>
            <button class="icon-circle-btn" type="button" aria-label="关闭" @click="close">
              <X :size="17" :stroke-width="2" />
            </button>
          </header>
          <div class="gm-body">
            <slot />
          </div>
          <footer v-if="$slots.footer" class="gm-footer">
            <slot name="footer" />
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
/**
 * 统一毛玻璃弹窗/底部抽屉组件
 * 手机端从底部优雅滑出，电脑宽屏居中柔和淡入
 */
import { X } from 'lucide-vue-next';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '' },
});

const emit = defineEmits(['update:modelValue']);

function close() {
  emit('update:modelValue', false);
}
</script>

<style scoped>
.gm-root {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.gm-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.32);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.gm-sheet {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 480px;
  max-height: min(86vh, 86dvh);
  display: flex;
  flex-direction: column;
  background: var(--glass-bg-strong);
  backdrop-filter: blur(30px) saturate(180%);
  -webkit-backdrop-filter: blur(30px) saturate(180%);
  border: 1px solid var(--glass-border);
  border-radius: 28px 28px 0 0;
  padding: 10px 20px max(22px, env(safe-area-inset-bottom));
  box-shadow: 0 -16px 46px rgba(15, 23, 42, 0.18);
}

.gm-handle {
  width: 38px;
  height: 4px;
  border-radius: 999px;
  background: var(--glass-border-subtle);
  margin: 0 auto 12px;
}

.gm-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--glass-border-subtle);
}

.gm-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
}

.gm-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding-top: 14px;
}

.gm-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 14px;
}

@media (min-width: 920px) {
  .gm-root {
    align-items: center;
    padding: 20px;
  }

  .gm-handle {
    display: none;
  }

  .gm-sheet {
    border-radius: 28px;
    max-width: 450px;
    padding: 20px 22px 22px;
    box-shadow: 0 24px 64px rgba(15, 23, 42, 0.22);
  }
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.18s ease;
}

.modal-fade-enter-active .gm-sheet,
.modal-fade-leave-active .gm-sheet {
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}

.modal-fade-enter-from .gm-sheet {
  transform: translateY(20px) scale(0.98);
}

.modal-fade-leave-to .gm-sheet {
  transform: translateY(12px) scale(0.98);
}
</style>
