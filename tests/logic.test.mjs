// Kiểm thử logic thuần bằng Node (node --test). Không cần trình duyệt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../logic.js';
import { buildSampleData, SAMPLE_FOODS, SAMPLE_TEMPLATES, SAMPLE_EXERCISES } from '../seed.js';
import { defaultSettings, normalizeSettings } from '../db.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);

test('BMR Mifflin-St Jeor: nam & nữ', () => {
  close(L.calcBMR({ sex: 'male', weight: 75, height: 175, age: 28 }), 1708.75);
  close(L.calcBMR({ sex: 'female', weight: 60, height: 165, age: 30 }), 1320.25);
});

test('TDEE = BMR × hệ số vận động', () => {
  close(L.calcTDEE({ sex: 'male', weight: 75, height: 175, age: 28, activity: 'moderate' }), 1708.75 * 1.55);
  close(L.calcTDEE({ sex: 'female', weight: 60, height: 165, age: 30, activity: 'sedentary' }), 1320.25 * 1.2);
  close(L.calcTDEE({ sex: 'male', weight: 75, height: 175, age: 28, activity: 'very' }), 1708.75 * 1.9);
});

test('Mục tiêu calo & macro: siết / giữ / xả', () => {
  const cut = L.calcTargets({ sex: 'male', weight: 75, height: 175, age: 28, activity: 'moderate', goal: 'cut' });
  assert.deepEqual(cut, { bmr: 1709, tdee: 2649, kcal: 2119, protein: 165, carb: 232, fat: 59 });

  const keep = L.calcTargets({ sex: 'female', weight: 60, height: 165, age: 30, activity: 'sedentary', goal: 'maintain' });
  assert.deepEqual(keep, { bmr: 1320, tdee: 1584, kcal: 1584, protein: 108, carb: 180, fat: 48 });

  const bulk = L.calcTargets({ sex: 'male', weight: 75, height: 175, age: 28, activity: 'moderate', goal: 'bulk' });
  assert.equal(bulk.kcal, Math.round(1708.75 * 1.55 * 1.1)); // 2913
  assert.equal(bulk.protein, 150);

  // Macro phải cộng lại ≈ calo mục tiêu (sai số làm tròn ≤ 6 kcal)
  for (const t of [cut, keep, bulk]) {
    assert.ok(Math.abs(L.kcalFromMacros(t.protein, t.carb, t.fat) - t.kcal) <= 6, JSON.stringify(t));
  }
});

test('Macro thực phẩm theo gram & cộng dồn', () => {
  const ga = SAMPLE_FOODS.find((f) => f.id === 'f_uc_ga');
  assert.deepEqual(L.calcFoodMacros(ga, 150), { kcal: 248, p: 46.5, c: 0, f: 5.4 });
  const com = SAMPLE_FOODS.find((f) => f.id === 'f_com');
  assert.deepEqual(L.calcFoodMacros(com, 200), { kcal: 260, p: 5.4, c: 56, f: 0.6 });
  assert.deepEqual(L.sumMacros([L.calcFoodMacros(ga, 150), L.calcFoodMacros(com, 200)]), { kcal: 508, p: 51.9, c: 56, f: 6 });
  assert.deepEqual(L.calcFoodMacros(ga, '0'), { kcal: 0, p: 0, c: 0, f: 0 });
});

test('Dữ liệu thực phẩm mẫu hợp lý (kcal ≈ 4P+4C+9F, cho phép lệch do chất xơ)', () => {
  for (const f of SAMPLE_FOODS) {
    const k = L.kcalFromMacros(f.p, f.c, f.f);
    const tol = Math.max(10, f.kcal * 0.2);
    assert.ok(Math.abs(k - f.kcal) <= tol, `${f.name}: ${f.kcal} vs ${k}`);
  }
});

test('parseNum chấp nhận dấu phẩy thập phân kiểu Việt Nam', () => {
  assert.equal(L.parseNum('82,5'), 82.5);
  assert.equal(L.parseNum(' 100 '), 100);
  assert.equal(L.parseNum(''), null);
  assert.equal(L.parseNum('abc'), null);
  assert.equal(L.parseNum(null), null);
});

test('Volume chỉ tính set đã hoàn thành', () => {
  const session = {
    entries: [
      { exerciseId: 'a', sets: [
        { weight: 100, reps: 5, done: true },
        { weight: 100, reps: 5, done: true },
        { weight: 100, reps: 4, done: false },
      ] },
      { exerciseId: 'b', sets: [{ weight: '20', reps: '10', done: true }] },
    ],
  };
  assert.equal(L.sessionVolume(session), 1200);
  const st = L.sessionStats(session);
  assert.equal(st.setsDone, 3);
  assert.equal(st.setsTotal, 4);
  assert.equal(st.reps, 20);
});

