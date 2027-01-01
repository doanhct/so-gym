// logic.js — Hàm thuần (không đụng DOM) chứa toàn bộ công thức PT HFI & ĐH Y khoa Phạm Ngọc Thạch:
// - Sinh trắc (BMI, LBM, FM, FFMI), BMR (Katch-McArdle & Mifflin-St Jeor), TDEE (4 công thức: NEAT+EAT & PAL=LF+EF)
// - Giới hạn thâm hụt an toàn (50 kcal/kg mỡ), phân tích mô 80/20, dự báo lộ trình đạt % mỡ & FFMI, Diet Break 2 tuần
// - Công thức Dinh dưỡng lâm sàng ĐH Y khoa PNT (Mang thai, Cho con bú, Bệnh lý người trưởng thành)
// - Thực đơn quy đổi ĐH Y khoa PNT (13 bước tính đơn vị chuyển đổi cho 8 nhóm thực phẩm)
// - Tập luyện: Tính REP theo RPE & %1RM, RIR = 10 - RPE, volume, PR, e1RM, progressive overload, CSV & backup.

/* ------------------------------------------------------------------ */
/* Số & định dạng                                                      */
/* ------------------------------------------------------------------ */

export function parseNum(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).trim().replace(/\s/g, '').replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export const num = (v) => parseNum(v) ?? 0;

export const round = (n, d = 0) => {
  const p = 10 ** d;
  return Math.round((Number(n) + Number.EPSILON) * p) / p;
};

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

const nfCache = new Map();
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
/* Ngày tháng (YYYY-MM-DD theo giờ địa phương)                         */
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

