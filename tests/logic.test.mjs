// tests/logic.test.mjs — Kiểm thử toàn bộ công thức HFI & ĐH Y khoa PNT (Node built-in test runner).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../logic.js';
import { buildSampleData, SAMPLE_FOODS, SAMPLE_TEMPLATES, SAMPLE_EXERCISES } from '../seed.js';
import { EXCHANGE_GROUPS } from '../data_hfi.js';
import { defaultSettings, normalizeSettings } from '../db.js';

const close = (a, b, eps = 1e-2) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);

test('BMR Mifflin-St Jeor & Katch-McArdle (Sheet 1)', () => {
  close(L.calcBMR({ sex: 'male', weight: 74, height: 175, age: 28 }), 1698.75);
  close(L.calcBMR({ sex: 'female', weight: 60, height: 165, age: 30 }), 1320.25);
  // Sheet 1: 74 kg, 19% mỡ -> LBM = 59.94, FM = 14.06, BMR Katch = 1664.704
  const bc = L.calcBodyComp(74, 175, 19);
  close(bc.lbm, 59.94);
  close(bc.fm, 14.06);
  close(bc.bmi, 24.16);
  close(bc.ffmi, 19.57);
  close(L.calcBMRKatch(bc.lbm), 1664.704, 0.01);
});

test('Bảng tính HFI đầy đủ: 4 TDEE, giới hạn thâm hụt 50×FM, dự báo FFMI (Sheet 1 & 2)', () => {
  const r = L.calcHFIPlan({
    sex: 'male', age: 28, height: 175, weight: 74, bodyFat: 19,
    steps: 4000, kcalPerStep: 0.03, sessionsPerWeek: 3, kcalPerSession: 200,
    lf: 0.6, ef: 0.75, tdeeMethod: 'additive_bf',
    goal: 'cut', lossRatePct: 0.5, targetBF: 12, targetFFMI: 22,
    muscleGainPerYear: 5, proteinPerKg: 1.6, fatPct: 20,
  });
  // Đối chiếu trực tiếp từng ô cam trong Sheet 1!
  assert.equal(r.bmrKatch, 1665);
  assert.equal(r.bmrMifflin, 1699);
  assert.equal(r.neat, 120);
  assert.equal(r.eat, 86);
  assert.equal(r.pal, 1.35);
  assert.equal(r.tdees.additive_bf, 1870);
  assert.equal(r.tdees.additive_nobf, 1904);
  assert.equal(r.tdees.pal_bf, 2247);
  assert.equal(r.tdees.pal_nobf, 2293);
  assert.equal(r.maxDeficit, 703); // 14.06 * 50
  assert.equal(r.recMaxDeficit, 562); // 703 * 0.8
  assert.equal(r.overDeficitLimit, false);
  assert.equal(r.cut.dailyDeficitRaw, 407);
  assert.equal(r.cut.dailyDeficitRec, 326);
  assert.equal(r.kcal, 1545); // 1870.42 - 325.6
  assert.equal(r.protein, 118); // 74 * 1.6
  close(r.physique.weightAtTargetBF, 66.4, 0.1);
  close(r.physique.weeksToTargetBF, 20.6, 0.1);
  close(r.physique.totalWeeks, 106.6, 0.2);
});

test('Cảnh báo vượt ngưỡng thâm hụt an toàn (40 kcal/kg mỡ) & tăng cơ HFI', () => {
  const aggressive = L.calcHFIPlan({
    sex: 'male', age: 28, height: 175, weight: 70, bodyFat: 10, // FM = 7 kg -> recMax = 280 kcal
    lf: 0.7, ef: 0.75, tdeeMethod: 'pal_bf', goal: 'cut', lossRatePct: 1.0,
  });
  assert.equal(aggressive.recMaxDeficit, 280);
  assert.equal(aggressive.overDeficitLimit, true);

  const bulk = L.calcHFIPlan({
    sex: 'male', age: 28, height: 175, weight: 74, bodyFat: 15,
    lf: 0.7, ef: 0.75, tdeeMethod: 'pal_bf', goal: 'bulk', muscleGainPerYear: 5,
  });
  assert.equal(bulk.bulk.dailySurplus, 60); // (5/12 * 4000) / 28 = 59.52
  assert.equal(bulk.bulk.surplusWarning, false);
  close(bulk.kcal, bulk.tdee + 60, 1);
});