test('Tuần bắt đầu từ Thứ hai & volume theo tuần', () => {
  assert.equal(L.startOfWeek('2026-12-30'), '2026-12-28'); // T4 → T2
  assert.equal(L.startOfWeek('2027-01-03'), '2026-12-28'); // CN thuộc tuần trước
  assert.equal(L.startOfWeek('2026-12-28'), '2026-12-28');
  const mk = (date, w, r) => ({ date, entries: [{ exerciseId: 'x', sets: [{ weight: w, reps: r, done: true }] }] });
  const wk = L.weeklyVolume([mk('2026-12-27', 100, 10), mk('2026-12-28', 50, 10), mk('2026-12-30', 60, 5)], 3, '2026-12-30');
  assert.deepEqual(wk.map((w) => w.weekStart), ['2026-12-14', '2026-12-21', '2026-12-28']);
  assert.deepEqual(wk.map((w) => w.volume), [0, 1000, 800]);
  assert.deepEqual(wk.map((w) => w.sessions), [0, 1, 2]);
});

test('e1RM (Epley) & PR', () => {
  assert.equal(L.e1rm(100, 5), 116.7);
  assert.equal(L.e1rm(100, 1), 100);
  assert.equal(L.e1rm(0, 5), 0);
  const sessions = [
    { date: '2026-12-01', entries: [{ exerciseId: 'sq', name: 'Squat', sets: [{ weight: 100, reps: 5, done: true }, { weight: 110, reps: 2, done: true }] }] },
    { date: '2026-12-08', entries: [{ exerciseId: 'sq', name: 'Squat', sets: [{ weight: 110, reps: 3, done: true }, { weight: 120, reps: 1, done: false }] }] },
  ];
  const [pr] = L.personalRecords(sessions);
  assert.equal(pr.maxWeight, 110);
  assert.equal(pr.maxWeightReps, 3);
  assert.equal(pr.maxWeightDate, '2026-12-08');
  assert.equal(pr.bestE1RM, 121);
  assert.equal(pr.totalSets, 3);
  const hist = L.exerciseHistory(sessions, 'sq');
  assert.deepEqual(hist.map((h) => h.topWeight), [110, 110]);
});

test('Buổi gần nhất cho progressive overload', () => {
  const s = (id, date, w) => ({ id, date, entries: [{ exerciseId: 'b', sets: [{ weight: w, reps: 8, done: true }] }] });
  const sessions = [s('1', '2026-12-20', 70), s('2', '2026-12-27', 72.5), s('3', '2026-12-30', 75), s('4', '2027-01-02', 80)];
  assert.equal(L.lastPerformance(sessions, 'b', '2026-12-30', '3').sessionId, '2');
  assert.equal(L.lastPerformance(sessions, 'b', '2026-12-25').sessionId, '1');
  assert.equal(L.lastPerformance(sessions, 'zzz', '2026-12-30'), null);
});

test('Gợi ý tăng tạ', () => {
  const full = [{ weight: 80, reps: 8, rpe: 8, done: true }, { weight: 80, reps: 8, rpe: 8.5, done: true }];
  assert.deepEqual(
    { ...L.suggestOverload(full, '6-8', 2.5), text: undefined },
    { type: 'up', weight: 82.5, reps: 6, text: undefined },
  );
  const partial = [{ weight: 80, reps: 8, done: true }, { weight: 80, reps: 6, done: true }];
  const p = L.suggestOverload(partial, '6-8');
  assert.equal(p.type, 'reps');
  assert.equal(p.weight, 80);
  assert.equal(p.reps, 7);
  // Tạ nhỏ (<20 kg) tăng tối đa 1 kg
  assert.equal(L.suggestOverload([{ weight: 8, reps: 15, done: true }], '12-15', 2.5).weight, 9);
  // RPE quá cao → không tăng
  assert.notEqual(L.suggestOverload([{ weight: 80, reps: 8, rpe: 10, done: true }], '6-8').type, 'up');
  assert.equal(L.suggestOverload([], '6-8'), null);
  assert.deepEqual(L.parseRepRange('8–10'), { min: 8, max: 10 });
  assert.deepEqual(L.parseRepRange('5'), { min: 5, max: 5 });
});

