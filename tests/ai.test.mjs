// tests/ai.test.mjs — Kiểm thử đơn vị 100% Offline cho offlineCoachPlaybook.js (192 kịch bản),
// ai_coach.js (buildCoachContext, evaluateOfflinePlaybook, runOfflineAdvisor, Post-Workout Review, End-of-Cycle Review).
import test from 'node:test';
import assert from 'node:assert/strict';

import { OFFLINE_PLAYBOOK, PLAYBOOK_TAGS, PLAYBOOK_COUNT } from '../offlineCoachPlaybook.js';
import {
  buildCoachContext,
  evaluateOfflinePlaybook,
  runOfflineAdvisor,
  buildPostWorkoutReview,
  buildCycleReview,
} from '../ai_coach.js';
import { defaultSettings } from '../db.js';
import { SAMPLE_EXERCISES, SAMPLE_FOODS, SAMPLE_TEMPLATES } from '../seed.js';

function makeBaseState(overrides = {}) {
  const settings = defaultSettings();
  return {
    today: '2026-12-31',
    settings,
    exercises: SAMPLE_EXERCISES,
    foods: SAMPLE_FOODS,
    templates: SAMPLE_TEMPLATES,
    sessions: [],
    weights: [
      { date: '2026-12-10', kg: 75.5, bf: 19.8, waist: 84, steps: 7000 },
      { date: '2026-12-28', kg: 74.2, bf: 19.0, waist: 82.8, steps: 6800 },
      { date: '2026-12-30', kg: 74.1, bf: 19.0, waist: 82.8, steps: 6900 },
    ],
    w: { session: null },
    ...overrides,
  };
}

test('Offline Advice Playbook: >= 180 kịch bản độc lập, ID không trùng, đủ 12 nhóm tag', () => {
  assert.ok(PLAYBOOK_COUNT >= 180, `Cần >= 180 kịch bản, thực tế ${PLAYBOOK_COUNT}`);
  const ids = new Set();
  const tagsPresent = new Set();
  for (const r of OFFLINE_PLAYBOOK) {
    assert.ok(r.id && !ids.has(r.id), `Trùng hoặc thiếu id: ${r.id}`);
    ids.add(r.id);
    assert.ok(r.title && r.diagnosis && Array.isArray(r.steps) && r.steps.length >= 1, `Kịch bản thiếu nội dung: ${r.id}`);
    assert.equal(typeof r.match, 'function', `Thiếu hàm match ở ${r.id}`);
    tagsPresent.add(r.tag);
  }
  for (const required of ['binge', 'deficit', 'micros', 'reps', 'load', 'rpe', 'tempo', 'technique', 'bodyweight', 'recovery', 'plan', 'cycle']) {
    assert.ok(tagsPresent.has(required), `Thiếu nhóm tag bắt buộc: ${required}`);
  }
  assert.ok(PLAYBOOK_TAGS.length >= 12);
});

test('Cố vấn Offline: phát hiện ăn xả / vượt kcal-carb-fat & thiếu protein', () => {
  const st = makeBaseState();
  const bingeLogs = [
    { date: '2026-12-31', meal: 'lunch', name: 'Lẩu nướng buffet', grams: 1, unit: 'serving', kcal: 1650, p: 60, c: 160, f: 85, fiber: 6 },
    { date: '2026-12-31', meal: 'dinner', name: 'Trà sữa trân châu + bánh', grams: 1, unit: 'serving', kcal: 1300, p: 20, c: 195, f: 45, fiber: 3 },
  ];
  const ctxBinge = buildCoachContext(st, bingeLogs, { flags: ['binge'] });
  const mBinge = evaluateOfflinePlaybook(ctxBinge, { limit: 5 });
  assert.ok(mBinge.some((r) => r.id === 'nut_binge_heavy' || r.tag === 'binge'), 'Phải nhận diện xả bữa/vượt calo');

  const lowProtLogs = [
    { date: '2026-12-31', meal: 'breakfast', name: 'Bánh mì không', grams: 150, unit: '100g', kcal: 420, p: 12, c: 82, f: 4, fiber: 3 },
    { date: '2026-12-31', meal: 'lunch', name: 'Cơm rau luộc', grams: 400, unit: '100g', kcal: 560, p: 14, c: 115, f: 5, fiber: 8 },
    { date: '2026-12-31', meal: 'dinner', name: 'Miến xào rau', grams: 300, unit: '100g', kcal: 480, p: 12, c: 88, f: 9, fiber: 5 },
  ];
  const ctxProt = buildCoachContext(st, lowProtLogs);
  const mProt = evaluateOfflinePlaybook(ctxProt, { limit: 5 });
  assert.ok(mProt.some((r) => r.id === 'nut_protein_critical' || r.id === 'nut_protein_cut_risk'), 'Phải cảnh báo thiếu đạm');
});

