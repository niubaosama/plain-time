<template>
  <Teleport to="body">
    <Transition name="drawer-slide">
      <div v-if="store.settingsOpen" class="sd-root" @keydown.esc="close">
        <div class="sd-backdrop" @click="close"></div>
        <aside
          ref="panelRef"
          class="sd-panel"
          role="dialog"
          aria-modal="true"
          aria-label="偏好设置"
          :style="panelDragStyle"
          @touchstart.passive="onSideTouchStart"
          @touchmove="onSideTouchMove"
          @touchend.passive="onSideTouchEnd"
          @touchcancel.passive="onSideTouchEnd"
          @mousedown="onSideMouseDown"
        >
          <!-- 手机端右侧边缘抓手提示：向左跟手拉动，拉到最左端才收起 -->
          <div class="sd-side-handle" aria-hidden="true"></div>

          <div class="sd-drag-zone">
            <header class="sd-header">
              <div>
                <h3 class="sd-title">偏好设置</h3>
                <p class="sd-subtitle">所有调整实时生效并自动保存</p>
              </div>
              <button class="icon-circle-btn" type="button" aria-label="关闭设置" @click="close">
                <X :size="17" :stroke-width="2" />
              </button>
            </header>

            <div class="sd-tabs">
              <GlassSegmented
                v-model="activeTab"
                block
                :options="[
                  { label: '外观与排版', value: 'appearance' },
                  { label: '日历与偏好', value: 'calendar' },
                ]"
              />
            </div>
          </div>

          <div class="sd-body">
            <!-- Tab 1：外观与排版 -->
            <template v-if="activeTab === 'appearance'">
              <section class="sd-section">
                <h4 class="sd-sec-title">外观模式</h4>
                <div class="mode-grid">
                  <button
                    v-for="m in themeModes"
                    :key="m.id"
                    type="button"
                    class="mode-card"
                    :class="{ 'is-active': store.prefs.theme === m.id }"
                    @click="updatePrefs({ theme: m.id }, $event)"
                  >
                    <component :is="m.icon" :size="18" :stroke-width="1.9" />
                    <span>{{ m.label }}</span>
                  </button>
                </div>
              </section>

              <section class="sd-section">
                <h4 class="sd-sec-title">主题色系</h4>
                <div class="palette-grid">
                  <button
                    v-for="item in palettes"
                    :key="item.id"
                    type="button"
                    class="palette-card"
                    :class="{ 'is-active': store.prefs.palette === item.id }"
                    @click="updatePrefs({ palette: item.id }, $event)"
                  >
                    <span class="palette-swatch" :class="item.cls"></span>
                    <div class="palette-meta">
                      <span class="palette-name">{{ item.name }}</span>
                      <span class="palette-sub">{{ item.sub }}</span>
                    </div>
                    <Check v-if="store.prefs.palette === item.id" :size="15" class="palette-check" />
                  </button>
                </div>
              </section>

              <section class="sd-section">
                <h4 class="sd-sec-title">全站字体</h4>
                <div class="font-grid">
                  <button
                    v-for="font in fontOptions"
                    :key="font.id"
                    type="button"
                    class="font-chip"
                    :class="{ 'is-active': store.prefs.siteFont === font.id }"
                    @click="updatePrefs({ siteFont: font.id })"
                  >
                    <span class="font-chip-name" :style="{ fontFamily: font.previewFamily }">
                      {{ font.name }}
                    </span>
                    <span class="font-chip-sub">{{ font.sub }}</span>
                  </button>
                </div>
              </section>

              <section class="sd-section">
                <h4 class="sd-sec-title">排版与动效</h4>
                <div class="sd-card">
                  <div class="sd-row is-stacked">
                    <div class="sd-row-lead">
                      <span class="sd-icon-badge"><Type :size="15" :stroke-width="1.9" /></span>
                      <div>
                        <div class="sd-label">字号大小</div>
                        <p class="sd-desc">调整界面整体阅读缩放比例</p>
                      </div>
                    </div>
                    <GlassSegmented
                      block
                      :model-value="store.prefs.textSize"
                      :options="[
                        { label: '紧凑', value: 'compact' },
                        { label: '标准', value: 'standard' },
                        { label: '舒适', value: 'large' },
                      ]"
                      @update:model-value="(val) => updatePrefs({ textSize: val })"
                    />
                  </div>

                  <div class="sd-row is-stacked">
                    <div class="sd-row-lead">
                      <span class="sd-icon-badge"><Sparkles :size="15" :stroke-width="1.9" /></span>
                      <div>
                        <div class="sd-label">切换动画</div>
                        <p class="sd-desc">切换页面与翻月时的过渡风格</p>
                      </div>
                    </div>
                    <GlassSegmented
                      block
                      :model-value="store.prefs.pageTransition || 'float'"
                      :options="[
                        { label: '微浮', value: 'float' },
                        { label: '推移', value: 'slide' },
                        { label: '淡入', value: 'fade' },
                        { label: '柔焦', value: 'blur' },
                      ]"
                      @update:model-value="(val) => updatePrefs({ pageTransition: val })"
                    />
                  </div>

                  <div class="sd-row">
                    <div class="sd-row-lead">
                      <span class="sd-icon-badge"><Sparkles :size="15" :stroke-width="1.9" /></span>
                      <div>
                        <div class="sd-label">减弱动效</div>
                        <p class="sd-desc">关闭波纹扩散与平滑过渡动画</p>
                      </div>
                    </div>
                    <GlassSwitch
                      :model-value="store.prefs.motion === 'reduced'"
                      @update:model-value="(val) => updatePrefs({ motion: val ? 'reduced' : 'standard' })"
                    />
                  </div>
                </div>
              </section>

              <!-- 月历背景数字水印实时微调卡（方便用户试出最满意参数） -->
              <section class="sd-section">
                <h4 class="sd-sec-title">月历水印微调</h4>
                <div class="sd-card">
                  <div class="sd-row">
                    <div class="sd-row-lead">
                      <span class="sd-icon-badge"><Hash :size="15" :stroke-width="1.9" /></span>
                      <div>
                        <div class="sd-label">背景月份数字</div>
                        <p class="sd-desc">在月历底层展示柔和月份水印</p>
                      </div>
                    </div>
                    <GlassSwitch
                      :model-value="store.prefs.watermarkEnabled !== false"
                      @update:model-value="(val) => updatePrefs({ watermarkEnabled: val })"
                    />
                  </div>

                  <template v-if="store.prefs.watermarkEnabled !== false">
                    <div class="sd-slider-row">
                      <div class="sd-slider-head">
                        <span>透明度</span>
                        <code>{{ store.prefs.watermarkOpacity ?? 10 }}%</code>
                      </div>
                      <input
                        class="glass-range"
                        type="range"
                        min="3"
                        max="28"
                        step="1"
                        :value="store.prefs.watermarkOpacity ?? 10"
                        @input="(e) => updatePrefs({ watermarkOpacity: Number(e.target.value) })"
                      />
                    </div>

                    <div class="sd-slider-row">
                      <div class="sd-slider-head">
                        <span>字重粗细</span>
                        <code>{{ store.prefs.watermarkWeight ?? 500 }}</code>
                      </div>
                      <input
                        class="glass-range"
                        type="range"
                        min="200"
                        max="800"
                        step="100"
                        :value="store.prefs.watermarkWeight ?? 500"
                        @input="(e) => updatePrefs({ watermarkWeight: Number(e.target.value) })"
                      />
                    </div>

                    <div class="sd-slider-row">
                      <div class="sd-slider-head">
                        <span>字距间距</span>
                        <code>{{ ((store.prefs.watermarkSpacing ?? 6) / 100).toFixed(2) }}em</code>
                      </div>
                      <input
                        class="glass-range"
                        type="range"
                        min="0"
                        max="18"
                        step="1"
                        :value="store.prefs.watermarkSpacing ?? 6"
                        @input="(e) => updatePrefs({ watermarkSpacing: Number(e.target.value) })"
                      />
                    </div>

                    <div class="sd-slider-row">
                      <div class="sd-slider-head">
                        <span>数字大小</span>
                        <code>{{ store.prefs.watermarkSize ?? 120 }}px</code>
                      </div>
                      <input
                        class="glass-range"
                        type="range"
                        min="80"
                        max="180"
                        step="4"
                        :value="store.prefs.watermarkSize ?? 120"
                        @input="(e) => updatePrefs({ watermarkSize: Number(e.target.value) })"
                      />
                    </div>
                  </template>
                </div>
              </section>
            </template>

            <!-- Tab 2：日历与偏好 -->
            <template v-else>
              <section class="sd-section">
                <h4 class="sd-sec-title">交互与启动</h4>
                <div class="sd-card">
                  <div class="sd-row is-stacked">
                    <div class="sd-row-lead">
                      <span class="sd-icon-badge"><Compass :size="15" :stroke-width="1.9" /></span>
                      <div>
                        <div class="sd-label">默认启动页</div>
                        <p class="sd-desc">每次打开应用时默认进入的视图</p>
                      </div>
                    </div>
                    <div class="route-pills">
                      <button
                        v-for="rt in routeOptions"
                        :key="rt.id"
                        type="button"
                        class="route-pill"
                        :class="{ 'is-active': (store.prefs.defaultRoute || 'calendar') === rt.id }"
                        @click="updatePrefs({ defaultRoute: rt.id })"
                      >
                        {{ rt.label }}
                      </button>
                    </div>
                  </div>

                  <div class="sd-row">
                    <div class="sd-row-lead">
                      <span class="sd-icon-badge"><Calendar :size="15" :stroke-width="1.9" /></span>
                      <div>
                        <div class="sd-label">每周起始日</div>
                        <p class="sd-desc">设置月历与年历每周第一列</p>
                      </div>
                    </div>
                    <GlassSegmented
                      :model-value="store.prefs.weekStart"
                      :options="[
                        { label: '周一', value: 1 },
                        { label: '周日', value: 0 },
                      ]"
                      @update:model-value="(val) => updatePrefs({ weekStart: val })"
                    />
                  </div>

                  <div class="sd-row">
                    <div class="sd-row-lead">
                      <span class="sd-icon-badge"><MoveVertical :size="15" :stroke-width="1.9" /></span>
                      <div>
                        <div class="sd-label">翻页手势</div>
                        <p class="sd-desc">月历拖拽与动画的切换方向</p>
                      </div>
                    </div>
                    <GlassSegmented
                      :model-value="store.prefs.swipeDirection || 'vertical'"
                      :options="[
                        { label: '左右', value: 'horizontal' },
                        { label: '上下', value: 'vertical' },
                      ]"
                      @update:model-value="(val) => updatePrefs({ swipeDirection: val })"
                    />
                  </div>
                </div>
              </section>

              <section class="sd-section">
                <h4 class="sd-sec-title">日历信息显示</h4>
                <div class="sd-card">
                  <div class="sd-row">
                    <div class="sd-row-lead">
                      <span class="sd-icon-badge"><Hash :size="15" :stroke-width="1.9" /></span>
                      <div>
                        <div class="sd-label">显示周数</div>
                        <p class="sd-desc">在月历左侧展示 ISO 年度周序</p>
                      </div>
                    </div>
                    <GlassSwitch
                      :model-value="store.prefs.showWeekNumber"
                      @update:model-value="(val) => updatePrefs({ showWeekNumber: val })"
                    />
                  </div>

                  <div class="sd-row">
                    <div class="sd-row-lead">
                      <span class="sd-icon-badge"><Moon :size="15" :stroke-width="1.9" /></span>
                      <div>
                        <div class="sd-label">农历日期</div>
                        <p class="sd-desc">在日期格内展示传统农历</p>
                      </div>
                    </div>
                    <GlassSwitch
                      :model-value="store.prefs.showLunar"
                      @update:model-value="(val) => updatePrefs({ showLunar: val })"
                    />
                  </div>

                  <div class="sd-row">
                    <div class="sd-row-lead">
                      <span class="sd-icon-badge"><Leaf :size="15" :stroke-width="1.9" /></span>
                      <div>
                        <div class="sd-label">二十四节气</div>
                        <p class="sd-desc">高亮标注节气日名称</p>
                      </div>
                    </div>
                    <GlassSwitch
                      :model-value="store.prefs.showSolarTerms"
                      @update:model-value="(val) => updatePrefs({ showSolarTerms: val })"
                    />
                  </div>

                  <div class="sd-row">
                    <div class="sd-row-lead">
                      <span class="sd-icon-badge"><CalendarCheck :size="15" :stroke-width="1.9" /></span>
                      <div>
                        <div class="sd-label">法定节假日与调休</div>
                        <p class="sd-desc">标示国务院放假安排与补班</p>
                      </div>
                    </div>
                    <GlassSwitch
                      :model-value="store.prefs.showHolidayBadge"
                      @update:model-value="(val) => updatePrefs({ showHolidayBadge: val })"
                    />
                  </div>

                  <div class="sd-row">
                    <div class="sd-row-lead">
                      <span class="sd-icon-badge"><BookOpen :size="15" :stroke-width="1.9" /></span>
                      <div>
                        <div class="sd-label">黄历宜忌</div>
                        <p class="sd-desc">展示选中日的传统宜忌与干支信息</p>
                      </div>
                    </div>
                    <GlassSwitch
                      :model-value="Boolean(store.prefs.showAlmanac)"
                      @update:model-value="(val) => updatePrefs({ showAlmanac: val })"
                    />
                  </div>
                </div>
              </section>

              <section class="sd-section">
                <h4 class="sd-sec-title">数据与重置</h4>
                <div class="sd-card">
                  <div class="sd-row">
                    <div class="sd-row-lead">
                      <span class="sd-icon-badge"><Download :size="15" :stroke-width="1.9" /></span>
                      <div>
                        <div class="sd-label">备份与恢复</div>
                        <p class="sd-desc">导出或导入设置、倒数日和工具记录</p>
                      </div>
                    </div>
                    <div class="sd-btn-group">
                      <button class="soft-btn sd-compact-btn" type="button" @click="exportJson">导出</button>
                      <button class="soft-btn sd-compact-btn" type="button" @click="fileInput?.click()">导入</button>
                      <input ref="fileInput" type="file" accept=".json,application/json" hidden @change="onImport" />
                    </div>
                  </div>

                  <div class="sd-row">
                    <div class="sd-row-lead">
                      <span class="sd-icon-badge"><RotateCcw :size="15" :stroke-width="1.9" /></span>
                      <div>
                        <div class="sd-label">恢复默认设置</div>
                        <p class="sd-desc">还原偏好设置，保留倒数日数据</p>
                      </div>
                    </div>
                    <button class="soft-btn sd-compact-btn" type="button" @click="resetDefaultPrefs($event)">
                      重置
                    </button>
                  </div>
                </div>
              </section>

              <section class="sd-section sd-shortcuts">
                <h4 class="sd-sec-title">键盘快捷键</h4>
                <div class="sd-card sd-shortcut-card">
                  <p class="sd-shortcut-line">
                    方向键 / 滚轮切换月份 · <code>T</code> 返回今日 · <code>1-5</code> 切换视图 · <code>,</code> 打开设置
                  </p>
                </div>
              </section>
            </template>
          </div>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
