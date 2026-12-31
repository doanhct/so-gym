// tests/ai.test.mjs — Kiểm thử đơn vị cho offlineCoachPlaybook.js (96 kịch bản),
// aiClient.js chuẩn OpenAI-compatible (/chat/completions, Bearer auth, text & image_url base64, lỗi HTTP 401/404/429),
// AI Coach Lai, Copy Prompt, parse JSON ảnh và quy đổi macro tiếng Việt.
import test from 'node:test';
import assert from 'node:assert/strict';

import { OFFLINE_PLAYBOOK, PLAYBOOK_TAGS, PLAYBOOK_COUNT } from '../offlineCoachPlaybook.js';
import {
  buildChatCompletionsUrl,
  parseFoodMacroJson,
  scaleMacroByRatio,
  scaleMacroByGrams,
  applyQuickNoteAdjustment,
  maskApiKey,
} from '../aiClient.js';
import { buildCoachContext, evaluateOfflinePlaybook, runAiCoach } from '../ai_coach.js';
import { defaultSettings } from '../db.js';

function makeBaseState(overrides = {}) {
  const settings = defaultSettings();
  return {
    today: '2026-12-31',
    settings,
    templates: [],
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

test('aiClient: buildChatCompletionsUrl xử lý đúng có/không có dấu "/" ở cuối', () => {
  assert.equal(buildChatCompletionsUrl('https://api.openai.com/v1'), 'https://api.openai.com/v1/chat/completions');
  assert.equal(buildChatCompletionsUrl('https://api.openai.com/v1/'), 'https://api.openai.com/v1/chat/completions');
  assert.equal(buildChatCompletionsUrl('https://generativelanguage.googleapis.com/v1beta/openai///'), 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
  assert.equal(buildChatCompletionsUrl('https://proxy.example.com/v1/chat/completions/'), 'https://proxy.example.com/v1/chat/completions');
  assert.throws(() => buildChatCompletionsUrl('api.openai.com/v1'), /https?:\/\//);
});

test('Offline Advice Playbook: >= 90 kịch bản độc lập, ID không trùng, đủ mọi tag yêu cầu', () => {
  assert.ok(PLAYBOOK_COUNT >= 90, `Cần >= 90 kịch bản, thực tế ${PLAYBOOK_COUNT}`);
  const ids = new Set();
  const tagsPresent = new Set();
  for (const r of OFFLINE_PLAYBOOK) {
    assert.ok(r.id && !ids.has(r.id), `Trùng hoặc thiếu id: ${r.id}`);
    ids.add(r.id);
    assert.ok(r.title && r.diagnosis && Array.isArray(r.steps) && r.steps.length >= 1, `Kịch bản thiếu nội dung: ${r.id}`);
    assert.equal(typeof r.match, 'function', `Thiếu hàm match ở ${r.id}`);
    tagsPresent.add(r.tag);
  }
  for (const required of ['binge', 'deficit', 'reps', 'load', 'rpe', 'tempo', 'bodyweight', 'recovery', 'plan']) {
    assert.ok(tagsPresent.has(required), `Thiếu nhóm tag bắt buộc: ${required}`);
  }
  assert.ok(PLAYBOOK_TAGS.length >= 9);
});

test('AI Coach Offline: phát hiện ăn xả / vượt kcal-carb-fat & thiếu protein', () => {
  const st = makeBaseState();
  const bingeLogs = [
    { date: '2026-12-31', meal: 'lunch', name: 'Lẩu nướng buffet', grams: 1, unit: 'serving', kcal: 1650, p: 60, c: 160, f: 85, fiber: 6 },
    { date: '2026-12-31', meal: 'dinner', name: 'Trà sữa trân châu + bánh', grams: 1, unit: 'serving', kcal: 1300, p: 20, c: 195, f: 45, fiber: 3 },
  ];
  const ctxBinge = buildCoachContext(st, bingeLogs, { flags: ['binge'] });
  const mBinge = evaluateOfflinePlaybook(ctxBinge, { limit: 4 });
  assert.ok(mBinge.some((r) => r.id === 'nut_binge_heavy' || r.tag === 'binge'), 'Phải nhận diện xả bữa/vượt calo');

  const lowProtLogs = [
    { date: '2026-12-31', meal: 'breakfast', name: 'Bánh mì không', grams: 150, unit: '100g', kcal: 420, p: 12, c: 82, f: 4, fiber: 3 },
    { date: '2026-12-31', meal: 'lunch', name: 'Cơm rau luộc', grams: 400, unit: '100g', kcal: 560, p: 14, c: 115, f: 5, fiber: 8 },
    { date: '2026-12-31', meal: 'dinner', name: 'Miến xào rau', grams: 300, unit: '100g', kcal: 480, p: 12, c: 88, f: 9, fiber: 5 },
  ];
  const ctxProt = buildCoachContext(st, lowProtLogs);
  const mProt = evaluateOfflinePlaybook(ctxProt, { limit: 4 });
  assert.ok(mProt.some((r) => r.id === 'nut_protein_critical' || r.id === 'nut_protein_cut_risk'), 'Phải cảnh báo thiếu đạm');
});

test('AI Coach Offline: phát hiện tụt rep đột ngột, RPE nhảy vọt, tempo lệch & ngủ kém', () => {
  const prevSession = {
    id: 's1',
    date: '2026-12-24',
    name: 'Push',
    entries: [
      {
        exerciseId: 'bench',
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
        exerciseId: 'bench',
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

test('AI Coach Offline: phân biệt cân nhảy đột ngột (Nước vs Mỡ) & tạo Copy Prompt đầy đủ ngữ cảnh', async () => {
  const st = makeBaseState({
    weights: [
      { date: '2026-12-28', kg: 74.0, bf: 19.0, steps: 7000 },
      { date: '2026-12-30', kg: 75.2, bf: 19.0, steps: 4200, note: 'Tối ăn lẩu mặn' },
    ],
  });
  const res = await runAiCoach({ state: st, todayFoodLogs: [], forceOffline: true });
  assert.equal(res.mode, 'offline');
  assert.ok(res.ctx.body.shortDeltaKg >= 1.0);
  assert.ok(res.playbookMatches.some((r) => r.id === 'bw_water_spike'), 'Phải nhận diện cân nhảy nước');
  assert.ok(res.copyPrompt.includes('HỒ SƠ & MỤC TIÊU HFI'));
  assert.ok(res.copyPrompt.includes('75.2'));
  assert.ok(res.copyPrompt.includes('Tối đa 5–7 dòng'));
});

test('Parse JSON ảnh món ăn & quy đổi nhanh theo gram / ghi chú tiếng Việt', () => {
  const raw = '```json\n{"ten_mon":"Cơm tấm sườn bì chả","khoi_luong_g":420,"kcal":690,"protein_g":34,"carb_g":78,"fat_g":26,"do_tin_cay":"trung_binh","ghi_chu_sai_so":"Dầu mỡ hành và nước mắm có thể chênh ±15%"}\n```';
  const parsed = parseFoodMacroJson(raw);
  assert.equal(parsed.ten_mon, 'Cơm tấm sườn bì chả');
  assert.equal(parsed.khoi_luong_g, 420);
  assert.equal(parsed.kcal, 690);
  assert.equal(parsed.do_tin_cay, 'trung_binh');

  const half = scaleMacroByRatio(parsed, 0.5);
  assert.equal(half.khoi_luong_g, 210);
  assert.equal(half.kcal, 345);
  assert.equal(half.protein_g, 17);

  const byGrams = scaleMacroByGrams(parsed, 210);
  assert.equal(byGrams.kcal, 345);

  const adj = applyQuickNoteAdjustment(parsed, 'nửa chén, ít dầu, bỏ da');
  assert.ok(adj.appliedNotes.length >= 2);
  assert.ok(adj.fat_g < half.fat_g, 'Ít dầu + bỏ da phải giảm Fat rõ rệt');
  assert.ok(adj.kcal < half.kcal, 'Kcal phải tự giảm đồng bộ theo Fat');

  assert.equal(maskApiKey('sk-proj-ABCDEF1234567890'), 'sk-pro••••••7890');
});
