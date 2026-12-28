/**
 * 本地持久化层：管理外观设置、显示开关、倒数日/纪念日（含每年重复计算与同步日历）
 */
import { dateToKey, diffDays, formatDateKey, parseDateKey } from './calendarEngine.js';

const PREFS_KEY = 'cal_app_prefs_v2';
const COUNTDOWNS_KEY = 'cal_app_countdowns_v1';
const TOOL_INPUTS_KEY = 'cal_app_tool_inputs_v1';

// 默认外观与功能偏好
export const DEFAULT_PREFS = {
  theme: 'auto', // 'light' | 'dark' | 'auto'（默认跟随系统）
  palette: 'aurora', // 'aurora' | 'mint' | 'peach' | 'graphite'
  siteFont: 'system', // 'system' | 'wenkai' | 'noto-sans' | 'noto-serif'
  textSize: 'standard', // 'compact' | 'standard' | 'large'
  motion: 'standard', // 'standard' | 'reduced'
  pageTransition: 'float', // 'float'(微浮) | 'slide'(推移) | 'fade'(淡入) | 'blur'(柔焦)
  defaultRoute: 'calendar', // 默认启动视图：'calendar' | 'year' | 'festivals' | 'countdown' | 'time'
  weekStart: 1, // 1=周一起始, 0=周日起始
  swipeDirection: 'vertical', // 'horizontal'(左右滑) | 'vertical'(上下滑)
  showWeekNumber: true, // 是否在日历左侧显示年度周数
  showLunar: true,
  showSolarTerms: true,
  showHolidayBadge: true,
  showAlmanac: false, // 是否展示黄历宜忌（默认关闭，用户可按需开启）
  showPastFestivals: false, // 假期与节气页是否记住“显示全年”状态
  festivalTab: 'holidays', // 记住法定节假日或二十四节气标签
  yearMonthOrder: 'asc', // 年历月份的显示顺序
  // 月历背景数字水印微调参数（方便用户在设置中实时调校）
  watermarkEnabled: true,
  watermarkWeight: 500, // 字重 200~800
  watermarkOpacity: 10, // 透明度百分比 3~28
  watermarkSpacing: 6, // 字距 0~16 (对应 0.00em~0.16em)
  watermarkSize: 120, // 字号基准 px (80~180)
};

// 首次打开时倒数日列表默认为空，避免与系统自带法定元旦重复叠 Buff
function getInitialCountdowns() {
  return [];
}

/**
 * 读取用户偏好设置
 */
export function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : { ...DEFAULT_PREFS };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

/**
 * 保存部分偏好设置
 */
export function savePrefs(partial) {
  const next = { ...loadPrefs(), ...partial };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // 忽略无痕模式等存储异常
  }
  return next;
}

/**
 * 恢复默认偏好设置（保留用户倒数日数据）
 */
export function resetPrefs() {
  const next = { ...DEFAULT_PREFS };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // 忽略无痕模式等存储异常
  }
  return next;
}