/**
 * 现代分组卡片式设置抽屉（双标签分栏：外观与排版 / 日历与偏好）
 * 手机端支持顶部下拉抽回关闭、紧凑高度与内部顺滑滚动；桌面端右侧滑出实时预览
 */
import { computed, onBeforeUnmount, ref } from 'vue';
import {
  BookOpen,
  Calendar,
  CalendarCheck,
  Check,
  Compass,
  Download,
  Hash,
  Leaf,
  Monitor,
  Moon,
  MoveVertical,
  RotateCcw,
  Sparkles,
  Sun,
  Type,
  X,
} from 'lucide-vue-next';
import GlassSwitch from './GlassSwitch.vue';
import GlassSegmented from './GlassSegmented.vue';
import { exportBackupJson } from '../../lib/storage.js';
import {
  resetDefaultPrefs,
  restoreBackup,
  showToast,
  store,
  updatePrefs,
} from '../../stores/appStore.js';

const activeTab = ref('appearance');
const fileInput = ref(null);
const panelRef = ref(null);

const themeModes = [
  { id: 'auto', label: '跟随系统', icon: Monitor },
  { id: 'light', label: '浅色', icon: Sun },
  { id: 'dark', label: '深色', icon: Moon },
];

const palettes = [
  { id: 'aurora', name: '晴空蓝紫', sub: '冰蓝薰衣草', cls: 'sw-aurora' },
  { id: 'mint', name: '青翠森氧', sub: '玉青薄荷绿', cls: 'sw-mint' },
  { id: 'peach', name: '落日琥珀', sub: '暖阳珊瑚橘', cls: 'sw-peach' },
  { id: 'graphite', name: '曜石鎏金', sub: '炭黑鎏金', cls: 'sw-graphite' },
];

