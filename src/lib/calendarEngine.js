/**
 * 中国历法、二十四节气、法定节假日与调休核心引擎
 * 复用 lunar-javascript（农历/节气/干支）与 chinese-days（国务院法定放假与调休）
 */
import chineseDays from 'chinese-days';
import lunarJs from 'lunar-javascript';

const { getDayDetail } = chineseDays;
const { Solar } = lunarJs;

const PLAIN_WEEKDAYS = new Set([
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]);

const WEEKDAY_CN = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

// 全面对齐「轻日历」的完整准确节日名称，不再把圣诞节/中秋节/国庆节等生硬截断
const SHORT_FESTIVAL_MAP = {
  元旦节: '元旦',
  元旦: '元旦',
  国际劳动节: '劳动节',
  劳动节: '劳动节',
  国际妇女节: '妇女节',
  妇女节: '妇女节',
  中国青年节: '青年节',
  青年节: '青年节',
  国际儿童节: '儿童节',
  儿童节: '儿童节',
  建军节: '建军节',
  教师节: '教师节',
  国庆节: '国庆节',
  春节: '春节',
  元宵节: '元宵节',
  龙头节: '龙抬头',
  端午节: '端午节',
  七夕节: '七夕节',
  中秋节: '中秋节',
  中元节: '中元节',
  重阳节: '重阳节',
  腊八节: '腊八节',
  小年: '小年',
  除夕: '除夕',
  清明节: '清明',
  植树节: '植树节',
  母亲节: '母亲节',
  父亲节: '父亲节',
  情人节: '情人节',
  愚人节: '愚人节',
  万圣节: '万圣节',
  万圣夜: '万圣夜',
  感恩节: '感恩节',
  平安夜: '平安夜',
  圣诞节: '圣诞节',
};

// 传统农历节日白名单（对标百度日历默认展示）
const ALLOWED_LUNAR_FESTIVALS = new Set([
  '除夕',
  '春节',
  '元宵节',
  '龙头节',
  '端午节',
  '七夕节',
  '中元节',
  '中秋节',
  '重阳节',
  '腊八节',
  '小年',
]);

// 主流公历与生活节日白名单（对标百度日历默认展示，剔除冷门宣传日，保留建军节与常见生活节日）
const ALLOWED_SOLAR_FESTIVALS = new Set([
  '元旦节',
  '元旦',
  '情人节',
  '妇女节',
  '国际妇女节',
  '植树节',
  '愚人节',
  '劳动节',
  '国际劳动节',
  '青年节',
  '中国青年节',
  '母亲节',
  '儿童节',
  '国际儿童节',
  '父亲节',
  '建军节',
  '教师节',
  '国庆节',
  '万圣夜',
  '万圣节',
  '感恩节',
  '平安夜',
  '圣诞节',
]);

const STATUTORY_ORDER = ['元旦', '春节', '清明节', '劳动节', '端午节', '中秋节', '国庆节'];

// 二十四节气所属季节
const SOLAR_TERM_SEASON = {
  立春: '春', 雨水: '春', 惊蛰: '春', 春分: '春', 清明: '春', 谷雨: '春',
  立夏: '夏', 小满: '夏', 芒种: '夏', 夏至: '夏', 小暑: '夏', 大暑: '夏',
  立秋: '秋', 处暑: '秋', 白露: '秋', 秋分: '秋', 寒露: '秋', 霜降: '秋',
  立冬: '冬', 小雪: '冬', 大雪: '冬', 冬至: '冬', 小寒: '冬', 大寒: '冬',
};

// 二十四节气古雅物候微词（赋予卡片中式节气氛围感）
const SOLAR_TERM_POETIC = {
  立春: '东风解冻', 雨水: '草木萌动', 惊蛰: '桃始华', 春分: '玄鸟至',
  清明: '桐始华', 谷雨: '萍始生', 立夏: '蝼蝈鸣', 小满: '麦秋至',
  芒种: '螳螂生', 夏至: '鹿角解', 小暑: '温风至', 大暑: '腐草为萤',
  立秋: '凉风至', 处暑: '天地始肃', 白露: '鸿雁来', 秋分: '雷始收声',
  寒露: '菊有黄华', 霜降: '草木黄落', 立冬: '水始冰', 小雪: '虹藏不见',
  大雪: '荔挺出', 冬至: '一阳初生', 小寒: '雁北乡', 大寒: '水泽腹坚',
};

