<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="modelValue" class="gm-root" @keydown.esc="close">
        <div class="gm-backdrop" @click="close"></div>
        <section
          class="gm-sheet"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          :style="sheetStyle"
          @touchstart.passive="onSheetTouchStart"
          @touchmove="onSheetTouchMove"
          @touchend.passive="onSheetTouchEnd"
          @touchcancel.passive="onSheetTouchEnd"
        >
          <div class="gm-drag-area">
            <div class="gm-handle" aria-hidden="true"></div>
            <header v-if="title || $slots.header" class="gm-header">
              <slot name="header">
                <h3 class="gm-title">{{ title }}</h3>
              </slot>
              <button class="icon-circle-btn" type="button" aria-label="关闭" @click="close">
                <X :size="17" :stroke-width="2" />
              </button>
            </header>
          </div>
          <div ref="bodyRef" class="gm-body">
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
 * 手机端从底部弹出并支持跟手下滑关闭，电脑宽屏居中柔和淡入
 */
import { computed, ref } from 'vue';
import { X } from 'lucide-vue-next';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '' },
});

const emit = defineEmits(['update:modelValue']);

const bodyRef = ref(null);
const dragY = ref(0);
const isDragging = ref(false);
let touchStart = null;

const sheetStyle = computed(() => {
  if (!isDragging.value && dragY.value === 0) return {};
  return {
    transform: `translate3d(0, ${dragY.value}px, 0)`,
    transition: isDragging.value ? 'none' : 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
  };
});

function onSheetTouchStart(e) {
  if (window.innerWidth >= 920 || e.touches.length !== 1) return;
  const target = e.target;
  // 滚轮选择器等内部独立纵向滚动区域，彻底放行不触发抽屉下拉关闭
  if (target && typeof target.closest === 'function' && target.closest('[data-no-sheet-drag], .wheel-stage')) {
    return;
  }
  const inHeader = target && typeof target.closest === 'function' && target.closest('.gm-drag-area');
  const bodyAtTop = !bodyRef.value || bodyRef.value.scrollTop <= 2;
  if (!inHeader && !bodyAtTop) return;
  touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, fromHeader: Boolean(inHeader) };
}

function onSheetTouchMove(e) {
  if (!touchStart || e.touches.length !== 1) return;
  const dx = e.touches[0].clientX - touchStart.x;
  const dy = e.touches[0].clientY - touchStart.y;
  if (!isDragging.value) {
    // 只有明显向下滑动才启动跟手下拉关闭，避免干扰横向滑日期或向上滚内容
    if (dy > 10 && dy > Math.abs(dx) * 1.25) {
      const bodyAtTop = !bodyRef.value || bodyRef.value.scrollTop <= 2;
      if (touchStart.fromHeader || bodyAtTop) {
        isDragging.value = true;
      } else {
        touchStart = null;
        return;
      }
    } else if (Math.abs(dx) > 12 || dy < -10) {
      touchStart = null;
      return;
    } else {
      return;
    }
  }
  if (isDragging.value) {
    if (e.cancelable) e.preventDefault();
    dragY.value = Math.max(0, dy);
  }
}

function onSheetTouchEnd() {
  if (!isDragging.value) {
    touchStart = null;
    return;
  }
  const pulled = dragY.value;
  isDragging.value = false;
  touchStart = null;
  if (pulled >= 88) {
    dragY.value = 0;
    close();
  } else {
    dragY.value = 0;
  }
}

function close() {
  dragY.value = 0;
  isDragging.value = false;
  touchStart = null;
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
  background: rgba(15, 23, 42, 0.34);
}

.gm-sheet {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 480px;
  max-height: min(86vh, 86dvh);
  display: flex;
  flex-direction: column;
  background: var(--bg-base);
  border: 1px solid var(--glass-border);
  border-radius: 28px 28px 0 0;
  padding: 10px 20px max(22px, env(safe-area-inset-bottom));
  box-shadow: 0 -16px 40px rgba(15, 23, 42, 0.18);
  will-change: transform;
}

.gm-drag-area {
  flex-shrink: 0;
}

.gm-handle {
  width: 40px;
  height: 4px;
  border-radius: 999px;
  background: var(--ink-faint);
  opacity: 0.7;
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
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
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

  .gm-backdrop {
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
  }

  .gm-handle {
    display: none;
  }

  .gm-sheet {
    background: var(--glass-bg-strong);
    backdrop-filter: blur(28px) saturate(180%);
    -webkit-backdrop-filter: blur(28px) saturate(180%);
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
  transform: translate3d(0, 28px, 0);
}

.modal-fade-leave-to .gm-sheet {
  transform: translate3d(0, 20px, 0);
}
</style>