const fontOptions = [
  { id: 'system', name: '系统默认', sub: '清晰原生', previewFamily: 'var(--font-sans)' },
  { id: 'wenkai', name: '霞鹜文楷', sub: '温润书卷', previewFamily: "'LXGW WenKai Screen', 'LXGW WenKai', 'Kaiti SC', serif" },
  { id: 'noto-sans', name: '思源黑体', sub: '现代均衡', previewFamily: "'Noto Sans SC', var(--font-sans)" },
  { id: 'noto-serif', name: '思源宋体', sub: '典雅衬线', previewFamily: "'Noto Serif SC', 'Songti SC', serif" },
  { id: 'xiaowei', name: '站酷小薇', sub: '清雅细衬', previewFamily: "'ZCOOL XiaoWei', 'Songti SC', serif" },
  { id: 'maru', name: '圆润黑体', sub: '柔和治愈', previewFamily: "'Zen Maru Gothic', var(--font-sans)" },
];

const routeOptions = [
  { id: 'calendar', label: '日历' },
  { id: 'year', label: '年历' },
  { id: 'festivals', label: '假期' },
  { id: 'time', label: '时光' },
  { id: 'tools', label: '工具' },
];

// 手机端左侧边抽屉任意跟手左拉手势（仅在拉到靠近最左侧边 >= 62% 宽度时才收起，否则平滑弹回）
const dragX = ref(0);
const isDraggingSide = ref(false);
let sideStartX = 0;
let sideStartY = 0;
let sideAxis = null; // 'x' | 'y' | null

