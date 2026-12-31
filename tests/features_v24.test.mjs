// tests/features_v24.test.mjs — Kiểm thử đơn vị cho:
// - Kho bài tập mở rộng (270+ bài, gồm trọn bộ Máy Smith) & kho thực phẩm (310+ món)
// - Quy đổi thực phẩm Sống ↔ Chín 1 chạm (vd 100g thịt lợn chín/sống → ức gà/đùi gà sống/chín)
// - Gợi ý món & combo bù Macro còn thiếu cuối ngày
// - Đường trung bình cân nặng 7 ngày (Moving Average)
// - Bản đồ Volume nhóm cơ theo tuần (Weekly Muscle Volume Heatmap)
import test from 'node:test';
import assert from 'node:assert/strict';

import * as L from '../logic.js';
import { SAMPLE_EXERCISES, SAMPLE_FOODS, DEFAULT_MEAL_PRESETS } from '../seed.js';
import { getRawCookedMeta } from '../data_extended.js';

test('Thư viện mở rộng: >= 270 bài tập (đủ máy Smith, không trùng ID) & >= 310 thực phẩm + 6 bữa ăn ruột mẫu', () => {
  assert.ok(SAMPLE_EXERCISES.length >= 270, `Cần >= 270 bài tập, thực tế ${SAMPLE_EXERCISES.length}`);
  assert.ok(SAMPLE_FOODS.length >= 310, `Cần >= 310 thực phẩm, thực tế ${SAMPLE_FOODS.length}`);
  assert.ok(DEFAULT_MEAL_PRESETS.length >= 6);

  const exIds = new Set(SAMPLE_EXERCISES.map((e) => e.id));
  assert.equal(exIds.size, SAMPLE_EXERCISES.length, 'Không được trùng ID bài tập');
  const fdIds = new Set(SAMPLE_FOODS.map((f) => f.id));
  assert.equal(fdIds.size, SAMPLE_FOODS.length, 'Không được trùng ID thực phẩm');

  const smithExercises = SAMPLE_EXERCISES.filter((e) => /smith/i.test(e.name));
  assert.ok(smithExercises.length >= 18, `Cần >= 18 bài máy Smith, thực tế ${smithExercises.length}`);
});

test('Quy đổi Sống ↔ Chín 1 chạm: 100g Thịt lợn thăn (Chín/Sống) → Ức gà & Đùi gà (Sống/Chín)', () => {
  const pork = SAMPLE_FOODS.find((f) => f.name === 'Thăn lợn nạc');
  const chickenBreast = SAMPLE_FOODS.find((f) => f.name === 'Ức gà thịt');
  const chickenThigh = SAMPLE_FOODS.find((f) => f.name === 'Đùi gà thịt');
  assert.ok(pork && chickenBreast && chickenThigh);

  // 100g Thăn lợn nạc CHÍN (yield 0.74 => ~135.1g sống => ~28.4g Đạm) → đổi sang Ức gà SỐNG (23g Đạm/100g)
  const r1 = L.convertFoodRawCooked({
    sourceFood: pork,
    sourceGrams: 100,
    sourceState: 'cooked',
    targetFood: chickenBreast,
    targetState: 'raw',
    matchBy: 'protein',
    sourceMeta: getRawCookedMeta(pork),
    targetMeta: getRawCookedMeta(chickenBreast),
  });
  assert.equal(r1.ok, true);
  assert.ok(r1.source.rawGrams > 130 && r1.source.rawGrams < 140, `100g lợn chín phải ~135g sống, thực tế ${r1.source.rawGrams}`);
  assert.ok(r1.target.rawGrams > 118 && r1.target.rawGrams < 128, `Cần ~123g ức gà sống, thực tế ${r1.target.rawGrams}`);
  assert.ok(r1.target.cookedGrams > 88 && r1.target.cookedGrams < 96, `Tương đương ~92g ức gà chín, thực tế ${r1.target.cookedGrams}`);
  assert.ok(Math.abs(r1.target.p - r1.source.p) <= 0.5, 'Đạm nguồn và đích phải khớp nhau');

  // Đổi sang Đùi gà CHÍN (yield 0.75)
  const r2 = L.convertFoodRawCooked({
    sourceFood: pork,
    sourceGrams: 100,
    sourceState: 'raw',
    targetFood: chickenThigh,
    targetState: 'cooked',
    matchBy: 'protein',
    sourceMeta: getRawCookedMeta(pork),
    targetMeta: getRawCookedMeta(chickenThigh),
  });
  assert.equal(r2.ok, true);
  assert.ok(r2.target.grams < r2.target.rawGrams, 'Trọng lượng đùi gà chín phải nhỏ hơn đùi gà sống');

  // Đổi Gạo trắng sống 100g ↔ Cơm trắng chín (~270g)
  const rawRice = SAMPLE_FOODS.find((f) => f.name === 'Gạo trắng');
  const cookedRice = SAMPLE_FOODS.find((f) => f.name === 'Cơm trắng');
  const r3 = L.convertFoodRawCooked({
    sourceFood: rawRice,
    sourceGrams: 100,
    sourceState: 'raw',
    targetFood: cookedRice,
    targetState: 'cooked',
    matchBy: 'carb',
    sourceMeta: getRawCookedMeta(rawRice),
    targetMeta: getRawCookedMeta(cookedRice),
  });
  assert.equal(r3.ok, true);
  assert.ok(r3.target.grams >= 250 && r3.target.grams <= 310, `100g gạo sống phải đổi ra ~280g cơm chín, thực tế ${r3.target.grams}`);
});

