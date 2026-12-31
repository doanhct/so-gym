// logic.js — Hàm thuần (không đụng DOM) để có thể kiểm thử bằng Node.
// Bao gồm: ngày tháng, BMR/TDEE (Mifflin-St Jeor), macro, volume, PR,
// gợi ý progressive overload, xuất CSV và kiểm tra file sao lưu.

/* ------------------------------------------------------------------ */
/* Số & định dạng                                                      */
/* ------------------------------------------------------------------ */

/** Chuyển chuỗi người dùng nhập (chấp nhận dấu phẩy thập phân) thành số, hoặc null. */
export function parseNum(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).trim().replace(/\s/g, '').replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Số an toàn (null/NaN -> 0). */
export const num = (v) => parseNum(v) ?? 0;

export const round = (n, d = 0) => {
  const p = 10 ** d;
  return Math.round((Number(n) + Number.EPSILON) * p) / p;
};

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

const nfCache = new Map();
/** Định dạng số kiểu Việt Nam: 12.345,5 */
export function fmtNum(n, maxDigits = 1) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '–';
  let nf = nfCache.get(maxDigits);
  if (!nf) {
    nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: maxDigits });
    nfCache.set(maxDigits, nf);
  }
  return nf.format(Number(n));
}

/* ------------------------------------------------------------------ */
/* Ngày tháng (dùng chuỗi YYYY-MM-DD theo giờ địa phương)               */
/* ------------------------------------------------------------------ */

export const WEEKDAY_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const WEEKDAY_LONG = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];