const panelDragStyle = computed(() => {
  if (!isDraggingSide.value && dragX.value === 0) return {};
  return {
    transform: `translateX(${dragX.value}px)`,
    transition: isDraggingSide.value ? 'none' : 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
  };
});

function isMobileSideMode() {
  return typeof window !== 'undefined' && window.innerWidth < 920;
}

function onSideTouchStart(e) {
  if (!isMobileSideMode() || e.touches.length !== 1) return;
  sideStartX = e.touches[0].clientX;
  sideStartY = e.touches[0].clientY;
  sideAxis = null;
  isDraggingSide.value = false;
}

function onSideTouchMove(e) {
  if (!isMobileSideMode() || e.touches.length !== 1) return;
  const dx = e.touches[0].clientX - sideStartX;
  const dy = e.touches[0].clientY - sideStartY;

  if (!sideAxis) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    sideAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
  }
  if (sideAxis !== 'x') return;

  if (dx < 0) {
    e.preventDefault();
    isDraggingSide.value = true;
    const width = panelRef.value ? panelRef.value.clientWidth : 320;
    dragX.value = Math.max(-width, dx);
  }
}

function onSideTouchEnd() {
  finishSideDrag();
}

function onSideMouseDown(e) {
  if (!isMobileSideMode() || e.button !== 0) return;
  if (e.target && e.target.closest('button, input, a')) return;
  sideStartX = e.clientX;
  sideStartY = e.clientY;
  sideAxis = null;
  isDraggingSide.value = false;
  window.addEventListener('mousemove', onSideMouseMove);
  window.addEventListener('mouseup', onSideMouseUp);
}