test('Lộ trình giảm cân có Diet Break 2 tuần (Sheet 1 J30:K55)', () => {
  const rm = L.calcDietBreakRoadmap({
    weight: 74,
    targetWeight: 60,
    phases: [
      { pct: 10, rate: 1.0, maintWeeks: 2 },
      { pct: 5, rate: 1.0, maintWeeks: 2 },
      { pct: 10, rate: 0.5, maintWeeks: 0 },
    ],
  });
  assert.equal(rm.stages.length, 3);
  close(rm.stages[0].endWeight, 66.6, 0.1);
  assert.equal(rm.stages[0].weeks, 10);
  close(rm.stages[1].endWeight, 63.3, 0.1);
  assert.equal(rm.stages[1].weeks, 5);
  close(rm.stages[2].endWeight, 56.9, 0.1);
  assert.equal(rm.stages[2].weeks, 20);
  assert.equal(rm.totalWeeks, 39); // 10+2+5+2+20
});

test('Tính REP theo RPE & %1RM (Sheet 14) và RIR (Sheet 11)', () => {
  // Sheet 14: RPE=6, %RM=80% -> MaxReps=8 -> Reps = 8 - (10 - 6) = 4
  const r = L.calcRepsByRpeRm({ pct1RM: 80, rpe: 6, oneRM: 100 });
  assert.equal(r.maxReps, 8);
  assert.equal(r.rir, 4);
  assert.equal(r.reps, 4);
  assert.equal(r.weight, 80);
  assert.equal(r.highlight, true);
  assert.equal(L.rirFromRpe(8.5), 1.5);
  assert.equal(L.rirFromRpe(10), 0);
});

test('Dinh dưỡng lâm sàng ĐH Y khoa PNT: Mang thai, Cho con bú, Bệnh lý (Sheets 15–18)', () => {
  // Sheet 15: 65 kg, 160 cm -> BMI 25.39 (Thừa cân), nền = 1872, 3 tháng giữa (+6% = 3.9kg -> +273 kcal -> 2145 kcal)
  const preg = L.calcPregnancyPNT({ preWeight: 65, heightCm: 160, trimester: 2 });
  assert.equal(preg.status, 'over');
  assert.equal(preg.baseKcal, 1872);
  assert.equal(preg.active.kcal, 2145);

  // Sheet 16: 52 kg, dinh dưỡng kém -> 1497.6 + 675 = 2173 kcal
  const lac = L.calcLactationPNT({ preWeight: 52, status: 'poor', fatPct: 30 });
  assert.equal(lac.kcal, 2173);
  close(lac.protein, 58.8, 0.1);

  // Sheet 17: Nam, 3-5 tuổi (54.8), 60kg -> BEE 3288; +10% -> TE = 3288 * 1.3 = 4274.4
  const dis = L.calcClinicalAdultPNT({ sex: 'male', ageGroup: '3-5', weight: 60, stressPct: 10 });
  assert.equal(dis.bee, 3288);
  assert.equal(dis.kcal, 4274);
});

test('Thực đơn quy đổi 13 bước ĐH Y khoa PNT (Sheet 19)', () => {
  // Đối chiếu trực tiếp Sheet 19: Gluxit=361, Protid=120, Lipid=40; Sữa chua=1, Sữa tươi=1.8, Rau=3, Trái cây=2, Ngọt=2
  const ex = L.calcExchangeUnits({
    carbG: 361, protG: 120, fatG: 40,
    yogurtUnits: 1, milkUnits: 1.8, vegUnits: 3, fruitUnits: 2, sweetUnits: 2, spiceUnits: 1,
  });
  close(ex.carbBase, 61.9, 0.1);
  close(ex.carbRemain, 299.1, 0.1);
  close(ex.units.grains, 14.95, 0.02);
  close(ex.units.protein, 10.4, 0.02);
  close(ex.units.fat, 0.83, 0.02);
  assert.equal(Object.keys(EXCHANGE_GROUPS).length, 8);
});