/** 读取上次确认的工具输入，旧版本没有记录时由工具页给默认值。 */
export function loadToolInputs() {
  try {
    const data = JSON.parse(localStorage.getItem(TOOL_INPUTS_KEY));
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

/** 本地保存工具输入，留住其他工具已有的设置。 */
export function saveToolInputs(partial) {
  try {
    localStorage.setItem(TOOL_INPUTS_KEY, JSON.stringify({ ...loadToolInputs(), ...partial }));
  } catch {
    // 无痕模式或存储不可写时，仍可使用当前页面的值。
  }
}

/**
 * 读取全部倒数日/纪念日列表（自动清理早期遗留的 preset_newyear 示例项）
 */
export function loadCountdowns() {
  try {
    const raw = localStorage.getItem(COUNTDOWNS_KEY);
    if (!raw) {
      const init = getInitialCountdowns();
      saveCountdowns(init);
      return init;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cleaned = parsed.filter((item) => item && item.id !== 'preset_newyear');
    if (cleaned.length !== parsed.length) {
      saveCountdowns(cleaned);
    }
    return cleaned;
  } catch {
    return [];
  }
}

/**
 * 保存倒数日列表
 */
export function saveCountdowns(list) {
  try {
    localStorage.setItem(COUNTDOWNS_KEY, JSON.stringify(list));
  } catch {
    // 忽略存储异常
  }
}

/**
 * 新增一条倒数日/纪念日
 */
export function addCountdown({ title, dateKey, repeat = 'none', category = '重要', color = 'aurora', pinned = false }) {
  const list = loadCountdowns();
  const item = {
    id: `cd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: title.trim(),
    dateKey,
    repeat, // 'none' | 'yearly'
    category,
    color,
    pinned,
  };
  list.unshift(item);
  saveCountdowns(list);
  return item;
}

/**
 * 切换置顶状态
 */
export function toggleCountdownPin(id) {
  const list = loadCountdowns();
  const target = list.find((c) => c.id === id);
  if (target) {
    target.pinned = !target.pinned;
    saveCountdowns(list);
  }
}

/**
 * 删除倒数日
 */
export function deleteCountdown(id) {
  const next = loadCountdowns().filter((c) => c.id !== id);
  saveCountdowns(next);
}

/**
 * 计算单条倒数日相对 todayKey 的下一次目标日期与剩余天数
 */
export function resolveCountdownStatus(item, todayKey) {
  if (item.repeat === 'yearly') {
    const base = parseDateKey(item.dateKey);
    const today = parseDateKey(todayKey);
    const m = base.getMonth() + 1;
    const d = base.getDate();

    let candidateYear = today.getFullYear();
    let maxDay = new Date(candidateYear, m, 0).getDate();
    let targetKey = formatDateKey(candidateYear, m, Math.min(d, maxDay));

    if (targetKey < todayKey) {
      candidateYear += 1;
      maxDay = new Date(candidateYear, m, 0).getDate();
      targetKey = formatDateKey(candidateYear, m, Math.min(d, maxDay));
    }
    const days = diffDays(targetKey, todayKey);
    return { targetKey, days, isPast: false };
  }

  const days = diffDays(item.dateKey, todayKey);
  return {
    targetKey: item.dateKey,
    days,
    isPast: days < 0,
  };
}

/**
 * 判断某一天（YYYY-MM-DD）命中的倒数日/纪念日列表，用于日历格子角标与当日详情联动
 */
export function getCountdownsOnDate(dateKey, list = loadCountdowns()) {
  const target = parseDateKey(dateKey);
  const m = target.getMonth() + 1;
  const d = target.getDate();

  return list.filter((item) => {
    if (item.repeat === 'yearly') {
      const origin = parseDateKey(item.dateKey);
      return origin.getMonth() + 1 === m && origin.getDate() === d;
    }
    return item.dateKey === dateKey;
  });
}

/**
 * 导出设置、倒数日和已保存的工具输入。
 */
export function exportBackupJson() {
  return JSON.stringify(
    {
      version: 3,
      exportedAt: dateToKey(new Date()),
      prefs: loadPrefs(),
      countdowns: loadCountdowns(),
      toolInputs: loadToolInputs(),
    },
    null,
    2
  );
}

/**
 * 从 JSON 字符串恢复备份数据
 */
export function importBackupJson(jsonText) {
  const data = JSON.parse(jsonText);
  if (!data || typeof data !== 'object') throw new Error('无效的备份文件');
  if (data.prefs && typeof data.prefs === 'object') savePrefs(data.prefs);
  if (Array.isArray(data.countdowns)) saveCountdowns(data.countdowns);
  if (data.toolInputs && typeof data.toolInputs === 'object' && !Array.isArray(data.toolInputs)) {
    saveToolInputs(data.toolInputs);
  }
}