function onSideMouseMove(e) {
  const dx = e.clientX - sideStartX;
  const dy = e.clientY - sideStartY;
  if (!sideAxis) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    sideAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
  }
  if (sideAxis !== 'x') return;

  if (dx < 0) {
    isDraggingSide.value = true;
    const width = panelRef.value ? panelRef.value.clientWidth : 320;
    dragX.value = Math.max(-width, dx);
  }
}

function onSideMouseUp() {
  window.removeEventListener('mousemove', onSideMouseMove);
  window.removeEventListener('mouseup', onSideMouseUp);
  finishSideDrag();
}

function finishSideDrag() {
  if (!isDraggingSide.value) {
    sideAxis = null;
    return;
  }
  const width = panelRef.value ? panelRef.value.clientWidth : 320;
  const pulledRatio = Math.abs(dragX.value) / Math.max(width, 1);
  isDraggingSide.value = false;
  sideAxis = null;
  // 只有拉到靠近最左侧边（>= 62% 面板宽度）才收起，其余位置松手自然回弹
  if (pulledRatio >= 0.62) {
    dragX.value = 0;
    close();
  } else {
    dragX.value = 0;
  }
}

onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onSideMouseMove);
  window.removeEventListener('mouseup', onSideMouseUp);
});

function close() {
  dragX.value = 0;
  isDraggingSide.value = false;
  sideAxis = null;
  store.settingsOpen = false;
}