export function startOfWeek(s) {
  const d = parseISODate(s);
  const offset = (d.getDay() + 6) % 7;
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
/* Sinh trắc, BMR/TDEE cơ bản & HFI (Sheet 1 & 2)                      */
/* ------------------------------------------------------------------ */

export const ACTIVITY_LEVELS = [
  { id: 'sedentary', label: 'Ít vận động (ngồi văn phòng)', factor: 1.2 },
  { id: 'light', label: 'Nhẹ (tập 1–3 buổi/tuần)', factor: 1.375 },
  { id: 'moderate', label: 'Vừa (tập 3–5 buổi/tuần)', factor: 1.55 },
  { id: 'active', label: 'Nhiều (tập 6–7 buổi/tuần)', factor: 1.725 },
  { id: 'very', label: 'Rất nhiều (VĐV / lao động nặng)', factor: 1.9 },
];

export const GOALS = [
  { id: 'cut', label: 'Giảm mỡ & tăng cơ', short: 'Siết', kcalFactor: 0.8, proteinPerKg: 2.0, fatPct: 25 },
  { id: 'maintain', label: 'Giữ cân', short: 'Giữ', kcalFactor: 1.0, proteinPerKg: 1.8, fatPct: 25 },
  { id: 'bulk', label: 'Tăng cân & tăng cơ', short: 'Xả cơ', kcalFactor: 1.1, proteinPerKg: 1.8, fatPct: 22 },
];

/** Chỉ số lối sống LF (Sheet 1 & 2). */
export const LF_LEVELS = [
  { value: 0.6, label: '0,6 · Ít vận động (< 5.000 bước/ngày)' },
  { value: 0.7, label: '0,7 · Khoảng 7.000 bước/ngày' },
  { value: 0.8, label: '0,8 · Đi lại nhẹ (~10.000 bước/ngày)' },
  { value: 0.9, label: '0,9 · Hoạt động nhiều (~15.000 bước/ngày)' },
  { value: 1.0, label: '1,0 · Lao động chân tay (≥ 20.000 bước)' },
];

/** Chỉ số tập luyện EF (Sheet 1 & 2). */
export const EF_LEVELS = [
  { value: 0.55, label: '0,55 · Không tập luyện' },
  { value: 0.65, label: '0,65 · Tập nhẹ / thể thao 1–2 buổi/tuần' },
  { value: 0.75, label: '0,75 · Kháng lực 3–5 buổi/tuần (nỗ lực 7/10)' },
  { value: 0.85, label: '0,85 · Kháng lực 5+ buổi/tuần (nỗ lực 9/10)' },
  { value: 0.95, label: '0,95 · Vận động viên chuyên nghiệp' },
];

/** Mô hình tốc độ tăng cơ tự nhiên Lyle McDonald (Sheet 2). */
export const LYLE_MCDONALD = [
  { year: 1, title: 'Năm 1 – Tân binh (Newbie)', male: '9–11 kg/năm', female: '4–5,5 kg/năm', maleAvg: 10, femaleAvg: 4.8, rate: '1–1,5% BW/tháng' },
  { year: 2, title: 'Năm 2 – Trung cấp (Intermediate)', male: '4,5–5,5 kg/năm', female: '2,2–3 kg/năm', maleAvg: 5, femaleAvg: 2.6, rate: '0,5% BW/tháng' },
  { year: 3, title: 'Năm 3 – Cận cao cấp', male: '2,2–3 kg/năm', female: '1–1,5 kg/năm', maleAvg: 2.6, femaleAvg: 1.25, rate: '0,25% BW/tháng' },
  { year: 4, title: 'Năm 4+ – Cao cấp (Advanced)', male: '1–1,5 kg/năm', female: '0,5–0,8 kg/năm', maleAvg: 1.2, femaleAvg: 0.65, rate: 'Rất chậm' },
];

export const TDEE_METHODS = [
  { id: 'additive_bf', label: 'BMR (có % mỡ) + NEAT + EAT (Khuyên dùng)' },
  { id: 'pal_bf', label: 'BMR (có % mỡ) × PAL (LF + EF)' },
  { id: 'additive_nobf', label: 'BMR (Mifflin) + NEAT + EAT' },
  { id: 'pal_nobf', label: 'BMR (Mifflin) × PAL (LF + EF)' },
];

export function calcBMI(weight, heightCm) {
  const h = num(heightCm) / 100;
  return h > 0 ? round(num(weight) / (h * h), 2) : 0;
}

export function calcBodyComp(weight, heightCm, bodyFatPct) {
  const w = num(weight);
  const h = num(heightCm) / 100;
  const bf = clamp(num(bodyFatPct), 0, 75);
  const fm = round(w * (bf / 100), 2);
  const lbm = round(w - fm, 2);
  const bmi = h > 0 ? round(w / (h * h), 2) : 0;
  const ffmi = h > 0 ? round(lbm / (h * h), 2) : 0;
  return { bmi, lbm, fm, ffmi };
}

/** BMR theo Mifflin-St Jeor (không cần % mỡ). */
export function calcBMR({ sex, weight, height, age }) {
  const base = 10 * num(weight) + 6.25 * num(height) - 5 * num(age);
  return sex === 'female' ? base - 161 : base + 5;
}

/** BMR theo Katch-McArdle (có % mỡ, dựa trên LBM). */
export function calcBMRKatch(lbm) {
  return 370 + 21.6 * num(lbm);
}

export function activityFactor(id) {
  return (ACTIVITY_LEVELS.find((a) => a.id === id) || ACTIVITY_LEVELS[2]).factor;
}

export function goalById(id) {
  return GOALS.find((g) => g.id === id) || GOALS[0];
}

export function calcTDEE(profile) {
  return calcBMR(profile) * activityFactor(profile.activity);
}

/**
 * Bảng tính tổng hợp HFI & lực sĩ Duy Tùng (Sheet 1 & Sheet 2).
 */
export function calcHFIPlan(p) {
  const weight = num(p.weight);
  const height = num(p.height);
  const age = num(p.age);
  const sex = p.sex || 'male';
  const bodyFat = p.bodyFat !== null && p.bodyFat !== undefined && p.bodyFat !== '' ? clamp(num(p.bodyFat), 3, 70) : null;
  const hasBF = bodyFat !== null && bodyFat > 0;
  const hM = height / 100;

  const comp = hasBF ? calcBodyComp(weight, height, bodyFat) : { bmi: calcBMI(weight, height), lbm: null, fm: null, ffmi: null };
  const bmrMifflin = calcBMR({ sex, weight, height, age });
  const bmrKatch = hasBF ? calcBMRKatch(comp.lbm) : null;

  const steps = Math.max(0, num(p.steps ?? 6000));
  const kcalPerStep = num(p.kcalPerStep ?? (weight > 80 ? 0.045 : weight >= 75 ? 0.04 : 0.03));
  const sessionsPerWeek = Math.max(0, num(p.sessionsPerWeek ?? 4));
  const kcalPerSession = Math.max(0, num(p.kcalPerSession ?? 250));
  const lf = num(p.lf ?? 0.7);
  const ef = num(p.ef ?? 0.75);
  const pal = round(lf + ef, 2);

  const neat = steps * kcalPerStep;
  const eat = (sessionsPerWeek * kcalPerSession) / 7;

  const tdees = {
    additive_bf: hasBF ? bmrKatch + neat + eat : bmrMifflin + neat + eat,
    additive_nobf: bmrMifflin + neat + eat,
    pal_bf: hasBF ? bmrKatch * pal : bmrMifflin * pal,
    pal_nobf: bmrMifflin * pal,
  };

  let method = p.tdeeMethod || (hasBF ? 'pal_bf' : 'pal_nobf');
  if (!hasBF && method.endsWith('_bf')) method = method.replace('_bf', '_nobf');
  const selectedTDEE = tdees[method] || tdees.pal_nobf;

  const goal = p.goal || 'cut';
  const lossRatePct = clamp(num(p.lossRatePct ?? 0.5), 0.1, 1.5);
  const targetBF = clamp(num(p.targetBF ?? (sex === 'female' ? 20 : 12)), 5, 50);
  const targetFFMI = clamp(num(p.targetFFMI ?? (sex === 'female' ? 18 : 22)), 13, 28);
  const muscleGainPerYear = clamp(num(p.muscleGainPerYear ?? (sex === 'female' ? 3 : 5)), 0.5, 15);
  const proteinPerKg = clamp(num(p.proteinPerKg ?? 1.8), 0.8, 3.5);
  const fatPct = clamp(num(p.fatPct ?? 25), 15, 50);

  // Giới hạn thâm hụt năng lượng an toàn (50 kcal / 1 kg mỡ; khuyến nghị 80% = 40 kcal / kg mỡ)
  const maxDeficit = hasBF ? round(comp.fm * 50, 0) : null;
  const recMaxDeficit = maxDeficit !== null ? round(maxDeficit * 0.8, 0) : null;

  // Giảm cân & phân tích mô 80% mỡ / 20% cơ
  const kgLossPerWeek = goal === 'cut' ? weight * (lossRatePct / 100) : 0;
  const weeklyDeficit7700 = kgLossPerWeek * 7700;
  const dailyDeficitRaw = weeklyDeficit7700 / 7;
  const dailyDeficitRec = dailyDeficitRaw * 0.8; // Sheet 1 G33: 80% khuyến nghị

  const fatLossKgWeek = kgLossPerWeek * 0.8;
  const lipidLossKgWeek = fatLossKgWeek * 0.85;
  const lipidKcalWeek = lipidLossKgWeek * 9000;
  const muscleLossKgWeek = kgLossPerWeek * 0.2;
  const protLossKgWeek = muscleLossKgWeek * 0.25;
  const protKcalWeek = protLossKgWeek * 4000;
  const dailyDeficitTissue = (lipidKcalWeek + protKcalWeek) / 7; // Cách 2 (Sheet 2)

  // Dự báo đạt % mỡ & FFMI mục tiêu (Sheet 1 G40..G62)
  let physique = null;
  if (hasBF && hM > 0) {
    const needLoseBF = bodyFat > targetBF;
    const denom = Math.max(1, 80 - targetBF);
    const weightAtTargetBF = needLoseBF ? weight - weight * ((bodyFat - targetBF) / denom) : weight;
    const totalLossToTargetBF = Math.max(0, weight - weightAtTargetBF);
    const fatToLoseKg = needLoseBF ? 0.8 * weight * ((bodyFat - targetBF) / denom) : 0;
    const weeksToTargetBF = kgLossPerWeek > 0 ? totalLossToTargetBF / kgLossPerWeek : 0;
    const lbmAtTargetBF = weightAtTargetBF * ((100 - targetBF) / 100);
    const ffmiAtTargetBF = lbmAtTargetBF / (hM * hM);
    const lbmAtTargetFFMI = targetFFMI * (hM * hM);
    const muscleNeededKg = Math.max(0, lbmAtTargetFFMI - lbmAtTargetBF);
    const muscleKgPerWeek = (muscleGainPerYear / 12) / 4;
    const weeksToTargetFFMI = muscleKgPerWeek > 0 ? muscleNeededKg / muscleKgPerWeek : 0;
    physique = {
      fatToLoseKg: round(fatToLoseKg, 2),
      weightAtTargetBF: round(weightAtTargetBF, 1),
      totalLossToTargetBF: round(totalLossToTargetBF, 1),
      weeksToTargetBF: round(weeksToTargetBF, 1),
      lbmAtTargetBF: round(lbmAtTargetBF, 1),
      ffmiAtTargetBF: round(ffmiAtTargetBF, 2),
      lbmAtTargetFFMI: round(lbmAtTargetFFMI, 1),
      muscleNeededKg: round(muscleNeededKg, 1),
      weeksToTargetFFMI: round(weeksToTargetFFMI, 1),
      totalWeeks: round(weeksToTargetBF + weeksToTargetFFMI, 1),
    };
  }

  // Tăng cân & tăng cơ (Sheet 1 G66..G81)
  const muscleKgPerMonth = muscleGainPerYear / 12;
  const muscleKgPerWeek = muscleKgPerMonth / 4;
  const kcalGainPerMonth = muscleKgPerMonth * 4000;
  const dailySurplus = goal === 'bulk' ? kcalGainPerMonth / 28 : 0;

  let caloIn = selectedTDEE;
  if (goal === 'cut') caloIn = Math.max(1000, selectedTDEE - dailyDeficitRec);
  else if (goal === 'bulk') caloIn = selectedTDEE + dailySurplus;

  const proteinG = Math.round(proteinPerKg * weight);
  const fatKcal = caloIn * (fatPct / 100);
  const fatG = Math.round(fatKcal / 9);
  const carbKcal = Math.max(0, caloIn - proteinG * 4 - fatG * 9);
  const carbG = Math.round(carbKcal / 4);
  const fiberG = Math.max(25, Math.round((caloIn / 1000) * 14));

  return {
    ...comp,
    hasBF,
    bmrKatch: bmrKatch !== null ? Math.round(bmrKatch) : null,
    bmrMifflin: Math.round(bmrMifflin),
    bmr: Math.round(hasBF ? bmrKatch : bmrMifflin),
    neat: Math.round(neat),
    eat: Math.round(eat),
    pal,
    tdees: {
      additive_bf: Math.round(tdees.additive_bf),
      additive_nobf: Math.round(tdees.additive_nobf),
      pal_bf: Math.round(tdees.pal_bf),
      pal_nobf: Math.round(tdees.pal_nobf),
    },
    tdeeMethod: method,
    tdee: Math.round(selectedTDEE),
    maxDeficit,
    recMaxDeficit,
    overDeficitLimit: goal === 'cut' && recMaxDeficit !== null && dailyDeficitRec > recMaxDeficit,
    cut: {
      kgPerWeek: round(kgLossPerWeek, 2),
      dailyDeficitRaw: Math.round(dailyDeficitRaw),
      dailyDeficitRec: Math.round(dailyDeficitRec),
      dailyDeficitTissue: Math.round(dailyDeficitTissue),
      fatLossKgWeek: round(fatLossKgWeek, 2),
      muscleLossKgWeek: round(muscleLossKgWeek, 3),
    },
    bulk: {
      muscleKgPerMonth: round(muscleKgPerMonth, 2),
      muscleKgPerWeek: round(muscleKgPerWeek, 3),
      dailySurplus: Math.round(dailySurplus),
      surplusWarning: dailySurplus > 300,
    },
    physique,
    kcal: Math.round(caloIn),
    protein: proteinG,
    carb: carbG,
    fat: fatG,
    fiber: fiberG,
    macroPct: {
      protein: caloIn > 0 ? round(((proteinG * 4) / caloIn) * 100, 1) : 0,
      carb: caloIn > 0 ? round(((carbG * 4) / caloIn) * 100, 1) : 0,
      fat: caloIn > 0 ? round(((fatG * 9) / caloIn) * 100, 1) : 0,
    },
  };
}

/**
 * Lộ trình giảm cân có giai đoạn duy trì (Diet Break 2 tuần) — Sheet 1 & Sheet 2.
 */
export function calcDietBreakRoadmap({ weight, targetWeight, phases }) {
  const defaultPhases = [
    { pct: 10, rate: 1.0, maintWeeks: 2 },
    { pct: 5, rate: 1.0, maintWeeks: 2 },
    { pct: 10, rate: 0.5, maintWeeks: 0 },
  ];
  const list = phases && phases.length ? phases : defaultPhases;
  let cur = num(weight);
  const goalW = num(targetWeight);
  let totalWeeks = 0;
  const out = [];
  list.forEach((ph, i) => {
    const pct = clamp(num(ph.pct), 0, 25);
    const rate = clamp(num(ph.rate), 0.1, 1.5);
    const maintWeeks = Math.max(0, num(ph.maintWeeks ?? 2));
    if (pct <= 0) return;
    const kgLose = cur * (pct / 100);
    const kgPerWeek = cur * (rate / 100);
    const weeks = kgPerWeek > 0 ? kgLose / kgPerWeek : 0;
    const endWeight = cur - kgLose;
    totalWeeks += weeks + maintWeeks;
    out.push({
      stage: i + 1,
      startWeight: round(cur, 1),
      pct,
      rate,
      kgLose: round(kgLose, 2),
      kgPerWeek: round(kgPerWeek, 2),
      weeks: round(weeks, 1),
      endWeight: round(endWeight, 1),
      diffToGoal: goalW > 0 ? round(endWeight - goalW, 1) : null,
      maintWeeks,
    });
    cur = endWeight;
  });
  return {
    stages: out,
    finalWeight: round(cur, 1),
    totalLoss: round(num(weight) - cur, 1),
    totalWeeks: round(totalWeeks, 1),
  };
}

/** Tính mục tiêu nhanh (tương thích v1, tự động dùng HFI nếu hồ sơ có thông số HFI). */
export function calcTargets(profile) {
  if (profile && (profile.tdeeMethod || profile.bodyFat || profile.steps !== undefined)) {
    const r = calcHFIPlan(profile);
    return { bmr: r.bmr, tdee: r.tdee, kcal: r.kcal, protein: r.protein, carb: r.carb, fat: r.fat, fiber: r.fiber };
  }
  const bmr = calcBMR(profile);
  const tdee = bmr * activityFactor(profile.activity);
  const goal = goalById(profile.goal);
  const kcal = Math.round(tdee * goal.kcalFactor);
  const w = num(profile.weight);
  const protein = Math.round(w * goal.proteinPerKg);
  const fat = Math.max(Math.round((kcal * (goal.fatPct / 100)) / 9), Math.round(w * 0.6));
  const carb = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const fiber = Math.max(25, Math.round((kcal / 1000) * 14));
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, protein, carb, fat, fiber };
}