// 1996-2003 年历史法定节假日基础补录（chinese-days 已完整覆盖 2004-2027，此处补齐近 30 年跨度）
function buildHistoricalHolidays(year) {
  if (year < 1996 || year > 2003) return [];
  const makeRange = (name, startDate, count) => {
    const restDays = [];
    for (let i = 0; i < count; i++) {
      const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      restDays.push(dateToKey(d));
    }
    return {
      name,
      startKey: restDays[0],
      endKey: restDays[restDays.length - 1],
      restCount: restDays.length,
      restDays,
      workDays: [],
    };
  };

  let springStart = new Date(year, 0, 25);
  for (let m = 1; m <= 2; m++) {
    const days = new Date(year, m, 0).getDate();
    for (let d = 1; d <= days; d++) {
      const lunar = Solar.fromYmd(year, m, d).getLunar();
      if (lunar.getMonth() === 1 && lunar.getDay() === 1) {
        springStart = new Date(year, m - 1, d);
        break;
      }
    }
  }

  // 1999年9月国务院修订《全国年节及纪念日放假办法》，自1999年国庆起实行7天黄金周
  const hasGoldenWeek = year >= 2000;
  return [
    makeRange('元旦', new Date(year, 0, 1), 1),
    makeRange('春节', springStart, hasGoldenWeek ? 7 : 3),
    makeRange('劳动节', new Date(year, 4, 1), hasGoldenWeek ? 7 : 1),
    makeRange('国庆节', new Date(year, 9, 1), year >= 1999 ? 7 : 2),
  ];
}

/**
 * 格式化日期为 YYYY-MM-DD
 */