test('Xuất CSV: header, escape & chống CSV injection', () => {
  const csv = L.sessionsToCSV([
    { date: '2026-12-30', name: 'Legs, "A"', entries: [{ exerciseId: 'sq', name: 'Squat', sets: [
      { weight: 100, reps: 5, rpe: 8, tempo: '3-1-1-0', note: '=HYPERLINK("x")', done: true },
      { weight: 100, reps: null, rpe: null, tempo: '', note: 'dòng\nmới', done: false },
    ] }] },
  ]);
  const lines = csv.split('\r\n');
  assert.equal(lines[0], L.CSV_HEADER.join(','));
  assert.equal(lines[1], `2026-12-30,"Legs, ""A""",Squat,1,100,5,8,3-1-1-0,Có,500,"'=HYPERLINK(""x"")"`);
  assert.ok(lines[2].startsWith('2026-12-30,"Legs, ""A""",Squat,2,100,,,,Không,0,"dòng'));
});

test('Sao lưu: build & validate', () => {
  const data = buildSampleData('2026-12-30');
  const backup = L.buildBackup(data, defaultSettings(), new Date('2026-12-30T10:00:00Z'));
  const json = JSON.parse(JSON.stringify(backup));
  const v = L.validateBackup(json);
  assert.ok(v.ok, v.errors.join('; '));
  assert.equal(v.counts.sessions, data.sessions.length);
  assert.equal(json.exportedAt, '2026-12-30T10:00:00.000Z');

  assert.equal(L.validateBackup(null).ok, false);
  assert.equal(L.validateBackup({ ...json, app: 'other' }).ok, false);
  assert.equal(L.validateBackup({ ...json, version: 99 }).ok, false);
  const bad = clone(json);
  bad.data.weights.push({ kg: 70 });
  const vb = L.validateBackup(bad);
  assert.equal(vb.ok, false);
  assert.match(vb.errors[0], /weights/);
  const notArr = clone(json);
  notArr.data.sessions = {};
  assert.equal(L.validateBackup(notArr).ok, false);
});

function clone(o) { return JSON.parse(JSON.stringify(o)); }

test('Dữ liệu mẫu nhất quán', () => {
  const today = '2026-12-30';
  const d = buildSampleData(today);
  const exIds = new Set(SAMPLE_EXERCISES.map((e) => e.id));
  assert.equal(new Set(SAMPLE_EXERCISES.map((e) => e.id)).size, SAMPLE_EXERCISES.length);
  // 6 buổi/tuần, mỗi ngày T2–T7 đúng 1 buổi
  assert.deepEqual(SAMPLE_TEMPLATES.map((t) => t.weekday).sort(), [1, 2, 3, 4, 5, 6]);
  for (const t of SAMPLE_TEMPLATES) for (const x of t.exercises) assert.ok(exIds.has(x.exerciseId), x.exerciseId);
  assert.ok(d.sessions.length >= 18 && d.sessions.length <= 24, `sessions=${d.sessions.length}`);
  assert.ok(d.sessions.every((s) => s.date < today), 'không có buổi mẫu hôm nay');
  assert.ok(d.sessions.every((s) => s.entries.every((e) => exIds.has(e.exerciseId) && e.sets.every((x) => x.reps > 0 && x.rpe >= 1 && x.rpe <= 10))));
  assert.ok(d.sessions.every((s) => L.parseISODate(s.date).getDay() !== 0), 'Chủ nhật nghỉ');
  assert.ok(d.weights.length > 25 && d.weights.every((w) => w.date < today && w.kg > 70 && w.kg < 80));
  assert.ok(d.foodLogs.some((l) => l.date === today));
  // Progressive overload trong dữ liệu mẫu: squat tăng dần
  const hist = L.exerciseHistory(d.sessions, 'ex_squat');
  assert.ok(hist[hist.length - 1].topWeight > hist[0].topWeight);
  // Xác định (deterministic)
  assert.deepEqual(buildSampleData(today), d);
});

test('Cài đặt mặc định & gộp cài đặt cũ', () => {
  const s = defaultSettings();
  const t = L.calcTargets(s.profile);
  assert.equal(s.targets.kcal, t.kcal);
  assert.equal(s.unit, 'kg');
  const merged = normalizeSettings({ profile: { age: 40 }, restDefault: 120 });
  assert.equal(merged.profile.age, 40);
  assert.equal(merged.profile.height, 175);
  assert.equal(merged.restDefault, 120);
  assert.equal(merged.autoRest, true);
});

test('Định dạng hiển thị', () => {
  assert.equal(L.fmtClock(90), '1:30');
  assert.equal(L.fmtClock(4.2), '0:05');
  assert.equal(L.fmtDateShort('2026-01-05'), '05/01');
  assert.equal(L.fmtDateLong('2026-12-30'), 'Thứ tư, 30/12/2026');
  assert.equal(L.fmtNum(12345.67, 1), '12.345,7');
  assert.equal(L.fmtDuration(65 * 60000), '1 giờ 5 phút');
});