export const kcalFromMacros = (p, c, f) => Math.round(num(p) * 4 + num(c) * 4 + num(f) * 9);

/** Macro của 1 thực phẩm: hỗ trợ cả đơn vị 100 g lẫn 1 phần/bát (`unit === 'serving'`). */
export function calcFoodMacros(food, amount) {
  const k = food?.unit === 'serving' ? num(amount) : num(amount) / 100;
  return {
    kcal: Math.round(num(food.kcal) * k),
    p: round(num(food.p) * k, 1),
    c: round(num(food.c) * k, 1),
    f: round(num(food.f) * k, 1),
    fiber: round(num(food.fiber) * k, 1),
  };
}

export function sumMacros(items) {
  const t = { kcal: 0, p: 0, c: 0, f: 0, fiber: 0 };
  for (const it of items || []) {
    t.kcal += num(it.kcal);
    t.p += num(it.p);
    t.c += num(it.c);
    t.f += num(it.f);
    t.fiber += num(it.fiber);
  }
  return { kcal: Math.round(t.kcal), p: round(t.p, 1), c: round(t.c, 1), f: round(t.f, 1), fiber: round(t.fiber, 1) };
}

/* ------------------------------------------------------------------ */
/* Dinh dưỡng lâm sàng ĐH Y khoa Phạm Ngọc Thạch (Sheets 15–18)        */
/* ------------------------------------------------------------------ */

export const PNT_BEE_TABLE = [
  { id: '1-2', label: '1–2 tuổi', male: 61.0, female: 59.7 },
  { id: '3-5', label: '3–5 tuổi', male: 54.8, female: 52.2 },
  { id: '6-7', label: '6–7 tuổi', male: 44.3, female: 41.9 },
  { id: '8-9', label: '8–9 tuổi', male: 40.8, female: 38.3 },
  { id: '10-11', label: '10–11 tuổi', male: 37.4, female: 34.8 },
  { id: '12-14', label: '12–14 tuổi', male: 31.0, female: 29.6 },
  { id: '15-19', label: '15–19 tuổi', male: 27.0, female: 25.3 },
  { id: '20-29', label: '20–29 tuổi', male: 24.0, female: 22.1 },
  { id: '30-49', label: '30–49 tuổi', male: 22.3, female: 21.7 },
  { id: '50-69', label: '50–69 tuổi', male: 21.5, female: 20.7 },
  { id: '>=70', label: '≥ 70 tuổi', male: 21.5, female: 20.7 },
];

export const PNT_STRESS_FACTORS = [
  { label: 'Không bệnh lý cấp (chỉ nằm nghỉ)', pct: 0 },
  { label: 'Phẫu thuật nhỏ (10–30%)', pct: 20 },
  { label: 'Nhiễm trùng / Gãy xương (+30%)', pct: 30 },
  { label: 'Phẫu thuật lớn (+50%)', pct: 50 },
  { label: 'Đa chấn thương (+70%)', pct: 70 },
  { label: 'Nhiễm trùng huyết (70–90%)', pct: 80 },
  { label: 'Bỏng nặng (90–110%)', pct: 100 },
];

