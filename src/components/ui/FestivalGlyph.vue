<template>
  <!-- 定制东方节令与法定假日精雕线性 SVG 图标，风格统一克制、辨识度极高 -->
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <!-- 元旦：新年晨曦初升 -->
    <template v-if="name === '元旦'">
      <path d="M3 17h18" />
      <path d="M6.5 17a5.5 5.5 0 0 1 11 0" />
      <path d="M12 5v3" />
      <path d="M6.2 9.2l2.1 2.1" />
      <path d="M17.8 9.2l-2.1 2.1" />
      <path d="M8 20.5h8" />
    </template>

    <!-- 春节：中式灯笼 -->
    <template v-else-if="name === '春节'">
      <path d="M9 5h6" />
      <path d="M9 17h6" />
      <path d="M12 2.5V5" />
      <ellipse cx="12" cy="11" rx="6.2" ry="6" />
      <path d="M12 5v12" />
      <path d="M8.8 5.6c-1.1 3.3-1.1 7.5 0 10.8" />
      <path d="M15.2 5.6c1.1 3.3 1.1 7.5 0 10.8" />
      <path d="M12 17v4" />
      <path d="M10 17l-0.8 2.8" />
      <path d="M14 17l0.8 2.8" />
    </template>

    <!-- 清明节：细雨垂柳 -->
    <template v-else-if="name === '清明节'">
      <path d="M4 11c3.5-4.5 9.5-6 15.5-5" />
      <path d="M9.5 7.5c-.5 3.5-2 6-4 7.5" />
      <path d="M14.5 6.3c-.3 3.5-1.5 6.2-3.2 8" />
      <path d="M9 18.5l-1 2" />
      <path d="M14 18l-1 2.2" />
      <path d="M18.5 15.5l-1 2.2" />
    </template>

    <!-- 劳动节：丰收麦穗 -->
    <template v-else-if="name === '劳动节'">
      <path d="M12 21V6" />
      <path d="M12 6c-2-1.8-2-3.5 0-4.5 2 1 2 2.7 0 4.5Z" />
      <path d="M12 10.5c-3.2-.5-4.8-2.2-5-4.2 2.2.2 4 1.6 5 4.2Z" />
      <path d="M12 10.5c3.2-.5 4.8-2.2 5-4.2-2.2.2-4 1.6-5 4.2Z" />
      <path d="M12 15.5c-3.2-.5-4.8-2.2-5-4.2 2.2.2 4 1.6 5 4.2Z" />
      <path d="M12 15.5c3.2-.5 4.8-2.2 5-4.2-2.2.2-4 1.6-5 4.2Z" />
    </template>

    <!-- 端午节：中式三角香粽 -->
    <template v-else-if="name === '端午节'">
      <path d="M12 4L4.2 17.5a2 2 0 0 0 1.7 3h12.2a2 2 0 0 0 1.7-3L12 4Z" />
      <path d="M8.5 10.2l7.2 4.3" />
      <path d="M15.5 10.2l-7.2 4.3" />
      <path d="M12 4l2.2-1.8" />
    </template>

    <!-- 中秋节：满月祥云 -->
    <template v-else-if="name === '中秋节'">
      <circle cx="13.5" cy="9.5" r="5.5" />
      <path d="M4.5 17.5h11a3 3 0 0 0 .3-6 4 4 0 0 0-7.5-1A3.2 3.2 0 0 0 4.5 17.5Z" />
      <path d="M16 19.5h3.5" />
    </template>

    <!-- 国庆节：礼花星辉 -->
    <template v-else-if="name === '国庆节'">
      <path d="M12 3l2.2 5.4 5.8.4-4.5 3.7 1.4 5.7L12 15l-4.9 3.2 1.4-5.7-4.5-3.7 5.8-.4L12 3Z" />
    </template>

    <!-- 节气意象：春季（嫩枝新芽） -->
    <template v-else-if="name === 'spring'">
      <path d="M12 20V10" />
      <path d="M12 13c-4.5 0-7-2.8-7-6.5 3.8 0 6.8 2.2 7 6.5Z" />
      <path d="M12 11c4 0 6.5-2.4 6.5-6-3.5 0-6.2 2-6.5 6Z" />
    </template>

    <!-- 节气意象：夏季（清荷映日） -->
    <template v-else-if="name === 'summer'">
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21" />
      <path d="M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" />
    </template>

    <!-- 节气意象：秋季（秋枫银杏叶） -->
    <template v-else-if="name === 'autumn'">
      <path d="M12 20v-6" />
      <path d="M12 14c-5.5 0-8-4-7.5-9.5 3 1.2 5.5 1.2 7.5-.5 2 1.7 4.5 1.7 7.5.5.5 5.5-2 9.5-7.5 9.5Z" />
      <path d="M12 5v9" />
    </template>

    <!-- 节气意象：冬季（六出雪晶） -->
    <template v-else-if="name === 'winter'">
      <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
      <path d="M10 5l2 2 2-2M10 19l2-2 2 2" />
      <path d="M5.5 10.5l2.5-.7-.7-2.5M18.5 13.5l-2.5.7.7 2.5" />
    </template>

    <!-- 兜底星芒 -->
    <template v-else>
      <path d="M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3Z" />
    </template>
  </svg>
</template>

<script setup>
/**
 * 东方节令与法定假日精雕 SVG 图标组件
 */
defineProps({
  name: { type: String, required: true },
  size: { type: Number, default: 18 },
});
</script>
