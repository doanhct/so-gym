// tests/features_v26.test.mjs — Kiểm thử đơn vị cho bản nâng cấp tổng thể v2.6.0:
// 1. Kho 40 Giáo án mẫu (workoutTemplates.js): đủ 5 nhóm mục tiêu, 0 bài tập lỗi ID/trống, buildTemplatesFromProgram.
// 2. Bảng 10 Vi chất cốt lõi & Gợi ý thực phẩm bù vi chất khớp Macro còn lại (micronutrientMapper.js).
// 3. Cảnh báo ăn uống đơn điệu 3–7 ngày (analyzeDietaryDiversity).
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  WORKOUT_PROGRAMS,
  WORKOUT_PROGRAM_COUNT,
  TEMPLATE_GOAL_FILTERS,
  TEMPLATE_FREQ_FILTERS,
  MAXIMALIST_NOTE,
  buildTemplatesFromProgram,
} from '../workoutTemplates.js';
import {
  MICRONUTRIENTS,
  SUPPLEMENT_TICKS,
  calculateDailyMicronutrients,
  suggestFoodsForMicronutrient,
  analyzeDietaryDiversity,
} from '../micronutrientMapper.js';
import { SAMPLE_EXERCISES, SAMPLE_FOODS, SAMPLE_TEMPLATES } from '../seed.js';

test('Kho Giáo án mẫu: đủ 40 giáo án across 5 nhóm mục tiêu, 0 bài tập lỗi ID/trống', () => {
  assert.equal(WORKOUT_PROGRAM_COUNT, 40, `Cần đúng 40 giáo án, thực tế ${WORKOUT_PROGRAM_COUNT}`);
  const exIds = new Set(SAMPLE_EXERCISES.map((e) => e.id));
  const progIds = new Set();
  const goalCounts = {};

  for (const p of WORKOUT_PROGRAMS) {
    assert.ok(p.id && !progIds.has(p.id), `Trùng ID giáo án: ${p.id}`);
    progIds.add(p.id);
    assert.ok(p.name && p.split && p.summary && p.estSetsPerWeek, `Thiếu metadata cho ${p.id}`);
    assert.ok(p.daysPerWeek >= 2 && p.daysPerWeek <= 6, `Số buổi không hợp lệ ở ${p.id}: ${p.daysPerWeek}`);
    assert.ok(Array.isArray(p.days) && p.days.length >= 2, `Thiếu buổi tập ở ${p.id}`);
    goalCounts[p.goal] = (goalCounts[p.goal] || 0) + 1;

    for (const d of p.days) {
      assert.ok(d.name && Array.isArray(d.exercises) && d.exercises.length >= 3, `Buổi ${d.name} ở ${p.id} quá ít bài`);
      for (const te of d.exercises) {
        assert.ok(exIds.has(te.exerciseId), `Bài tập lỗi ID trong ${p.id}/${d.name}: ${te.exerciseId}`);
        assert.ok(te.sets >= 1 && te.reps && te.rpe && te.tempo && te.rest >= 30, `Thiếu thông số bài ${te.exerciseId} trong ${p.id}`);
      }
    }
  }

  for (const g of ['balanced', 'spec', 'strength', 'cut_busy', 'maximalist']) {
    assert.ok(goalCounts[g] >= 4, `Nhóm ${g} cần >= 4 giáo án, thực tế ${goalCounts[g]}`);
  }
  assert.equal(TEMPLATE_GOAL_FILTERS.length, 6);
  assert.equal(TEMPLATE_FREQ_FILTERS.length, 5);
  assert.ok(MAXIMALIST_NOTE.includes('Deload'));

  // Kiểm tra buildTemplatesFromProgram cho cả chế độ replace & append
  const ul6 = WORKOUT_PROGRAMS.find((p) => p.goal === 'balanced' && p.daysPerWeek === 6 && /Upper \/ Lower/i.test(p.name));
  assert.ok(ul6 && ul6.daysPerWeek === 6, 'Phải có giáo án Upper / Lower 6 buổi');
  const rep = buildTemplatesFromProgram(ul6, { mode: 'replace' });
  assert.equal(rep.length, 6);
  const app = buildTemplatesFromProgram(ul6, { mode: 'append', startOrder: 6 });
  assert.equal(app.length, 6);
  assert.equal(app[0].order, 6);
  assert.equal(app[0].weekday, null, 'Thêm mới không được ghi đè ngày cố định của lịch cũ');
});