test('Gợi ý món & combo bù Macro còn thiếu cuối ngày', () => {
  const combos = L.suggestMacroFillers(SAMPLE_FOODS, { kcal: 420, protein: 35, carb: 48, fat: 8 }, { maxResults: 6 });
  assert.ok(combos.length >= 3, `Phải có ít nhất 3 gợi ý bù macro, thực tế ${combos.length}`);
  assert.ok(combos[0].matchScore >= 60);
  assert.ok(combos[0].total.p >= 20, 'Combo gợi ý phải bù đáng kể lượng Đạm thiếu');

  // Khi đã đủ mục tiêu
  const empty = L.suggestMacroFillers(SAMPLE_FOODS, { kcal: 10, protein: 2, carb: 3, fat: 1 });
  assert.equal(empty.length, 0);
});

test('Đường trung bình cân nặng 7 ngày (Moving Average) làm mượt dao động nước', () => {
  const base = L.parseISODate('2026-12-15').getTime();
  const pts = [75.0, 75.4, 74.8, 75.1, 74.6, 74.9, 74.4, 74.2, 74.5, 74.0].map((y, i) => ({
    x: base + i * 86400000,
    y,
    label: `D${i + 1}`,
  }));
  const ma = L.movingAveragePoints(pts, 7);
  assert.equal(ma.points.length, pts.length);
  assert.ok(ma.latest < 74.7 && ma.latest > 74.2, `TB 7 ngày cuối phải quanh 74.46, thực tế ${ma.latest}`);
  assert.ok(ma.delta7 !== null && ma.delta7 < 0, 'Xu hướng 7 ngày phải là giảm cân');
});

test('Bản đồ Volume nhóm cơ theo tuần phân loại đúng vùng tối ưu 10–20 set', () => {
  const bench = SAMPLE_EXERCISES.find((e) => e.name === 'Barbell Bench Press');
  const smithSquat = SAMPLE_EXERCISES.find((e) => e.name.includes('Smith Machine Squat'));
  assert.ok(bench && smithSquat);
  const mkSets = (n) => Array.from({ length: n }, () => ({ weight: 80, reps: 8, done: true }));
  const sessions = [
    { id: 's1', date: '2026-12-29', entries: [{ exerciseId: bench.id, name: bench.name, sets: mkSets(6) }] },
    { id: 's2', date: '2026-12-31', entries: [{ exerciseId: bench.id, name: bench.name, sets: mkSets(6) }, { exerciseId: smithSquat.id, name: smithSquat.name, sets: mkSets(4) }] },
  ];
  const mv = L.weeklyMuscleVolume(sessions, SAMPLE_EXERCISES, { mode: 'week', today: '2026-12-31' });
  const chest = mv.find((x) => x.muscle === 'Ngực');
  const legs = mv.find((x) => x.muscle === 'Chân & Mông');
  const back = mv.find((x) => x.muscle === 'Lưng');
  assert.equal(chest.sets, 12);
  assert.equal(chest.status, 'optimal');
  assert.equal(legs.sets, 4);
  assert.equal(legs.status, 'low');
  assert.equal(back.sets, 0);
  assert.equal(back.status, 'zero');
});