test('Macro thực phẩm HFI theo gram & phần/bát + chất xơ', () => {
  const com = SAMPLE_FOODS.find((f) => f.name === 'Cơm trắng');
  assert.deepEqual(L.calcFoodMacros(com, 200), { kcal: 240, p: 4, c: 56, f: 0, fiber: 1 });
  const pho = SAMPLE_FOODS.find((f) => f.name === 'Phở bò tái');
  assert.equal(pho.unit, 'serving');
  assert.deepEqual(L.calcFoodMacros(pho, 1), { kcal: 408, p: 20, c: 55, f: 12, fiber: 1 });
  assert.deepEqual(L.sumMacros([L.calcFoodMacros(com, 200), L.calcFoodMacros(pho, 1)]), { kcal: 648, p: 24, c: 111, f: 12, fiber: 2 });
});

test('Volume, PR, progressive overload (kết hợp đánh giá tạ PT Nguyễn Công) & CSV', () => {
  const session = {
    date: '2026-12-30',
    name: 'Full Body 1',
    entries: [{
      exerciseId: 'sq',
      name: 'Back Squat',
      sets: [
        { weight: 100, reps: 5, rpe: 7, feel: 'light', tempo: '3-1-1-0', note: '=SUM(1)', done: true },
        { weight: 100, reps: 5, rpe: 8, feel: 'medium', tempo: '3-1-1-0', note: '', done: false },
      ],
    }],
  };
  assert.equal(L.sessionVolume(session), 500);
  // Đánh giá tạ "Nhẹ" ở mức minReps -> gợi ý tăng tạ ngay!
  const sug = L.suggestOverload([{ weight: 60, reps: 8, rpe: 7, feel: 'light', done: true }], '8-10', 2.5);
  assert.equal(sug.type, 'up');
  assert.equal(sug.weight, 62.5);

  const csv = L.sessionsToCSV([session]);
  const lines = csv.split('\r\n');
  assert.equal(lines[0], L.CSV_HEADER.join(','));
  assert.ok(lines[1].includes(",7,3,Nhẹ,3-1-1-0,Có,500,'=SUM(1)"), lines[1]);
});

test('Tổng quan Client theo tuần (Sheet 13) & Nhật ký CSV', () => {
  const weights = [
    { date: '2026-12-28', kg: 90, bf: 36, steps: 5000, waist: 96 },
    { date: '2026-12-30', kg: 89, bf: 35.8, steps: 3000, waist: 95 },
  ];
  const sum = L.weeklyClientSummary(weights, [], 2, '2026-12-31');
  const cur = sum[sum.length - 1];
  assert.equal(cur.kg, 89.5);
  assert.equal(cur.bf, 35.9);
  assert.equal(cur.steps, 4000);
  assert.ok(L.clientLogsToCSV(weights).includes('2026-12-28,90,36,57.6,32.4,5000,96'));
});

test('Dữ liệu mẫu HFI & sao lưu v2 nhất quán', () => {
  const today = '2026-12-31';
  const d = buildSampleData(today);
  assert.ok(SAMPLE_EXERCISES.length >= 160, `exercises=${SAMPLE_EXERCISES.length}`);
  assert.ok(SAMPLE_FOODS.length >= 180, `foods=${SAMPLE_FOODS.length}`);
  assert.equal(SAMPLE_TEMPLATES.length, 6); // Lịch PPL 6 buổi mặc định (40 giáo án nằm trong workoutTemplates.js)
  const exIds = new Set(SAMPLE_EXERCISES.map((e) => e.id));
  for (const t of SAMPLE_TEMPLATES) for (const x of t.exercises) assert.ok(exIds.has(x.exerciseId), x.exerciseId);

  const backup = L.buildBackup(d, defaultSettings(), new Date('2026-12-31T10:00:00Z'));
  const v = L.validateBackup(JSON.parse(JSON.stringify(backup)));
  assert.ok(v.ok, v.errors.join('; '));
  // Tương thích bản sao lưu v1
  assert.ok(L.validateBackup({ ...backup, version: 1 }).ok);
  const merged = normalizeSettings({ profile: { age: 35 } });
  assert.equal(merged.profile.age, 35);
  assert.equal(merged.profile.bodyFat, 19);
});