function exportJson() {
  const blob = new Blob([exportBackupJson()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '日历配置备份.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('配置已导出', 'success');
}

async function onImport(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    restoreBackup(await file.text());
  } catch {
    showToast('备份文件格式无效，导入失败', 'error');
  } finally {
    e.target.value = '';
  }
}
</script>

<style scoped>
.sd-root {
  position: fixed;
  inset: 0;
  z-index: 65;
  display: flex;
  align-items: stretch;
  justify-content: flex-start;
}

.sd-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.14);
}

html[data-theme='dark'] .sd-backdrop {
  background: rgba(0, 0, 0, 0.38);
}

/* 手机端：从左往右弹出的侧边浮页（关闭重型 blur 确保安卓真机 60fps 丝滑无掉帧） */
.sd-panel {
  position: relative;
  z-index: 1;
  width: min(80vw, 326px);
  max-width: 326px;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  background: var(--bg-base);
  border-right: 1px solid var(--glass-border);
  border-radius: 0 24px 24px 0;
  padding: max(18px, env(safe-area-inset-top)) 16px max(18px, env(safe-area-inset-bottom));
  box-shadow: 16px 0 40px rgba(15, 23, 42, 0.16);
  will-change: transform;
}

@media (min-width: 920px) {
  .sd-panel {
    background: var(--glass-bg-strong);
    backdrop-filter: blur(24px) saturate(180%);
    -webkit-backdrop-filter: blur(24px) saturate(180%);
  }
}

.sd-side-handle {
  position: absolute;
  top: 50%;
  right: 6px;
  transform: translateY(-50%);
  width: 4px;
  height: 36px;
  border-radius: 999px;
  background: var(--ink-faint);
  opacity: 0.7;
  pointer-events: none;
}

.sd-drag-zone {
  flex-shrink: 0;
}

.sd-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 2px 10px;
}

.sd-tabs {
  padding-bottom: 12px;
  border-bottom: 1px solid var(--glass-border-subtle);
}

.sd-title {
  margin: 0;
  font-size: 16.5px;
  font-weight: 700;
}

.sd-subtitle {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: var(--ink-3);
}

.sd-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  padding: 14px 2px 4px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.sd-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sd-sec-title {
  margin: 0;
  padding-left: 4px;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: var(--ink-3);
}

/* 现代分组卡片容器 */
.sd-card {
  background: var(--glass-bg-soft);
  border: 1px solid var(--glass-border);
  border-radius: 18px;
  padding: 4px 12px;
  display: flex;
  flex-direction: column;
}

/* 外观模式三联可视化卡 */
.mode-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.mode-card {
  padding: 11px 8px;
  border-radius: 16px;
  background: var(--glass-bg-soft);
  border: 1.5px solid var(--glass-border);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-2);
  transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease, transform 0.12s ease;
}

.mode-card:active {
  transform: scale(0.96);
}

.mode-card.is-active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
}

.palette-grid,
.font-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.palette-card {
  padding: 9px 10px;
  border-radius: 15px;
  background: var(--glass-bg-soft);
  border: 1.5px solid var(--glass-border);
  display: flex;
  align-items: center;
  gap: 8px;
  text-align: left;
  transition: border-color 0.16s ease, background 0.16s ease;
}

.palette-card.is-active,
.font-chip.is-active {
  border-color: var(--accent);
  background: var(--glass-bg-strong);
}

.palette-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.palette-name {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
}

.palette-sub {
  display: none;
  font-size: 10.5px;
  color: var(--ink-3);
  white-space: nowrap;
}

.palette-check {
  color: var(--accent);
  flex-shrink: 0;
}