export function toISODate(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseISODate(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(s, n) {
  const d = parseISODate(s);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

/** Thứ hai đầu tuần của ngày s. */
export function startOfWeek(s) {
  const d = parseISODate(s);
  const offset = (d.getDay() + 6) % 7; // T2 = 0
  d.setDate(d.getDate() - offset);
  return toISODate(d);
}

export function daysBetween(a, b) {
  return Math.round((parseISODate(b) - parseISODate(a)) / 86400000);
}

export function fmtDateShort(s) {
  const d = parseISODate(s);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function fmtDateLong(s) {
  const d = parseISODate(s);
  return `${WEEKDAY_LONG[d.getDay()]}, ${fmtDateShort(s)}/${d.getFullYear()}`;
}

export function fmtDuration(ms) {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h ? `${h} giờ ${m} phút` : `${m} phút`;
}

export function fmtClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/* ------------------------------------------------------------------ */
/* BMR / TDEE / Macro                                                   */
/* ------------------------------------------------------------------ */

export const ACTIVITY_LEVELS = [
  { id: 'sedentary', label: 'Ít vận động (ngồi văn phòng)', factor: 1.2 },
  { id: 'light', label: 'Nhẹ (tập 1–3 buổi/tuần)', factor: 1.375 },
  { id: 'moderate', label: 'Vừa (tập 3–5 buổi/tuần)', factor: 1.55 },
  { id: 'active', label: 'Nhiều (tập 6–7 buổi/tuần)', factor: 1.725 },
  { id: 'very', label: 'Rất nhiều (VĐV / lao động nặng)', factor: 1.9 },
];

export const GOALS = [
  { id: 'cut', label: 'Siết', long: 'Siết mỡ (−20% calo)', kcalFactor: 0.8, proteinPerKg: 2.2, fatPct: 0.25 },
  { id: 'maintain', label: 'Giữ', long: 'Giữ cân', kcalFactor: 1.0, proteinPerKg: 1.8, fatPct: 0.27 },
  { id: 'bulk', label: 'Xả cơ', long: 'Xả cơ / tăng cơ (+10% calo)', kcalFactor: 1.1, proteinPerKg: 2.0, fatPct: 0.25 },
];

/** BMR theo Mifflin-St Jeor. weight kg, height cm, age năm. */
export function calcBMR({ sex, weight, height, age }) {
  const base = 10 * num(weight) + 6.25 * num(height) - 5 * num(age);
  return sex === 'female' ? base - 161 : base + 5;
}

export function activityFactor(id) {
  return (ACTIVITY_LEVELS.find((a) => a.id === id) || ACTIVITY_LEVELS[2]).factor;
}

export function goalById(id) {
  return GOALS.find((g) => g.id === id) || GOALS[1];
}

export function calcTDEE(profile) {
  return calcBMR(profile) * activityFactor(profile.activity);
}

/**
 * Tính mục tiêu hằng ngày.
 * - Calo = TDEE × hệ số mục tiêu.
 * - Protein = g/kg theo mục tiêu.
 * - Fat = % calo (tối thiểu 0,6 g/kg).
 * - Carb = phần calo còn lại.
 */
export function calcTargets(profile) {
  const bmr = calcBMR(profile);
  const tdee = bmr * activityFactor(profile.activity);
  const goal = goalById(profile.goal);
  const kcal = Math.round(tdee * goal.kcalFactor);
  const w = num(profile.weight);
  const protein = Math.round(w * goal.proteinPerKg);
  const fat = Math.max(Math.round((kcal * goal.fatPct) / 9), Math.round(w * 0.6));
  const carb = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, protein, carb, fat };
}

/** Calo suy ra từ macro (4/4/9). */
export const kcalFromMacros = (p, c, f) => Math.round(num(p) * 4 + num(c) * 4 + num(f) * 9);

/** Macro của một lượng thực phẩm (food tính trên 100 g). */
export function calcFoodMacros(food, grams) {
  const k = num(grams) / 100;
  return {
    kcal: Math.round(num(food.kcal) * k),
    p: round(num(food.p) * k, 1),
    c: round(num(food.c) * k, 1),
    f: round(num(food.f) * k, 1),
  };
}

export function sumMacros(items) {
  const t = { kcal: 0, p: 0, c: 0, f: 0 };
  for (const it of items || []) {
    t.kcal += num(it.kcal);
    t.p += num(it.p);
    t.c += num(it.c);
    t.f += num(it.f);
  }
  return { kcal: Math.round(t.kcal), p: round(t.p, 1), c: round(t.c, 1), f: round(t.f, 1) };
}

/* ------------------------------------------------------------------ */
/* Tập luyện: volume, PR, lịch sử, progressive overload                 */
/* ------------------------------------------------------------------ */

/** Volume một set = kg × reps, chỉ tính set đã hoàn thành. */
export function setVolume(set) {
  if (!set || !set.done) return 0;
  return num(set.weight) * num(set.reps);
}

export function entryVolume(entry) {
  return (entry?.sets || []).reduce((a, s) => a + setVolume(s), 0);
}

export function sessionVolume(session) {
  return round((session?.entries || []).reduce((a, e) => a + entryVolume(e), 0), 1);
}

export function sessionStats(session) {
  let setsDone = 0;
  let setsTotal = 0;
  let reps = 0;
  for (const e of session?.entries || []) {
    for (const s of e.sets || []) {
      setsTotal++;
      if (s.done) {
        setsDone++;
        reps += num(s.reps);
      }
    }
  }
  const durationMs = session?.startedAt
    ? (session.finishedAt || Date.now()) - session.startedAt
    : 0;
  return {
    volume: sessionVolume(session),
    setsDone,
    setsTotal,
    reps,
    exercises: (session?.entries || []).length,
    durationMs,
  };
}

/** Tổng volume theo tuần (T2–CN) cho `weeks` tuần gần nhất, tính đến tuần chứa `today`. */
export function weeklyVolume(sessions, weeks = 8, today = toISODate()) {
  const end = startOfWeek(today);
  const out = [];
  const map = new Map();
  for (let i = weeks - 1; i >= 0; i--) {
    const ws = addDays(end, -7 * i);
    const row = { weekStart: ws, volume: 0, sessions: 0 };
    out.push(row);
    map.set(ws, row);
  }
  for (const s of sessions || []) {
    const row = map.get(startOfWeek(s.date));
    if (!row) continue;
    const v = sessionVolume(s);
    row.volume = round(row.volume + v, 1);
    if (sessionStats(s).setsDone > 0) row.sessions++;
  }
  return out;
}

/** 1RM ước tính (Epley). */
export function e1rm(weight, reps) {
  const w = num(weight);
  const r = num(reps);
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return w;
  return round(w * (1 + r / 30), 1);
}

/** PR theo bài tập: tạ nặng nhất (kèm reps) và 1RM ước tính tốt nhất. */
export function personalRecords(sessions) {
  const map = new Map();
  const sorted = [...(sessions || [])].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  for (const s of sorted) {
    for (const en of s.entries || []) {
      for (const set of en.sets || []) {
        if (!set.done) continue;
        const w = num(set.weight);
        const r = num(set.reps);
        if (r <= 0) continue;
        let pr = map.get(en.exerciseId);
        if (!pr) {
          pr = {
            exerciseId: en.exerciseId,
            name: en.name,
            maxWeight: -1,
            maxWeightReps: 0,
            maxWeightDate: null,
            bestE1RM: 0,
            e1rmDate: null,
            totalSets: 0,
            totalVolume: 0,
          };
          map.set(en.exerciseId, pr);
        }
        pr.name = en.name || pr.name;
        pr.totalSets++;
        pr.totalVolume = round(pr.totalVolume + w * r, 1);
        if (w > pr.maxWeight || (w === pr.maxWeight && r > pr.maxWeightReps)) {
          pr.maxWeight = w;
          pr.maxWeightReps = r;
          pr.maxWeightDate = s.date;
        }
        const est = e1rm(w, r);
        if (est > pr.bestE1RM) {
          pr.bestE1RM = est;
          pr.e1rmDate = s.date;
        }
      }
    }
  }
  return [...map.values()];
}

/** Lịch sử theo buổi của 1 bài tập: set nặng nhất, e1RM, volume. */
export function exerciseHistory(sessions, exerciseId) {
  const out = [];
  for (const s of sessions || []) {
    const en = (s.entries || []).find((e) => e.exerciseId === exerciseId);
    if (!en) continue;
    const done = (en.sets || []).filter((x) => x.done && num(x.reps) > 0);
    if (!done.length) continue;
    let top = done[0];
    let best = 0;
    for (const x of done) {
      if (num(x.weight) > num(top.weight) || (num(x.weight) === num(top.weight) && num(x.reps) > num(top.reps))) top = x;
      best = Math.max(best, e1rm(x.weight, x.reps));
    }
    out.push({
      date: s.date,
      topWeight: num(top.weight),
      topReps: num(top.reps),
      e1rm: best,
      volume: round(entryVolume(en), 1),
    });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Buổi gần nhất (trước/bằng beforeDate, khác excludeId) có bài tập này với ít nhất 1 set hoàn thành. */
export function lastPerformance(sessions, exerciseId, beforeDate, excludeId) {
  let best = null;
  for (const s of sessions || []) {
    if (excludeId && s.id === excludeId) continue;
    if (beforeDate && s.date > beforeDate) continue;
    const en = (s.entries || []).find((e) => e.exerciseId === exerciseId);
    if (!en) continue;
    const sets = (en.sets || []).filter((x) => x.done && num(x.reps) > 0);
    if (!sets.length) continue;
    if (
      !best ||
      s.date > best.date ||
      (s.date === best.date && (s.startedAt || 0) > (best.startedAt || 0))
    ) {
      best = { date: s.date, sessionId: s.id, startedAt: s.startedAt, sets };
    }
  }
  return best;
}

export function parseRepRange(str) {
  if (str === null || str === undefined) return null;
  const m = String(str).match(/(\d+)\s*(?:[-–—]\s*(\d+))?/);
  if (!m) return null;
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : a;
  return { min: Math.min(a, b), max: Math.max(a, b) };
}

/**
 * Gợi ý progressive overload dựa trên buổi trước.
 * - Mọi set nặng nhất đạt đỉnh khoảng reps và RPE TB ≤ 9 → tăng tạ.
 * - Ngược lại → giữ tạ, cố thêm 1 rep.
 */
export function suggestOverload(lastSets, repTarget, increment = 2.5) {
  const sets = (lastSets || []).filter((s) => s.done !== false && num(s.reps) > 0);
  if (!sets.length) return null;
  const top = Math.max(...sets.map((s) => num(s.weight)));
  const working = sets.filter((s) => num(s.weight) === top);
  const repsArr = working.map((s) => num(s.reps));
  const minReps = Math.min(...repsArr);
  const range = parseRepRange(repTarget) || { min: minReps, max: Math.max(...repsArr) };
  const rpes = working.map((s) => num(s.rpe)).filter((x) => x > 0);
  const avgRpe = rpes.length ? rpes.reduce((a, b) => a + b, 0) / rpes.length : null;

  if (minReps >= range.max && (avgRpe === null || avgRpe <= 9)) {
    if (top <= 0) {
      return { type: 'reps', weight: 0, reps: minReps + 1, text: `Đủ reps — thử ${minReps + 1} reps hoặc thêm tạ` };
    }
    const inc = top < 20 ? Math.min(num(increment) || 2.5, 1) : num(increment) || 2.5;
    const w = round(top + inc, 2);
    return { type: 'up', weight: w, reps: range.min, text: `Tăng tạ: ${fmtNum(w, 2)} kg × ${range.min} reps` };
  }
  if (avgRpe !== null && avgRpe >= 9.5 && minReps < range.min) {
    return { type: 'hold', weight: top, reps: range.min, text: `Giữ ${fmtNum(top, 2)} kg, ưu tiên kỹ thuật` };
  }
  const target = clamp(minReps + 1, range.min, range.max);
  return { type: 'reps', weight: top, reps: target, text: `Giữ ${fmtNum(top, 2)} kg, cố đạt ${target} reps` };
}

/* ------------------------------------------------------------------ */
/* Cân nặng                                                            */
/* ------------------------------------------------------------------ */

export function weightTrend(weights, days, today = toISODate()) {
  const from = days ? addDays(today, -days + 1) : '0000-00-00';
  const list = [...(weights || [])]
    .filter((w) => w.date >= from && w.date <= today)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const first = list[0];
  const last = list[list.length - 1];
  return {
    list,
    latest: last ? last.kg : null,
    change: first && last ? round(last.kg - first.kg, 1) : null,
  };
}

/* ------------------------------------------------------------------ */
/* CSV                                                                 */
/* ------------------------------------------------------------------ */

export function csvCell(v) {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (/^[=+@\t\r]/.test(s)) s = `'${s}`; // chống CSV injection
  if (/[",\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export const CSV_HEADER = [
  'Ngày', 'Buổi tập', 'Bài tập', 'Set', 'Mức tạ (kg)', 'Reps', 'RPE', 'Tempo', 'Hoàn thành', 'Volume (kg)', 'Ghi chú',
];

export function sessionsToCSV(sessions) {
  const rows = [CSV_HEADER];
  const sorted = [...(sessions || [])].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  for (const s of sorted) {
    for (const en of s.entries || []) {
      (en.sets || []).forEach((set, i) => {
        rows.push([
          s.date,
          s.name,
          en.name,
          i + 1,
          parseNum(set.weight) ?? '',
          parseNum(set.reps) ?? '',
          parseNum(set.rpe) ?? '',
          set.tempo || '',
          set.done ? 'Có' : 'Không',
          setVolume(set),
          set.note || '',
        ]);
      });
    }
  }
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}

/* ------------------------------------------------------------------ */
/* Sao lưu (backup)                                                    */
/* ------------------------------------------------------------------ */

export const BACKUP_APP_ID = 'so-gym';
export const BACKUP_VERSION = 1;
export const STORE_KEYS = {
  exercises: 'id',
  templates: 'id',
  sessions: 'id',
  foods: 'id',
  foodLogs: 'id',
  weights: 'date',
};

export function buildBackup(data, settings, now = new Date()) {
  return {
    app: BACKUP_APP_ID,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    settings: settings || null,
    data,
  };
}

export function validateBackup(obj) {
  const errors = [];
  const counts = {};
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, errors: ['File không phải JSON hợp lệ.'], counts };
  }
  if (obj.app !== BACKUP_APP_ID) errors.push('File này không phải bản sao lưu của Sổ Gym.');
  if (typeof obj.version !== 'number' || obj.version > BACKUP_VERSION) {
    errors.push('Phiên bản file sao lưu không được hỗ trợ.');
  }
  if (!obj.data || typeof obj.data !== 'object') {
    errors.push('Thiếu phần dữ liệu (data).');
  } else {
    for (const [store, key] of Object.entries(STORE_KEYS)) {
      const arr = obj.data[store];
      if (arr === undefined) {
        counts[store] = 0;
        continue;
      }
      if (!Array.isArray(arr)) {
        errors.push(`Mục "${store}" phải là danh sách.`);
        continue;
      }
      const bad = arr.findIndex((r) => !r || typeof r !== 'object' || r[key] === undefined || r[key] === null || r[key] === '');
      if (bad !== -1) errors.push(`Mục "${store}" có bản ghi thiếu khoá "${key}" (vị trí ${bad + 1}).`);
      counts[store] = arr.length;
    }
  }
  return { ok: errors.length === 0, errors, counts };
}