test('Lịch mặc định chỉ còn PPL 6 buổi (bỏ PT Nguyễn Công 4 buổi khỏi lịch kích hoạt mặc định)', () => {
  assert.equal(SAMPLE_TEMPLATES.length, 6);
  assert.equal(SAMPLE_TEMPLATES.some((t) => t.id.startsWith('tpl_pt_')), false);
});

test('Vi chất cốt lõi (10 thanh) + Tick viên uống bổ sung + Gợi ý bù vi chất khớp Macro', () => {
  assert.equal(MICRONUTRIENTS.length, 10);
  assert.equal(SUPPLEMENT_TICKS.length, 3);

  const dayLogs = [
    { date: '2026-12-31', meal: 'lunch', foodId: 'f_uc_ga', name: 'Ức gà thịt', grams: 200, unit: '100g', kcal: 220, p: 46, c: 0, f: 2.5, fiber: 0 },
    { date: '2026-12-31', meal: 'lunch', foodId: 'f_com_trang', name: 'Cơm trắng', grams: 250, unit: '100g', kcal: 325, p: 6.5, c: 71, f: 0.7, fiber: 1 },
  ];
  const base = calculateDailyMicronutrients(dayLogs, SAMPLE_FOODS, {});
  assert.equal(base.items.length, 10);
  const vitDBase = base.items.find((x) => x.key === 'vitD');
  const om3Base = base.items.find((x) => x.key === 'omega3');
  assert.ok(vitDBase.pct < 30 && om3Base.pct < 30, 'Chỉ ăn ức gà + cơm trắng phải thiếu Vit D & Omega-3');

  // Tick Vitamin D3 & Omega-3 -> phải đạt 100% (status = 'ok')
  const withSupps = calculateDailyMicronutrients(dayLogs, SAMPLE_FOODS, { vitD3: true, omega3: true });
  assert.ok(withSupps.items.find((x) => x.key === 'vitD').pct >= 100);
  assert.ok(withSupps.items.find((x) => x.key === 'omega3').pct >= 100);

  // Gợi ý bù Vitamin A khi gần hết Carb & Calo -> ưu tiên rau xanh/cà rốt ít carb thay vì khoai lang
  const tightCarb = suggestFoodsForMicronutrient('vitA', { kcal: 100, p: 25, c: 8, f: 5 }, SAMPLE_FOODS, { limit: 5 });
  assert.ok(tightCarb.length >= 3, 'Phải trả về 3–5 món gợi ý');
  assert.ok(tightCarb[0].macros.c <= 15, `Khi sát Carb, gợi ý #1 (${tightCarb[0].food.name}) phải ít Carb (${tightCarb[0].macros.c}g)`);

  // Khi dư nhiều Carb & Calo -> khoai lang / nguồn giàu Vit A giàu carb có thể lên top
  const plentyCarb = suggestFoodsForMicronutrient('vitA', { kcal: 800, p: 40, c: 120, f: 25 }, SAMPLE_FOODS, { limit: 5 });
  assert.ok(plentyCarb.length >= 3);
});

test('Cảnh báo ăn uống đơn điệu (Dietary Diversity Detector 3–7 ngày)', () => {
  const monoLogs = [];
  for (let d = 25; d <= 29; d++) {
    const iso = `2026-12-${d}`;
    monoLogs.push(
      { date: iso, meal: 'lunch', name: 'Ức gà thịt', grams: 250, kcal: 275, p: 57, c: 0, f: 3 },
      { date: iso, meal: 'lunch', name: 'Cơm trắng', grams: 300, kcal: 390, p: 8, c: 85, f: 1 },
      { date: iso, meal: 'dinner', name: 'Ức gà thịt', grams: 250, kcal: 275, p: 57, c: 0, f: 3 },
      { date: iso, meal: 'dinner', name: 'Cơm trắng', grams: 300, kcal: 390, p: 8, c: 85, f: 1 },
    );
  }
  const div = analyzeDietaryDiversity(monoLogs, { kcal: 2000, protein: 130, carb: 220, fat: 55 });
  assert.equal(div.hasWarning, true);
  assert.equal(div.monotonyProtein, true, 'Phải phát hiện lặp đạm từ thịt gà >72%');
  assert.equal(div.chronicLowFat, true, 'Phải phát hiện Fat thấp liên tục');
  assert.ok(div.missingVegDays >= 4, 'Phải phát hiện thiếu rau củ/trái cây');
  assert.ok(div.alerts.length >= 2);
});