/** Sheet 15: Nhu cầu năng lượng phụ nữ mang thai (ĐH Y khoa PNT). */
export function calcPregnancyPNT({ preWeight, heightCm, trimester = 2, carbPct = 55, protPct = 15, fatPct = 30 }) {
  const w = num(preWeight);
  const bmi = calcBMI(w, heightCm);
  const status = bmi >= 25 ? 'over' : bmi < 18.5 ? 'under' : 'normal';
  const statusLabel = status === 'over' ? 'Thừa cân, béo phì (BMI ≥ 25)' : status === 'under' ? 'Gầy (BMI < 18,5)' : 'Bình thường (18,5 ≤ BMI < 25)';
  const baseKcal = w * 24 * 1.2;

  const gainsByTri = status === 'normal'
    ? [1, 4, 5]
    : status === 'under'
      ? [w * 0.02, w * 0.1, w * 0.13]
      : [w * 0.01, w * 0.06, w * 0.08];

  const trimesters = gainsByTri.map((kg, idx) => {
    const addedKcal = 70 * kg;
    const totalKcal = baseKcal + addedKcal;
    const carbG = round((totalKcal * (num(carbPct) / 100)) / 4, 1);
    const protG = round((totalKcal * (num(protPct) / 100)) / 4, 1);
    const fatG = round((totalKcal * (num(fatPct) / 100)) / 9, 1);
    return {
      trimester: idx + 1,
      label: idx === 0 ? '3 tháng đầu' : idx === 1 ? '3 tháng giữa' : '3 tháng cuối',
      kgGain: round(kg, 2),
      addedKcal: round(addedKcal, 1),
      kcal: Math.round(totalKcal),
      carb: carbG,
      protein: protG,
      fat: fatG,
    };
  });
  const active = trimesters[clamp(num(trimester) - 1, 0, 2)];
  return { bmi, status, statusLabel, baseKcal: Math.round(baseKcal), trimesters, active };
}

/** Sheet 16: Nhu cầu năng lượng phụ nữ cho con bú (ĐH Y khoa PNT). */
export function calcLactationPNT({ preWeight, status = 'good', fatPct = 30 }) {
  const w = num(preWeight);
  const baseKcal = w * 24 * 1.2;
  const addedKcal = status === 'good' ? 500 : 675;
  const totalKcal = baseKcal + addedKcal;
  const proteinByKg = round(w * 1.13, 1);
  const proteinFixed = 79; // 60 + 19 theo bảng PNT
  const fatKcal = totalKcal * (clamp(num(fatPct), 25, 35) / 100);
  const fatG = round(fatKcal / 9, 1);
  const carbKcal = Math.max(0, totalKcal - proteinByKg * 4 - fatKcal);
  const carbG = round(carbKcal / 4, 1);
  return {
    baseKcal: Math.round(baseKcal),
    addedKcal,
    kcal: Math.round(totalKcal),
    protein: proteinByKg,
    proteinFixed,
    fat: fatG,
    carb: carbG,
  };
}

/** Sheet 17 & 18: Nhu cầu năng lượng người trưởng thành bệnh lý (ĐH Y khoa PNT). */
export function calcClinicalAdultPNT({ sex = 'male', ageGroup = '20-29', weight = 60, stressPct = 0, feverDeg = 0, dyspnea = false, carbPct = 60, protPct = 16, fatPct = 24 }) {
  const row = PNT_BEE_TABLE.find((r) => r.id === ageGroup) || PNT_BEE_TABLE[7];
  const beePerKg = sex === 'female' ? row.female : row.male;
  const bee = num(weight) * beePerKg;
  const totalExtraPct = Math.max(0, num(stressPct)) + Math.max(0, num(feverDeg)) * 10 + (dyspnea ? 10 : 0);
  const te = bee * (1.2 + totalExtraPct / 100);
  const carbG = round((te * (num(carbPct) / 100)) / 4, 1);
  const protG = round((te * (num(protPct) / 100)) / 4, 1);
  const fatG = round((te * (num(fatPct) / 100)) / 9, 1);
  return {
    beePerKg,
    bee: Math.round(bee),
    totalExtraPct: round(totalExtraPct, 1),
    kcal: Math.round(te),
    carb: carbG,
    protein: protG,
    fat: fatG,
  };
}

/* ------------------------------------------------------------------ */
/* Thực đơn dinh dưỡng quy đổi (ĐH Y khoa PNT — Sheet 19)              */
/* ------------------------------------------------------------------ */