.font-chip {
  padding: 10px 12px;
  border-radius: 16px;
  background: var(--glass-bg-soft);
  border: 1.5px solid var(--glass-border);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  text-align: left;
  transition: border-color 0.16s ease, background 0.16s ease;
}

.font-chip-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
}

.font-chip-sub {
  font-size: 11px;
  color: var(--ink-3);
}

.palette-swatch {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: inset 0 1px 2px rgba(255, 255, 255, 0.4);
}

.sw-aurora {
  background: linear-gradient(135deg, #4f46e5, #8b5cf6);
}
.sw-mint {
  background: linear-gradient(135deg, #059669, #0ea5e9);
}
.sw-peach {
  background: linear-gradient(135deg, #f43f5e, #f97316);
}
.sw-graphite {
  background: linear-gradient(135deg, #18181b, #d97706);
}

.sd-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
}

.sd-row.is-stacked {
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
}

.sd-row + .sd-row {
  border-top: 1px solid var(--glass-border-subtle);
}

.sd-row-lead {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.sd-icon-badge {
  width: 30px;
  height: 30px;
  border-radius: 10px;
  background: var(--accent-soft);
  color: var(--accent);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.sd-label {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ink);
}

.sd-desc {
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--ink-3);
}

.route-pills {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
}

.route-pill {
  height: 30px;
  border-radius: 10px;
  background: var(--glass-bg);
  border: 1px solid var(--glass-border-subtle);
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.route-pill.is-active {
  background: var(--accent-grad);
  border-color: transparent;
  color: #ffffff;
  box-shadow: 0 3px 10px var(--accent-shadow);
}

.sd-btn-group {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.sd-compact-btn {
  height: 32px;
  padding: 0 12px;
  font-size: 12.5px;
}

/* 精致玻璃滑块（用于月历水印实时参数微调） */
.sd-slider-row {
  padding: 9px 0;
  border-top: 1px solid var(--glass-border-subtle);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.sd-slider-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
}

.sd-slider-head code {
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
}

.glass-range {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 5px;
  border-radius: 999px;
  background: var(--glass-border-subtle);
  outline: none;
  cursor: pointer;
}

.glass-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--accent-grad);
  box-shadow: 0 2px 8px var(--accent-shadow);
  cursor: pointer;
  transition: transform 0.14s ease;
}

.glass-range::-webkit-slider-thumb:hover {
  transform: scale(1.12);
}

.sd-desktop-only-row {
  display: none;
}

.sd-shortcuts {
  display: none;
}

@media (min-width: 920px) {
  .sd-root {
    align-items: stretch;
    justify-content: flex-end;
    padding: 16px;
  }

  .sd-side-handle {
    display: none;
  }

  .sd-panel {
    width: 410px;
    max-width: 410px;
    max-height: none;
    height: 100%;
    border: 1px solid var(--glass-border);
    border-radius: 26px;
    padding: 20px 20px 18px;
    box-shadow: -16px 0 48px rgba(15, 23, 42, 0.16), var(--glass-inset);
  }

  .palette-sub {
    display: block;
  }

  .sd-desktop-only-row {
    display: flex;
  }

  .sd-shortcuts {
    display: flex;
  }

  .sd-shortcut-card {
    padding: 10px 12px;
  }

  .sd-shortcut-line {
    margin: 0;
    font-size: 12px;
    line-height: 1.65;
    color: var(--ink-3);
  }

  .sd-shortcut-line code {
    padding: 1px 5px;
    border-radius: 5px;
    background: var(--glass-bg);
    border: 1px solid var(--glass-border);
    font-size: 11px;
    color: var(--ink-2);
  }
}

.drawer-slide-enter-active,
.drawer-slide-leave-active {
  transition: opacity 0.2s ease;
}

.drawer-slide-enter-active .sd-panel,
.drawer-slide-leave-active .sd-panel {
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;
}

.drawer-slide-enter-from,
.drawer-slide-leave-to {
  opacity: 0;
}

.drawer-slide-enter-from .sd-panel,
.drawer-slide-leave-to .sd-panel {
  transform: translateX(-100%);
}

@media (min-width: 920px) {
  .drawer-slide-enter-from .sd-panel,
  .drawer-slide-leave-to .sd-panel {
    transform: translateX(36px);
  }
}
</style>
