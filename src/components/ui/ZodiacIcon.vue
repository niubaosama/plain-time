<template>
  <!-- 极简统一线宽十二星座矢量图标（跟随 currentColor，彻底替代花哨系统 Emoji） -->
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <!-- 摩羯座 Capricorn -->
    <template v-if="name === '摩羯座'">
      <path d="M4 6l3 10 4-9 3 9a3.2 3.2 0 1 0 3.2-3.2c-1.8 0-3.2 1.4-3.2 3.2 0 2.4-1.6 4.2-4 4.5" />
    </template>
    <!-- 水瓶座 Aquarius -->
    <template v-else-if="name === '水瓶座'">
      <path d="M3 9.5l3-3 3 3 3-3 3 3 3-3 3 3" />
      <path d="M3 16l3-3 3 3 3-3 3 3 3-3 3 3" />
    </template>
    <!-- 双鱼座 Pisces -->
    <template v-else-if="name === '双鱼座'">
      <path d="M6.5 4.5c3 4.2 3 10.8 0 15" />
      <path d="M17.5 4.5c-3 4.2-3 10.8 0 15" />
      <path d="M5 12h14" />
    </template>
    <!-- 白羊座 Aries -->
    <template v-else-if="name === '白羊座'">
      <path d="M12 19.5V9.5c0-3-2-5-4.5-5S3.5 6.5 3.5 9c0 1.4.8 2.4 2 2.8" />
      <path d="M12 9.5c0-3 2-5 4.5-5s4 2 4 4.5c0 1.4-.8 2.4-2 2.8" />
    </template>
    <!-- 金牛座 Taurus -->
    <template v-else-if="name === '金牛座'">
      <circle cx="12" cy="14.5" r="5" />
      <path d="M6 4.5c0 3.2 2.7 5 6 5s6-1.8 6-5" />
    </template>
    <!-- 双子座 Gemini -->
    <template v-else-if="name === '双子座'">
      <path d="M5.5 5c4 1.5 9 1.5 13 0" />
      <path d="M5.5 19c4-1.5 9-1.5 13 0" />
      <path d="M9.5 6v12" />
      <path d="M14.5 6v12" />
    </template>
    <!-- 巨蟹座 Cancer -->
    <template v-else-if="name === '巨蟹座'">
      <circle cx="7.5" cy="9" r="2.6" />
      <path d="M7.5 6.4c4.5-1.2 9.2.6 11.5 4.1" />
      <circle cx="16.5" cy="15" r="2.6" />
      <path d="M16.5 17.6c-4.5 1.2-9.2-.6-11.5-4.1" />
    </template>
    <!-- 狮子座 Leo -->
    <template v-else-if="name === '狮子座'">
      <circle cx="7.5" cy="14.5" r="2.8" />
      <path d="M9.8 12.8c.2-4 2.2-7.3 5-7.3 2.5 0 4.2 1.8 4.2 4.3 0 3.2-2.4 5.7-2.4 8.2 0 1.2.8 2 2 2 1.1 0 1.9-.6 2.2-1.4" />
    </template>
    <!-- 处女座 Virgo -->
    <template v-else-if="name === '处女座'">
      <path d="M4.5 6.5v10" />
      <path d="M4.5 9.5c0-2 1.5-3 3-3s2.5 1 2.5 3v7" />
      <path d="M10 9.5c0-2 1.5-3 3-3s2.5 1 2.5 3v6.5c0 2 1.3 3.5 3.2 3.5" />
      <path d="M15.5 10.5c1.8-2 4-1.5 4 .8 0 3-2.5 6.2-6 7.7" />
    </template>
    <!-- 天秤座 Libra -->
    <template v-else-if="name === '天秤座'">
      <path d="M4 18h16" />
      <path d="M4 14h4.2a4.2 4.2 0 1 1 7.6 0H20" />
    </template>
    <!-- 天蝎座 Scorpio -->
    <template v-else-if="name === '天蝎座'">
      <path d="M4.5 6.5v10" />
      <path d="M4.5 9.5c0-2 1.4-3 2.8-3s2.7 1 2.7 3v7" />
      <path d="M10 9.5c0-2 1.4-3 2.8-3s2.7 1 2.7 3v6c0 2 1.3 3 3 3h1.5" />
      <path d="M17.8 16.2L20 18.5l-2.2 2.2" />
    </template>
    <!-- 射手座 Sagittarius -->
    <template v-else>
      <path d="M5.5 18.5L18.5 5.5" />
      <path d="M12.5 5.5h6v6" />
      <path d="M8.5 11.5l4 4" />
    </template>
  </svg>
</template>

<script setup>
defineProps({
  name: { type: String, required: true },
  size: { type: Number, default: 20 },
});
</script>