export function calcExchangeUnits({
  carbG, protG, fatG,
  suppCarb = 0, suppProt = 0, suppFat = 0,
  yogurtUnits = 1, milkUnits = 1.8, vegUnits = 3, fruitUnits = 2, sweetUnits = 0, spiceUnits = 1,
}) {
  const c0 = Math.max(0, num(carbG) - num(suppCarb));
  const p0 = Math.max(0, num(protG) - num(suppProt));
  const f0 = Math.max(0, num(fatG) - num(suppFat));

  const uYog = Math.max(0, num(yogurtUnits));
  const uMilk = Math.max(0, num(milkUnits));
  const uVeg = Math.max(0, num(vegUnits));
  const uFruit = Math.max(0, num(fruitUnits));
  const uSweet = Math.max(0, num(sweetUnits));
  const uSpice = Math.max(0, num(spiceUnits));

  // Bước 4–6: Gluxit -> Ngũ cốc, khoai củ (/ 20)
  const carbBase = uYog * 16 + uMilk * 4.4 + uVeg * 4 + uFruit * 8 + uSweet * 5;
  const carbRemain = Math.max(0, c0 - carbBase);
  const grainUnits = round(carbRemain / 20, 2);

  // Bước 7–9: Protid -> Thịt, cá, trứng, đậu đỗ (/ 7)
  const protBase = uYog * 3.5 + uMilk * 3.2 + uVeg * 2 + uFruit * 1 + grainUnits * 2;
  const protRemain = Math.max(0, p0 - protBase);
  const proteinUnits = round(protRemain / 7, 2);

  // Bước 10–12: Lipid -> Dầu, mỡ, bơ (/ 5)
  const fatBase = uYog * 3 + uMilk * 3.8 + proteinUnits * 2.5;
  const fatRemain = Math.max(0, f0 - fatBase);
  const fatUnits = round(fatRemain / 5, 2);

  return {
    net: { carb: round(c0, 1), protein: round(p0, 1), fat: round(f0, 1) },
    carbBase: round(carbBase, 1),
    carbRemain: round(carbRemain, 1),
    protBase: round(protBase, 1),
    protRemain: round(protRemain, 1),
    fatBase: round(fatBase, 1),
    fatRemain: round(fatRemain, 1),
    units: {
      yogurt: uYog,
      milk: uMilk,
      veg: uVeg,
      fruit: uFruit,
      sweet: uSweet,
      grains: grainUnits,
      protein: proteinUnits,
      fat: fatUnits,
      spice: uSpice,
    },
    meals: [
      { label: 'Bữa sáng (25–30%)', pct: 0.27 },
      { label: 'Phụ sáng (5–10%)', pct: 0.08 },
      { label: 'Bữa trưa (30–35%)', pct: 0.32 },
      { label: 'Phụ chiều (5–10%)', pct: 0.08 },
      { label: 'Bữa tối (15–20%)', pct: 0.25 },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Tập luyện: RPE/RIR/%1RM (Sheet 14), Volume, PR, Overload           */
/* ------------------------------------------------------------------ */

/** Bảng % 1RM → Số REP tối đa (Sheet 14). */
export const RM_TABLE = [
  { pct: 100, maxReps: 1, zone: 'Sức mạnh tối đa' },
  { pct: 95, maxReps: 2, zone: 'Sức mạnh' },
  { pct: 93, maxReps: 3, zone: 'Sức mạnh' },
  { pct: 90, maxReps: 4, zone: 'Sức mạnh' },
  { pct: 87, maxReps: 5, zone: 'Sức mạnh – Cơ' },
  { pct: 85, maxReps: 6, zone: 'Mức phát triển cơ', highlight: true },
  { pct: 83, maxReps: 7, zone: 'Mức phát triển cơ', highlight: true },
  { pct: 80, maxReps: 8, zone: 'Mức phát triển cơ', highlight: true },
  { pct: 77, maxReps: 9, zone: 'Phát triển cơ' },
  { pct: 75, maxReps: 10, zone: 'Phát triển cơ' },
  { pct: 70, maxReps: 11, zone: 'Cơ – Sức bền' },
  { pct: 67, maxReps: 12, zone: 'Cơ – Sức bền' },
  { pct: 65, maxReps: 15, zone: 'Sức bền cơ' },
];

/** Tính RIR từ RPE (Sheet 11: RIR = 10 - RPE). */
export function rirFromRpe(rpe) {
  const v = parseNum(rpe);
  if (v === null) return null;
  return round(clamp(10 - v, 0, 10), 1);
}

/** Tính số REP mục tiêu dựa trên %1RM và RPE kỳ vọng (Sheet 14). */
export function calcRepsByRpeRm({ pct1RM = 80, rpe = 8, oneRM = null }) {
  const row = RM_TABLE.find((r) => r.pct === Number(pct1RM)) || RM_TABLE[7];
  const r = clamp(num(rpe), 1, 10);
  const rir = round(10 - r, 1);
  const reps = Math.max(1, Math.round(row.maxReps - rir));
  const rm = parseNum(oneRM);
  const weight = rm && rm > 0 ? round((rm * row.pct) / 100, 1) : null;
  return { pct1RM: row.pct, maxReps: row.maxReps, rpe: r, rir, reps, weight, zone: row.zone, highlight: !!row.highlight };
}

export const WEIGHT_FEELS = [
  { id: 'light', label: 'Nhẹ' },
  { id: 'medium', label: 'Vừa' },
  { id: 'heavy', label: 'Nặng' },
];

export function feelLabel(id) {
  return WEIGHT_FEELS.find((f) => f.id === id)?.label || '';
}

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
  const durationMs = session?.startedAt ? (session.finishedAt || Date.now()) - session.startedAt : 0;
  return { volume: sessionVolume(session), setsDone, setsTotal, reps, exercises: (session?.entries || []).length, durationMs };
}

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
    row.volume = round(row.volume + sessionVolume(s), 1);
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
    out.push({ date: s.date, topWeight: num(top.weight), topReps: num(top.reps), e1rm: best, volume: round(entryVolume(en), 1) });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function lastPerformance(sessions, exerciseId, beforeDate, excludeId) {
  let best = null;
  for (const s of sessions || []) {
    if (excludeId && s.id === excludeId) continue;
    if (beforeDate && s.date > beforeDate) continue;
    const en = (s.entries || []).find((e) => e.exerciseId === exerciseId);
    if (!en) continue;
    const sets = (en.sets || []).filter((x) => x.done && num(x.reps) > 0);
    if (!sets.length) continue;
    if (!best || s.date > best.date || (s.date === best.date && (s.startedAt || 0) > (best.startedAt || 0))) {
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
 * Gợi ý progressive overload: kết hợp khoảng reps, RPE và đánh giá tạ ('light'/'medium'/'heavy' của PT Nguyễn Công).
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
  const feels = working.map((s) => s.feel).filter(Boolean);
  const allLight = feels.length > 0 && feels.every((f) => f === 'light');
  const anyHeavy = feels.some((f) => f === 'heavy');

  const readyUp = (minReps >= range.max && (avgRpe === null || avgRpe <= 9) && !anyHeavy) || (allLight && minReps >= range.min);
  if (readyUp) {
    if (top <= 0) return { type: 'reps', weight: 0, reps: minReps + 1, text: `Đủ reps — thử ${minReps + 1} reps hoặc thêm tạ` };
    const inc = top < 20 ? Math.min(num(increment) || 2.5, 1) : num(increment) || 2.5;
    const w = round(top + inc, 2);
    return { type: 'up', weight: w, reps: range.min, text: `${allLight ? 'Lần trước nhẹ → ' : ''}Tăng tạ: ${fmtNum(w, 2)} kg × ${range.min} reps` };
  }
  if (anyHeavy || (avgRpe !== null && avgRpe >= 9.5 && minReps < range.min)) {
    return { type: 'hold', weight: top, reps: range.min, text: `Giữ ${fmtNum(top, 2)} kg, ưu tiên kỹ thuật` };
  }
  const target = clamp(minReps + 1, range.min, range.max);
  return { type: 'reps', weight: top, reps: target, text: `Giữ ${fmtNum(top, 2)} kg, cố đạt ${target} reps` };
}

/* ------------------------------------------------------------------ */
/* Cân nặng & Nhật ký Client theo tuần (Sheets 12 & 13)                */
/* ------------------------------------------------------------------ */

export function weightTrend(weights, days, today = toISODate()) {
  const from = days ? addDays(today, -days + 1) : '0000-00-00';
  const list = [...(weights || [])]
    .filter((w) => w.date >= from && w.date <= today)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const first = list[0];
  const last = list[list.length - 1];
  return { list, latest: last ? last.kg : null, change: first && last ? round(last.kg - first.kg, 1) : null };
}

/** Bảng tổng quan theo tuần (Sheet 13): trung bình cân, % mỡ, LBM, FM, bước chân + volume. */
export function weeklyClientSummary(weights, sessions, weeks = 6, today = toISODate()) {
  const wkVol = weeklyVolume(sessions, weeks, today);
  const map = new Map(
    wkVol.map((w) => [w.weekStart, { ...w, kgs: [], bfs: [], steps: [], waists: [] }]),
  );
  for (const w of weights || []) {
    const row = map.get(startOfWeek(w.date));
    if (!row) continue;
    if (parseNum(w.kg) !== null) row.kgs.push(num(w.kg));
    if (parseNum(w.bf) !== null && num(w.bf) > 0) row.bfs.push(num(w.bf));
    if (parseNum(w.steps) !== null && num(w.steps) > 0) row.steps.push(num(w.steps));
    if (parseNum(w.waist) !== null && num(w.waist) > 0) row.waists.push(num(w.waist));
  }
  const avg = (arr, d = 1) => (arr.length ? round(arr.reduce((a, b) => a + b, 0) / arr.length, d) : null);
  return [...map.values()].map((r) => {
    const kg = avg(r.kgs, 1);
    const bf = avg(r.bfs, 1);
    const lbm = kg !== null && bf !== null ? round(kg * ((100 - bf) / 100), 1) : null;
    const fm = kg !== null && bf !== null ? round(kg * (bf / 100), 1) : null;
    return {
      weekStart: r.weekStart,
      sessions: r.sessions,
      volume: r.volume,
      kg,
      bf,
      lbm,
      fm,
      steps: avg(r.steps, 0),
      waist: avg(r.waists, 1),
    };
  });
}

/* ------------------------------------------------------------------ */
/* CSV                                                                 */
/* ------------------------------------------------------------------ */

export function csvCell(v) {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (/^[=+@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export const CSV_HEADER = [
  'Ngày', 'Buổi tập', 'Bài tập', 'Set', 'Mức tạ (kg)', 'Reps', 'RPE', 'RIR', 'Đánh giá tạ', 'Tempo', 'Hoàn thành', 'Volume (kg)', 'Ghi chú',
];

export function sessionsToCSV(sessions) {
  const rows = [CSV_HEADER];
  const sorted = [...(sessions || [])].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  for (const s of sorted) {
    for (const en of s.entries || []) {
      (en.sets || []).forEach((set, i) => {
        const rpe = parseNum(set.rpe);
        rows.push([
          s.date,
          s.name,
          en.name,
          i + 1,
          parseNum(set.weight) ?? '',
          parseNum(set.reps) ?? '',
          rpe ?? '',
          rpe !== null ? rirFromRpe(rpe) : '',
          feelLabel(set.feel),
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

export const CLIENT_CSV_HEADER = [
  'Ngày', 'Cân nặng (kg)', '% Mỡ (BDF)', 'LBM (kg)', 'FM (kg)', 'Bước chân', 'Eo (cm)', 'Bụng 1', 'Bụng 2', 'Mông', 'Đùi', 'Tay duỗi', 'Ngực', 'Ghi chú',
];

export function clientLogsToCSV(weights) {
  const rows = [CLIENT_CSV_HEADER];
  const sorted = [...(weights || [])].sort((a, b) => (a.date < b.date ? -1 : 1));
  for (const w of sorted) {
    const kg = parseNum(w.kg);
    const bf = parseNum(w.bf);
    const lbm = kg !== null && bf ? round(kg * ((100 - bf) / 100), 1) : '';
    const fm = kg !== null && bf ? round(kg * (bf / 100), 1) : '';
    rows.push([
      w.date, kg ?? '', bf ?? '', lbm, fm,
      parseNum(w.steps) ?? '', parseNum(w.waist) ?? '', parseNum(w.belly1) ?? '', parseNum(w.belly2) ?? '',
      parseNum(w.hip) ?? '', parseNum(w.thigh) ?? '', parseNum(w.arm) ?? '', parseNum(w.chest) ?? '',
      w.note || '',
    ]);
  }
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}

/* ------------------------------------------------------------------ */
/* Sao lưu (backup)                                                    */
/* ------------------------------------------------------------------ */

export const BACKUP_APP_ID = 'so-gym';
export const BACKUP_VERSION = 2;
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

/* ------------------------------------------------------------------ */
/* Quy đổi thực phẩm Sống ↔ Chín 1 chạm                               */
/* ------------------------------------------------------------------ */

/**
 * Tính macro cho `grams` của `food` ở trạng thái `state` ('raw' | 'cooked'),
 * dựa trên trạng thái gốc `meta.baseState` và hệ số `meta.yield` (= trọng lượng chín / sống).
 */
export function calcRawCookedMacros(food, grams, state, meta) {
  const g = Math.max(0, num(grams));
  const y = meta && meta.yield > 0 ? meta.yield : 1;
  const baseState = meta?.baseState || 'raw';
  const st = state === 'cooked' ? 'cooked' : 'raw';

  let baseGrams = g;
  if (st !== baseState) {
    baseGrams = baseState === 'raw' ? g / y : g * y;
  }
  const rawGrams = baseState === 'raw' ? baseGrams : baseGrams / y;
  const cookedGrams = baseState === 'cooked' ? baseGrams : baseGrams * y;
  const m = calcFoodMacros(food, baseGrams);
  return {
    grams: round(g, 1),
    state: st,
    baseGrams: round(baseGrams, 1),
    rawGrams: round(rawGrams, 1),
    cookedGrams: round(cookedGrams, 1),
    ...m,
    meta: { baseState, yield: y, convertible: Boolean(meta?.convertible), note: meta?.note || '' },
  };
}

/**
 * Quy đổi 1 chạm từ món nguồn (Sống/Chín) sang món đích (Sống/Chín) theo Đạm / Calo / Carb.
 */
export function convertFoodRawCooked({
  sourceFood,
  sourceGrams = 100,
  sourceState = 'raw',
  targetFood,
  targetState = 'raw',
  matchBy = 'protein', // 'protein' | 'kcal' | 'carb'
  sourceMeta,
  targetMeta,
}) {
  if (!sourceFood || !targetFood) return { ok: false, error: 'Chưa chọn đủ món nguồn và món đích.' };
  const src = calcRawCookedMacros(sourceFood, sourceGrams, sourceState, sourceMeta);
  const tgt100 = calcRawCookedMacros(targetFood, 100, targetState, targetMeta);

  const key = matchBy === 'kcal' ? 'kcal' : matchBy === 'carb' ? 'c' : 'p';
  const srcVal = src[key];
  const tgtPer100 = tgt100[key];

  if (!(srcVal > 0)) {
    const label = key === 'p' ? 'Đạm' : key === 'c' ? 'Carb' : 'Calo';
    return { ok: false, error: `"${sourceFood.name}" có 0 ${label} — hãy đổi tiêu chí quy đổi.` };
  }
  if (!(tgtPer100 > 0)) {
    const label = key === 'p' ? 'Đạm' : key === 'c' ? 'Carb' : 'Calo';
    return { ok: false, error: `"${targetFood.name}" gần như không có ${label} — hãy chọn món khác hoặc đổi tiêu chí.` };
  }

  const targetGrams = clamp((srcVal / tgtPer100) * 100, 1, 5000);
  const tgt = calcRawCookedMacros(targetFood, targetGrams, targetState, targetMeta);

  return {
    ok: true,
    matchBy,
    source: src,
    target: tgt,
    deltaKcal: round(tgt.kcal - src.kcal, 0),
    deltaP: round(tgt.p - src.p, 1),
    deltaC: round(tgt.c - src.c, 1),
    deltaF: round(tgt.f - src.f, 1),
  };
}

/* ------------------------------------------------------------------ */
/* Gợi ý món & combo bù Macro còn thiếu cuối ngày                     */
/* ------------------------------------------------------------------ */

export function suggestMacroFillers(foods, remaining, { maxResults = 6 } = {}) {
  const remKcal = Math.max(0, num(remaining?.kcal));
  const remP = Math.max(0, num(remaining?.protein));
  const remC = Math.max(0, num(remaining?.carb));
  const remF = Math.max(0, num(remaining?.fat));

  if (remKcal < 40 && remP < 6 && remC < 10 && remF < 4) return [];

  const skipRe = /bcaa|omega|creatine|pre-workout|miến dong khô|gạo trắng|gạo nâu|gạo nếp|bánh tráng|spaghetti$|da gà|óc lợn|tai lợn|cổ gà|chân gà|ruốc/i;
  const usable = (foods || []).filter((f) => f.unit !== 'serving' && f.kcal > 25 && f.kcal <= 700 && !skipRe.test(f.name));
  const leanProts = usable
    .filter((f) => f.cat === 'Giàu đạm' || f.cat === 'Bổ sung (Supp)')
    .filter((f) => f.p >= 9 && (f.f <= f.p * 0.7 || remF >= 15))
    .sort((a, b) => {
      const favA = /ức gà|whey|hy lạp|trứng|cá hồi|cá rô phi|tôm sú|thăn bò|thăn lợn|đùi gà/i.test(a.name) ? 1 : 0;
      const favB = /ức gà|whey|hy lạp|trứng|cá hồi|cá rô phi|tôm sú|thăn bò|thăn lợn|đùi gà/i.test(b.name) ? 1 : 0;
      if (favA !== favB) return favB - favA;
      return (b.p / Math.max(1, b.kcal)) - (a.p / Math.max(1, a.kcal));
    })
    .slice(0, 14);

  const cleanCarbs = usable
    .filter((f) => f.cat === 'Tinh bột' || f.cat === 'Trái cây')
    .filter((f) => f.c >= 12 && f.f <= 8)
    .sort((a, b) => {
      const favA = /cơm trắng|cơm lứt|khoai lang|chuối|yến mạch|bánh mì nguyên cám|bún tươi|táo|khoai tây/i.test(a.name) ? 1 : 0;
      const favB = /cơm trắng|cơm lứt|khoai lang|chuối|yến mạch|bánh mì nguyên cám|bún tươi|táo|khoai tây/i.test(b.name) ? 1 : 0;
      if (favA !== favB) return favB - favA;
      return b.c - a.c;
    })
    .slice(0, 12);

  const goodFats = usable
    .filter((f) => f.cat === 'Chất béo tốt' || f.name.toLowerCase().includes('bơ'))
    .filter((f) => f.f >= 12)
    .slice(0, 8);

  const results = [];
  const snapG = (g, f) => {
    const step = f.kcal > 320 ? 5 : 10;
    const minG = f.kcal > 320 ? 10 : 30;
    const maxG = f.cat === 'Bổ sung (Supp)' ? 60 : f.cat === 'Chất béo tốt' ? 45 : 300;
    return clamp(Math.round(g / step) * step, minG, maxG);
  };

  const scoreCombo = (tot) => {
    const pErr = remP > 5 ? Math.abs(tot.p - remP) / Math.max(10, remP) : (tot.p > 25 ? 0.4 : 0);
    const cErr = remC > 10 ? Math.abs(tot.c - remC) / Math.max(15, remC) : (tot.c > 25 ? 0.4 : 0);
    const fErr = remF > 5 ? Math.abs(tot.f - remF) / Math.max(8, remF) : (tot.f > 10 ? 0.8 : 0);
    const kErr = remKcal > 50 ? Math.abs(tot.kcal - remKcal) / Math.max(120, remKcal) : 0;
    const overPen = remKcal > 50 && tot.kcal > remKcal * 1.15 ? 0.6 : 0;
    return round(Math.max(1, 100 - (pErr * 38 + cErr * 24 + fErr * 18 + kErr * 20 + overPen * 30)), 0);
  };

  // 1. Gợi ý 1 món bù Đạm nhanh (khi thiếu chủ yếu Đạm)
  if (remP >= 10) {
    for (const pf of leanProts.slice(0, 4)) {
      const g = snapG((remP / pf.p) * 100, pf);
      const m = calcFoodMacros(pf, g);
      if (remKcal > 80 && m.kcal > remKcal * 1.25) continue;
      results.push({
        id: `one_p_${pf.id}`,
        title: `${g}g ${pf.name}`,
        badge: 'Bù Đạm gọn',
        items: [{ food: pf, grams: g, ...m }],
        total: m,
        matchScore: scoreCombo(m),
      });
    }
  }

  // 2. Gợi ý combo 2 món (1 Đạm + 1 Carb hoặc 1 Đạm + 1 Fat)
  if (remP >= 12 && remC >= 18) {
    for (const pf of leanProts.slice(0, 5)) {
      const pg = snapG((remP / pf.p) * 100, pf);
      const pm = calcFoodMacros(pf, pg);
      const leftC = Math.max(0, remC - pm.c);
      if (leftC < 10) continue;
      for (const cf of cleanCarbs.slice(0, 4)) {
        const cg = snapG((leftC / cf.c) * 100, cf);
        const cm = calcFoodMacros(cf, cg);
        const tot = sumMacros([pm, cm]);
        if (remKcal > 100 && tot.kcal > remKcal * 1.2) continue;
        results.push({
          id: `combo_pc_${pf.id}_${cf.id}`,
          title: `${pg}g ${pf.name} + ${cg}g ${cf.name}`,
          badge: 'Combo Đạm + Carb',
          items: [
            { food: pf, grams: pg, ...pm },
            { food: cf, grams: cg, ...cm },
          ],
          total: tot,
          matchScore: scoreCombo(tot),
        });
      }
    }
  }

  if (remP >= 12 && remF >= 10 && remC < 25) {
    for (const pf of leanProts.slice(0, 3)) {
      const pg = snapG((remP / pf.p) * 100, pf);
      const pm = calcFoodMacros(pf, pg);
      const leftF = Math.max(0, remF - pm.f);
      if (leftF < 6) continue;
      for (const ff of goodFats.slice(0, 3)) {
        const fg = snapG((leftF / ff.f) * 100, ff);
        const fm = calcFoodMacros(ff, fg);
        const tot = sumMacros([pm, fm]);
        results.push({
          id: `combo_pf_${pf.id}_${ff.id}`,
          title: `${pg}g ${pf.name} + ${fg}g ${ff.name}`,
          badge: 'Combo Đạm + Fat tốt',
          items: [
            { food: pf, grams: pg, ...pm },
            { food: ff, grams: fg, ...fm },
          ],
          total: tot,
          matchScore: scoreCombo(tot),
        });
      }
    }
  }

  // 3. Nếu chỉ thiếu Carb hoặc Fat (Đạm đã đủ)
  if (remP < 12 && remC >= 15) {
    for (const cf of cleanCarbs.slice(0, 4)) {
      const g = snapG((remC / cf.c) * 100, cf);
      const m = calcFoodMacros(cf, g);
      results.push({
        id: `one_c_${cf.id}`,
        title: `${g}g ${cf.name}`,
        badge: 'Bù Carb sạch',
        items: [{ food: cf, grams: g, ...m }],
        total: m,
        matchScore: scoreCombo(m),
      });
    }
  }
  if (remP < 12 && remC < 15 && remF >= 6) {
    for (const ff of goodFats.slice(0, 3)) {
      const g = snapG((remF / ff.f) * 100, ff);
      const m = calcFoodMacros(ff, g);
      results.push({
        id: `one_f_${ff.id}`,
        title: `${g}g ${ff.name}`,
        badge: 'Bù Fat tốt',
        items: [{ food: ff, grams: g, ...m }],
        total: m,
        matchScore: scoreCombo(m),
      });
    }
  }

  // Sắp xếp theo độ khớp, đảm bảo đa dạng món đầu tiên
  results.sort((a, b) => b.matchScore - a.matchScore);
  const picked = [];
  const usedFirst = new Map();
  for (const r of results) {
    const firstId = r.items[0].food.id;
    const cnt = usedFirst.get(firstId) || 0;
    if (cnt >= 2) continue;
    picked.push(r);
    usedFirst.set(firstId, cnt + 1);
    if (picked.length >= maxResults) break;
  }
  return picked;
}

/* ------------------------------------------------------------------ */
/* Đường trung bình cân nặng 7 ngày (Moving Average)                  */
/* ------------------------------------------------------------------ */

export function movingAveragePoints(points, windowDays = 7) {
  if (!points || !points.length) return { points: [], latest: null, prev7: null, delta7: null };
  const msWin = Math.max(1, windowDays - 1) * 86400000;
  const out = points.map((p, i) => {
    const xEnd = typeof p.x === 'number' ? p.x : i * 86400000;
    const xStart = xEnd - msWin;
    let sum = 0;
    let cnt = 0;
    for (let j = 0; j <= i; j++) {
      const xj = typeof points[j].x === 'number' ? points[j].x : j * 86400000;
      if (xj >= xStart && xj <= xEnd) {
        sum += points[j].y;
        cnt++;
      }
    }
    return { x: p.x, y: round(sum / Math.max(1, cnt), 2), label: p.label };
  });

  const latest = out[out.length - 1]?.y ?? null;
  const lastX = out[out.length - 1]?.x;
  let prev7 = null;
  if (typeof lastX === 'number') {
    const targetX = lastX - 7 * 86400000;
    for (let i = out.length - 1; i >= 0; i--) {
      if (out[i].x <= targetX) { prev7 = out[i].y; break; }
    }
  }
  const delta7 = latest !== null && prev7 !== null ? round(latest - prev7, 2) : null;
  return { points: out, latest, prev7, delta7 };
}

/* ------------------------------------------------------------------ */
/* Bản đồ Volume theo nhóm cơ trong tuần (Weekly Muscle Heatmap)      */
/* ------------------------------------------------------------------ */

export const MUSCLE_VOLUME_TARGETS = [
  { muscle: 'Ngực', min: 10, max: 20 },
  { muscle: 'Lưng', min: 10, max: 20 },
  { muscle: 'Chân & Mông', min: 10, max: 20 },
  { muscle: 'Vai', min: 8, max: 18 },
  { muscle: 'Tay trước', min: 6, max: 16 },
  { muscle: 'Tay sau', min: 6, max: 16 },
  { muscle: 'Bụng (Core)', min: 6, max: 16 },
];

export function weeklyMuscleVolume(sessions, exercises, { mode = 'week', today = toISODate() } = {}) {
  const start = mode === '7d' ? addDays(today, -6) : startOfWeek(today);
  const exMap = new Map((exercises || []).map((e) => [e.id, e]));
  const counts = new Map(MUSCLE_VOLUME_TARGETS.map((m) => [m.muscle, { sets: 0, volume: 0, exercises: new Set() }]));

  for (const s of sessions || []) {
    if (!s.date || s.date < start || s.date > today) continue;
    for (const en of s.entries || []) {
      const done = (en.sets || []).filter((st) => st.done && num(st.reps) > 0);
      if (!done.length) continue;
      const ex = exMap.get(en.exerciseId);
      const muscle = ex?.muscle || null;
      if (!muscle || !counts.has(muscle)) continue;
      const bucket = counts.get(muscle);
      bucket.sets += done.length;
      bucket.volume += done.reduce((acc, st) => acc + setVolume(st), 0);
      bucket.exercises.add(en.name || ex?.name || '');
    }
  }

  return MUSCLE_VOLUME_TARGETS.map((t) => {
    const b = counts.get(t.muscle);
    const sets = b.sets;
    let status = 'low';
    let statusLabel = 'Thiếu';
    if (sets === 0) { status = 'zero'; statusLabel = 'Chưa tập'; }
    else if (sets < Math.max(4, t.min - 2)) { status = 'low'; statusLabel = 'Thấp'; }
    else if (sets < t.min) { status = 'maint'; statusLabel = 'Duy trì'; }
    else if (sets <= t.max) { status = 'optimal'; statusLabel = 'Tối ưu'; }
    else { status = 'high'; statusLabel = 'Cao'; }
    return {
      muscle: t.muscle,
      sets,
      volume: round(b.volume, 0),
      min: t.min,
      max: t.max,
      pct: Math.min(100, Math.round((sets / t.max) * 100)),
      status,
      statusLabel,
      exerciseCount: b.exercises.size,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Tìm kiếm thực phẩm tiếng Việt thông minh (dùng chung toàn app)      */
/* ------------------------------------------------------------------ */

const VN_WORD_SEP_RE = /[^\p{L}\p{N}]+/u;

export function stripDiacritics(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}

export function hasVietnameseDiacritics(s) {
  const nfc = String(s || '').normalize('NFC').toLowerCase();
  return stripDiacritics(nfc) !== nfc;
}

function splitVnWords(s) {
  return s.split(VN_WORD_SEP_RE).filter(Boolean);
}

/**
 * Hàm tìm kiếm thực phẩm tiếng Việt dùng chung cho mọi ô tìm món trong app:
 * 1. Từ khóa CÓ DẤU (vd: "gà", "cá", "bò", "gạo"): bắt buộc khớp đúng dấu theo ranh giới từ
 *    (whole word) -> gõ "gà" chỉ khớp các món có từ "gà", KHÔNG ra "Gạo trắng / Gạo nếp".
 * 2. Từ khóa KHÔNG DẤU (vd: "ga", "uc ga", "com trang"): tách theo khoảng trắng, mọi từ khóa
 *    phải xuất hiện trong tên món, xếp hạng 4 tầng ưu tiên:
 *    - Tầng 1: Khớp chính xác nguyên tên món
 *    - Tầng 2: Khớp nguyên từ (whole word)
 *    - Tầng 3: Khớp tiền tố của từ khác (vd "ga" -> "gạo", "gấc") đẩy xuống sau
 *    - Tầng 4: Khớp chuỗi con nằm giữa từ đẩy xuống cuối cùng
 */
export function searchVietnameseFoods(items, query, getName = (f) => f?.name || '') {
  const raw = String(query || '').normalize('NFC').trim().toLowerCase();
  if (!raw) return [...(items || [])];

  const qWordsNFC = splitVnWords(raw);
  if (!qWordsNFC.length) return [...(items || [])];

  const qMeta = qWordsNFC.map((w) => ({
    nfc: w,
    norm: stripDiacritics(w),
    accented: hasVietnameseDiacritics(w),
  }));
  const queryHasAccent = qMeta.some((t) => t.accented);
  const qPhraseNFC = qWordsNFC.join(' ');
  const qPhraseNorm = qMeta.map((t) => t.norm).join(' ');

  const scored = [];
  for (const item of items || []) {
    const nameRaw = String(getName(item) || '').normalize('NFC').trim().toLowerCase();
    if (!nameRaw) continue;
    const wordsNFC = splitVnWords(nameRaw);
    const wordsNorm = wordsNFC.map(stripDiacritics);
    const joinedNFC = wordsNFC.join(' ');
    const joinedNorm = wordsNorm.join(' ');

    let worstTier = 2; // 2 = nguyên từ, 3 = tiền tố từ khác, 4 = chuỗi con giữa từ
    let wholeCount = 0;
    let firstIdx = Infinity;
    let matched = true;

    for (const tok of qMeta) {
      if (tok.accented) {
        const idx = wordsNFC.indexOf(tok.nfc);
        if (idx === -1) {
          matched = false;
          break;
        }
        wholeCount++;
        if (idx < firstIdx) firstIdx = idx;
      } else {
        let idx = wordsNorm.indexOf(tok.norm);
        if (idx !== -1) {
          wholeCount++;
          if (idx < firstIdx) firstIdx = idx;
        } else {
          idx = wordsNorm.findIndex((w) => w.startsWith(tok.norm));
          if (idx !== -1) {
            if (worstTier < 3) worstTier = 3;
            if (idx < firstIdx) firstIdx = idx;
          } else {
            idx = wordsNorm.findIndex((w) => w.includes(tok.norm));
            if (idx !== -1) {
              worstTier = 4;
              if (idx < firstIdx) firstIdx = idx;
            } else {
              matched = false;
              break;
            }
          }
        }
      }
    }

    if (!matched) continue;

    const isExact = queryHasAccent
      ? nameRaw === raw || joinedNFC === qPhraseNFC
      : joinedNorm === qPhraseNorm || stripDiacritics(nameRaw) === stripDiacritics(raw);

    const tier = isExact ? 1 : worstTier;
    const startsWithWord = queryHasAccent
      ? joinedNFC === qPhraseNFC || joinedNFC.startsWith(`${qPhraseNFC} `)
      : joinedNorm === qPhraseNorm || joinedNorm.startsWith(`${qPhraseNorm} `);
    const phraseConsecutive =
      qMeta.length > 1
        ? queryHasAccent
          ? ` ${joinedNFC} `.includes(` ${qPhraseNFC} `)
          : ` ${joinedNorm} `.includes(` ${qPhraseNorm} `)
        : false;

    scored.push({
      item,
      tier,
      startsWithWord: startsWithWord ? 0 : 1,
      phraseConsecutive: phraseConsecutive ? 0 : 1,
      wholeCount,
      firstIdx,
      len: nameRaw.length,
      nameRaw,
    });
  }

  scored.sort(
    (a, b) =>
      a.tier - b.tier ||
      a.startsWithWord - b.startsWithWord ||
      a.phraseConsecutive - b.phraseConsecutive ||
      b.wholeCount - a.wholeCount ||
      a.firstIdx - b.firstIdx ||
      a.len - b.len ||
      a.nameRaw.localeCompare(b.nameRaw, 'vi'),
  );

  return scored.map((s) => s.item);
}