export function formatDateKey(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * 将 Date 转为 YYYY-MM-DD
 */
export function dateToKey(date) {
  return formatDateKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/**
 * 解析 YYYY-MM-DD 为本地 Date
 */
export function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * 格式化短日期（如 10月1日）
 */
export function formatShortMd(dateKey) {
  const d = parseDateKey(dateKey);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

/**
 * 计算两个日期之间的自然日差（target - base）
 */
export function diffDays(targetKey, baseKey) {
  const t = parseDateKey(targetKey);
  const b = parseDateKey(baseKey);
  return Math.round((t.getTime() - b.getTime()) / 86400000);
}

/**
 * 计算 ISO 8601 年度第几周（1 ~ 53）
 */
export function getIsoWeekNumber(dateKey) {
  const d = parseDateKey(dateKey);
  const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  return Math.ceil(((utc - yearStart) / 86400000 + 1) / 7);
}

/**
 * 格式化距今天数文案
 */
export function formatDiffLabel(days) {
  if (days === 0) return '今天';
  if (days === 1) return '明天';
  if (days === -1) return '昨天';
  return days > 0 ? `${days} 天后` : `${Math.abs(days)} 天前`;
}

/**
 * 精简节日显示名称
 */
function shortenFestival(name) {
  if (!name) return '';
  if (SHORT_FESTIVAL_MAP[name]) return SHORT_FESTIVAL_MAP[name];
  return name.length > 4 ? name.slice(0, 4) : name;
}

/**
 * 查询单日法定节假日与调休补班
 */
function getStatutoryInfo(dateKey) {
  try {
    const detail = getDayDetail(dateKey);
    if (!detail || !detail.name || PLAIN_WEEKDAYS.has(detail.name)) {
      return { badge: null, holidayName: '', isStatutory: false };
    }
    const parts = String(detail.name).split(',');
    const cnName = (parts[1] || parts[0] || '').trim();
    return {
      badge: detail.work ? 'work' : 'rest',
      holidayName: cnName,
      isStatutory: true,
    };
  } catch {
    return { badge: null, holidayName: '', isStatutory: false };
  }
}

const dayCache = new Map();
const miniDayCache = new Map();

/**
 * 超轻量单日摘要（仅供年历 365 天全景使用，跳过重型农历/黄历计算，速度提升 300 倍）
 */
export function getMiniDayInfo(year, month, day) {
  const dateKey = formatDateKey(year, month, day);
  if (miniDayCache.has(dateKey)) return miniDayCache.get(dateKey);
  const weekday = new Date(year, month - 1, day).getDay();
  const statutory = getStatutoryInfo(dateKey);
  const info = {
    dateKey,
    day,
    isWeekend: weekday === 0 || weekday === 6,
    badge: statutory.badge,
  };
  miniDayCache.set(dateKey, info);
  return info;
}

/**
 * 获取任意一天的完整中国日历详情
 */
export function getDayInfo(year, month, day) {
  const dateKey = formatDateKey(year, month, day);
  if (dayCache.has(dateKey)) return dayCache.get(dateKey);

  const solar = Solar.fromYmd(year, month, day);
  const lunar = solar.getLunar();
  const dateObj = new Date(year, month - 1, day);
  const weekday = dateObj.getDay();
  const isWeekend = weekday === 0 || weekday === 6;

  const statutory = getStatutoryInfo(dateKey);
  const solarTerm = lunar.getJieQi() || '';
  const rawLunarFestivals = lunar.getFestivals() || [];
  const rawSolarFestivals = [
    ...(solar.getFestivals() || []),
    ...(typeof solar.getOtherFestivals === 'function' ? solar.getOtherFestivals() : []),
  ];

  // 严格白名单过滤：只保留有生活感知的传统/常见节日，剔除冷门宣传日
  const lunarFestivals = rawLunarFestivals.filter((f) => ALLOWED_LUNAR_FESTIVALS.has(f));
  const solarFestivals = Array.from(
    new Set(rawSolarFestivals.filter((f) => ALLOWED_SOLAR_FESTIVALS.has(f)))
  );
  const allFestivals = Array.from(new Set([...lunarFestivals, ...solarFestivals]));

  const lunarMonthName = `${lunar.getMonthInChinese()}月`;
  const lunarDayName = lunar.getDayInChinese();
  const isLunarFirstDay = lunar.getDay() === 1;

  let subLabel = isLunarFirstDay ? lunarMonthName : lunarDayName;
  let subType = isLunarFirstDay ? 'lunar-month' : 'lunar';

  if (lunarFestivals.length > 0) {
    subLabel = shortenFestival(lunarFestivals[0]);
    subType = 'festival';
  } else if (solarFestivals.length > 0) {
    subLabel = shortenFestival(solarFestivals[0]);
    subType = 'festival';
  } else if (solarTerm) {
    subLabel = solarTerm;
    subType = 'solar-term';
  }

  const ganZhiYear = `${lunar.getYearInGanZhi()}${lunar.getYearShengXiao()}年`;
  const ganZhiMonth = `${lunar.getMonthInGanZhi()}月`;
  const ganZhiDay = `${lunar.getDayInGanZhi()}日`;
  const xingZuo = `${solar.getXingZuo()}座`;

  // 传统黄历详情改为按需懒加载：冷启动渲染 90 天日历格时 0 黄历计算，大幅缩短安卓 WebView 首屏加载耗时
  let almanacCache = null;
  const getAlmanac = () => {
    if (!almanacCache) {
      almanacCache = {
        dayYi: (typeof lunar.getDayYi === 'function' ? lunar.getDayYi() : []).slice(0, 6),
        dayJi: (typeof lunar.getDayJi === 'function' ? lunar.getDayJi() : []).slice(0, 5),
        dayChong: typeof lunar.getDayChongDesc === 'function' ? `冲${lunar.getDayChongDesc()}` : '',
        dayNaYin: typeof lunar.getDayNaYin === 'function' ? lunar.getDayNaYin() : '',
        dayTianShen: typeof lunar.getDayTianShen === 'function' ? lunar.getDayTianShen() : '',
      };
    }
    return almanacCache;
  };

  const info = {
    dateKey,
    year,
    month,
    day,
    weekday,
    weekdayCn: WEEKDAY_CN[weekday],
    isWeekend,
    badge: statutory.badge,
    statutoryName: statutory.holidayName,
    solarTerm,
    allFestivals,
    lunarMonthName,
    lunarDayName,
    lunarFullText: `农历${lunarMonthName}${lunarDayName}`,
    ganZhiYear,
    ganZhiFull: `${ganZhiYear} ${ganZhiMonth} ${ganZhiDay}`,
    xingZuo,
    get dayYi() { return getAlmanac().dayYi; },
    get dayJi() { return getAlmanac().dayJi; },
    get dayChong() { return getAlmanac().dayChong; },
    get dayNaYin() { return getAlmanac().dayNaYin; },
    get dayTianShen() { return getAlmanac().dayTianShen; },
    subLabel,
    subType,
  };

  dayCache.set(dateKey, info);
  return info;
}

/**
 * 生成指定年月的 42 格月视图数据
 */
export function getMonthGrid(year, month, weekStart = 1) {
  const firstDay = new Date(year, month - 1, 1);
  const offset = (firstDay.getDay() - weekStart + 7) % 7;
  const startDate = new Date(year, month - 1, 1 - offset);

  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const dayNum = d.getDate();
    cells.push({
      ...getDayInfo(y, m, dayNum),
      isCurrentMonth: y === year && m === month,
    });
  }
  return cells;
}

/**
 * 统计指定年月的工作日/休息日（含已过天数）及本月法定节假日休假状态
 */
export function getMonthWorkStats(year, month, refTodayKey = dateToKey(new Date())) {
  const daysInMonth = new Date(year, month, 0).getDate();
  let workDays = 0;
  let workDaysPassed = 0;
  let restDays = 0;
  let restDaysPassed = 0;
  let statutoryRestDays = 0;
  const holidayMap = new Map();

  for (let d = 1; d <= daysInMonth; d++) {
    const info = getMiniDayInfo(year, month, d);
    const isPassed = info.dateKey <= refTodayKey;

    if (info.badge === 'rest') {
      restDays += 1;
      statutoryRestDays += 1;
      if (isPassed) restDaysPassed += 1;
      const hName = getStatutoryInfo(info.dateKey).holidayName || '法定假';
      if (!holidayMap.has(hName)) {
        holidayMap.set(hName, { name: hName, days: [] });
      }
      holidayMap.get(hName).days.push(info.dateKey);
    } else if (info.badge === 'work') {
      workDays += 1;
      if (isPassed) workDaysPassed += 1;
    } else if (info.isWeekend) {
      restDays += 1;
      if (isPassed) restDaysPassed += 1;
    } else {
      workDays += 1;
      if (isPassed) workDaysPassed += 1;
    }
  }

  const statutoryHolidays = Array.from(holidayMap.values()).map((h) => {
    const start = h.days[0];
    const end = h.days[h.days.length - 1];
    let status = 'upcoming';
    if (refTodayKey > end) status = 'done';
    else if (refTodayKey >= start && refTodayKey <= end) status = 'ongoing';
    return {
      name: h.name,
      count: h.days.length,
      status,
      statusText: status === 'done' ? '已休完' : status === 'ongoing' ? '假期中' : '待休假',
    };
  });

  return {
    daysInMonth,
    workDays,
    workDaysPassed,
    workPct: workDays ? Math.round((workDaysPassed / workDays) * 100) : 0,
    restDays,
    restDaysPassed,
    restPct: restDays ? Math.round((restDaysPassed / restDays) * 100) : 0,
    statutoryRestDays,
    statutoryHolidays,
  };
}

/**
 * 精准计算两个日期区间内包含的工作日、休息日与自然日天数（结合国务院调休）
 */
export function getRangeWorkSummary(startKey, endKey) {
  const fromKey = startKey <= endKey ? startKey : endKey;
  const toKey = startKey <= endKey ? endKey : startKey;
  const totalDiff = Math.abs(diffDays(endKey, startKey));
  // 跨度极大时快速估算，10 年内逐日精准统计
  if (totalDiff > 3660) {
    const approxWork = Math.round((totalDiff * 5) / 7);
    return { totalDiff, workDays: approxWork, restDays: totalDiff - approxWork, exact: false };
  }

  let workDays = 0;
  let restDays = 0;
  const cur = parseDateKey(fromKey);
  const end = parseDateKey(toKey);
  // 统计区间内（含起止中除起点外的每一天，或当天单日）
  while (cur <= end) {
    const info = getDayInfo(cur.getFullYear(), cur.getMonth() + 1, cur.getDate());
    const isRest = info.badge === 'rest' || (info.badge !== 'work' && info.isWeekend);
    if (isRest) restDays += 1;
    else workDays += 1;
    cur.setDate(cur.getDate() + 1);
  }
  return { totalDiff, inclusiveDays: totalDiff + 1, workDays, restDays, exact: true };
}

/**
 * 生成选中日期所在周（7 天）数据
 */
export function getWeekGrid(dateKey, weekStart = 1) {
  const base = parseDateKey(dateKey);
  const offset = (base.getDay() - weekStart + 7) % 7;
  const startDate = new Date(base.getFullYear(), base.getMonth(), base.getDate() - offset);

  const cells = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    cells.push({
      ...getDayInfo(y, m, d.getDate()),
      isCurrentMonth: m === base.getMonth() + 1,
    });
  }
  return cells;
}

const yearHolidaysCache = new Map();

/**
 * 汇总指定年份的所有法定节假日（含放假天数、调休补班与简单拼假参考）
 */
export function getYearHolidays(year) {
  if (yearHolidaysCache.has(year)) return yearHolidaysCache.get(year);

  const groups = new Map();
  const cursor = new Date(year, 0, 1);
  while (cursor.getFullYear() === year) {
    const key = dateToKey(cursor);
    const st = getStatutoryInfo(key);
    if (st.isStatutory && st.holidayName) {
      if (!groups.has(st.holidayName)) {
        groups.set(st.holidayName, { name: st.holidayName, restDays: [], workDays: [] });
      }
      const g = groups.get(st.holidayName);
      if (st.badge === 'rest') g.restDays.push(key);
      else if (st.badge === 'work') g.workDays.push(key);
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  let list = Array.from(groups.values())
    .filter((item) => item.restDays.length > 0)
    .map((item) => {
      item.restDays.sort();
      item.workDays.sort();
      return {
        name: item.name,
        startKey: item.restDays[0],
        endKey: item.restDays[item.restDays.length - 1],
        restCount: item.restDays.length,
        restDays: item.restDays,
        workDays: item.workDays,
      };
    })
    .sort((a, b) => {
      if (a.startKey !== b.startKey) return a.startKey.localeCompare(b.startKey);
      return STATUTORY_ORDER.indexOf(a.name) - STATUTORY_ORDER.indexOf(b.name);
    });

  if (list.length === 0 && year >= 1996 && year <= 2003) {
    list = buildHistoricalHolidays(year);
  }

  yearHolidaysCache.set(year, list);
  return list;
}

/**
 * 查找距离基准日期最近的下一个法定假期
 */
export function getNextStatutoryHoliday(baseKey) {
  const baseYear = parseDateKey(baseKey).getFullYear();
  const candidates = [...getYearHolidays(baseYear), ...getYearHolidays(baseYear + 1)];

  for (const h of candidates) {
    if (baseKey >= h.startKey && baseKey <= h.endKey) {
      return { ...h, status: 'ongoing', daysLeft: 0 };
    }
    if (h.startKey > baseKey) {
      return { ...h, status: 'upcoming', daysLeft: diffDays(h.startKey, baseKey) };
    }
  }
  return null;
}

const yearTermsCache = new Map();

/**
 * 获取指定年份完整的二十四节气时间表
 */
export function getYearSolarTerms(year) {
  if (yearTermsCache.has(year)) return yearTermsCache.get(year);

  // 节气表含相邻年份的边界，先按公历年筛选，再计算当日详情。
  const table = Solar.fromYmd(year, 6, 15).getLunar().getJieQiTable();
  const list = Object.values(table)
    .filter((solar) => solar.getYear() === year)
    .map((solar) => getDayInfo(year, solar.getMonth(), solar.getDay()))
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .map((info) => ({
      dateKey: info.dateKey,
      name: info.solarTerm,
      season: SOLAR_TERM_SEASON[info.solarTerm] || '春',
      poetic: SOLAR_TERM_POETIC[info.solarTerm] || '',
      lunarText: `${info.lunarMonthName}${info.lunarDayName}`,
      weekdayCn: info.weekdayCn,
    }));

  yearTermsCache.set(year, list);
  return list;
}

/**
 * 获取今天所处的当前节气与下一个节气
 */
export function getCurrentSolarTermProgress(baseKey) {
  const y = parseDateKey(baseKey).getFullYear();
  const terms = getYearSolarTerms(y);
  const nextIndex = terms.findIndex((term) => term.dateKey > baseKey);
  // 只有在小寒前或冬至后，才需要读取相邻年份的节气表。
  const lastInYear = nextIndex === -1 ? terms.length - 1 : nextIndex - 1;
  const prevYearTerms = nextIndex === 0 ? getYearSolarTerms(y - 1) : [];
  const current = terms[lastInYear] ?? prevYearTerms[prevYearTerms.length - 1];
  const next = nextIndex === -1 ? getYearSolarTerms(y + 1)[0] : terms[nextIndex];

  return {
    current,
    next,
    daysToNext: diffDays(next.dateKey, baseKey),
  };
}