test('Cố vấn Offline: phát hiện tụt rep đột ngột, RPE nhảy vọt, tempo lệch & ngủ kém', () => {
  const prevSession = {
    id: 's1',
    date: '2026-12-24',
    name: 'Push',
    entries: [
      {
        exerciseId: 'ex_1_9_barbell_bench_press',
        name: 'Barbell Bench Press',
        repTarget: '6-8',
        sets: [
          { weight: 80, reps: 8, rpe: 8, tempo: '3-1-1-0', done: true },
          { weight: 80, reps: 8, rpe: 8, tempo: '3-1-1-0', done: true },
        ],
      },
    ],
  };
  const curSession = {
    id: 's2',
    date: '2026-12-31',
    name: 'Push',
    entries: [
      {
        exerciseId: 'ex_1_9_barbell_bench_press',
        name: 'Barbell Bench Press',
        repTarget: '6-8',
        sets: [
          { weight: 80, reps: 5, rpe: 9.8, tempo: '1-0-1-0', done: true, feel: 'heavy' },
          { weight: 80, reps: 4, rpe: 10, tempo: '1-0-1-0', done: true, feel: 'heavy' },
        ],
      },
    ],
  };
  const st = makeBaseState({ sessions: [prevSession, curSession] });
  const ctx = buildCoachContext(st, [], { flags: ['sleep'], note: 'hôm qua ngủ 5h mệt mỏi' });
  assert.equal(ctx.workout.maxRepDrop, 3);
  assert.ok(ctx.workout.maxRpeSpike >= 1.5);
  assert.ok(ctx.workout.rushedTempoCount >= 1);
  const matches = evaluateOfflinePlaybook(ctx, { limit: 6 });
  assert.ok(matches.some((r) => r.tag === 'reps' || r.tag === 'rpe' || r.tag === 'recovery'), 'Phải khớp quy tắc tụt rep / RPE / ngủ kém');
});

test('Cố vấn Offline: phân biệt cân nhảy đột ngột (Nước vs Mỡ) chạy hoàn toàn cục bộ', () => {
  const st = makeBaseState({
    weights: [
      { date: '2026-12-28', kg: 74.0, bf: 19.0, steps: 7000 },
      { date: '2026-12-30', kg: 75.2, bf: 19.0, steps: 4200, note: 'Tối ăn lẩu mặn' },
    ],
  });
  const res = runOfflineAdvisor({ state: st, todayFoodLogs: [] });
  assert.equal(res.mode, 'offline');
  assert.ok(res.ctx.body.shortDeltaKg >= 1.0);
  assert.ok(res.playbookMatches.some((r) => r.id === 'bw_water_spike'), 'Phải nhận diện cân nhảy nước');
});

test('Post-Workout Review & End-of-Cycle Review: so sánh buổi trước, PR mới & tổng kết chu kỳ', () => {
  const sPrev = {
    id: 's_prev',
    date: '2026-12-25',
    templateId: 'tpl_push_a',
    name: 'Push A',
    entries: [
      {
        exerciseId: 'ex_1_9_barbell_bench_press',
        name: 'Barbell Bench Press',
        sets: [
          { weight: 80, reps: 8, rpe: 8, done: true, feel: 'ok' },
          { weight: 80, reps: 8, rpe: 8.5, done: true, feel: 'ok' },
        ],
      },
    ],
  };
  const sCur = {
    id: 's_cur',
    date: '2026-12-31',
    templateId: 'tpl_push_a',
    name: 'Push A',
    entries: [
      {
        exerciseId: 'ex_1_9_barbell_bench_press',
        name: 'Barbell Bench Press',
        sets: [
          { weight: 85, reps: 8, rpe: 8, done: true, feel: 'light' },
          { weight: 85, reps: 8, rpe: 8.5, done: true, feel: 'ok' },
        ],
      },
    ],
  };
  const rev = buildPostWorkoutReview(sCur, [sPrev, sCur], SAMPLE_EXERCISES);
  assert.ok(rev.volDiffKg > 0 && rev.volDiffPct > 5, 'Volume phải tăng rõ so với buổi trước');
  assert.equal(rev.progressed, 1);
  assert.equal(rev.prs.length, 1, 'Phải phát hiện 1 PR mới cho Barbell Bench Press');
  assert.equal(rev.verdictTone, 'ok');

  // Tổng kết chu kỳ khi hoàn thành trọn 6 buổi PPL trong 7 ngày
  const fullCycleSessions = SAMPLE_TEMPLATES.map((t, i) => ({
    id: `cyc_${i}`,
    date: `2026-12-${25 + i}`,
    templateId: t.id,
    name: t.name,
    entries: [
      {
        exerciseId: t.exercises[0].exerciseId,
        name: SAMPLE_EXERCISES.find((e) => e.id === t.exercises[0].exerciseId)?.name || 'Exercise',
        sets: [
          { weight: 60 + i * 5, reps: 10, rpe: 8, done: true },
          { weight: 60 + i * 5, reps: 10, rpe: 8, done: true },
        ],
      },
    ],
  }));
  const st = makeBaseState({ sessions: fullCycleSessions });
  const cr = buildCycleReview(st, [
    { date: '2026-12-30', meal: 'lunch', name: 'Ức gà thịt', grams: 200, unit: '100g', kcal: 1950, p: 135, c: 210, f: 52, fiber: 28 },
  ]);
  assert.equal(cr.completedFullRotation, true, 'Phải nhận diện đã hoàn thành trọn 1 vòng lịch PPL');
  assert.equal(cr.cycleReady, true);
  assert.ok(cr.actions.length >= 1);
  assert.ok(cr.muscleBalance.length >= 3);
});
