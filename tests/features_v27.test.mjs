// tests/features_v27.test.mjs — Kiểm thử đơn vị cho bản v2.7.0:
// 1. Import lịch sử tập 4 tuần từ Gym_Duy_Anh.xlsx (20 buổi, vòng PPLPPLO, kết thúc B6-LEG DAY Tuần 4).
// 2. Loại bỏ hoàn toàn Elliptical (Máy trượt tuyết), bảo toàn ô trống ở Tuần 3–4 (null, không bịa số liệu).
// 3. Sửa lỗi Excel auto-date khi parse rep (2026-11-12 -> [12, 11], 2012-12-14 -> [14, 12, 12], ...),
//    chuẩn hóa dấu phẩy thập phân (12,5 -> 12.5) và hậu tố kg (40kg -> 40).
import test from 'node:test';
import assert from 'node:assert/strict';

import { SAMPLE_EXERCISES } from '../seed.js';
import {
  DUYANH_EXTRA_EXERCISES,
  DUYANH_AUDIT,
  parseExcelRepCell,
  parseExcelWeightCell,
  latestSaturdayOnOrBefore,
  buildDuyAnhSessions,
} from '../duyanh_import.js';

test('Parser Excel auto-date & chuẩn hóa dấu phẩy thập phân / hậu tố kg', () => {
  assert.deepEqual(parseExcelRepCell('2026-11-12').reps, [12, 11]);
  assert.deepEqual(parseExcelRepCell('2026-10-11').reps, [11, 10]);
  assert.deepEqual(parseExcelRepCell('2012-12-14').reps, [14, 12, 12]);
  assert.deepEqual(parseExcelRepCell('2012-12-13').reps, [13, 12, 12]);
  assert.deepEqual(parseExcelRepCell('2010-11-13').reps, [13, 11, 10]);
  assert.deepEqual(parseExcelRepCell('2026-09-11').reps, [11, 9]);
  assert.deepEqual(parseExcelRepCell('2026-08-09').reps, [9, 8]);
  assert.deepEqual(parseExcelRepCell('10-9,5').reps, [10, 9.5]);
  assert.deepEqual(parseExcelRepCell('12-11,5').reps, [12, 11.5]);

  const typo = parseExcelRepCell('12-11-,9');
  assert.deepEqual(typo.reps, [12, 11, 9]);
  assert.equal(typo.needsReview, true);

  assert.equal(parseExcelWeightCell('12,5'), 12.5);
  assert.equal(parseExcelWeightCell('11,5'), 11.5);
  assert.equal(parseExcelWeightCell('40kg'), 40);
  assert.equal(parseExcelWeightCell('7,5kg'), 7.5);
  assert.equal(parseExcelWeightCell(null), null);
});

test('Import 4 tuần Gym Duy Anh: 20 buổi PPLPPLO kết thúc ở B6-LEG DAY Tuần 4, 0 Elliptical, 0 lỗi ID, giữ trống ô chưa edit', () => {
  const exIds = new Set(SAMPLE_EXERCISES.map((e) => e.id));
  for (const extra of DUYANH_EXTRA_EXERCISES) {
    assert.ok(exIds.has(extra.id), `Thiếu bài mới ${extra.id} trong SAMPLE_EXERCISES`);
  }

  assert.equal(latestSaturdayOnOrBefore('2027-01-01'), '2026-12-26');
  assert.equal(latestSaturdayOnOrBefore('2026-12-26'), '2026-12-26');

  const sessions = buildDuyAnhSessions('2027-01-01');
  assert.equal(sessions.length, 20, `Phải có đúng 20 buổi có dữ liệu trong 4 tuần, thực tế ${sessions.length}`);
  assert.equal(sessions[0].id, 'ses_duyanh_w1_d1');
  assert.equal(sessions[0].date, '2026-11-30'); // Thứ 2
  const last = sessions[sessions.length - 1];
  assert.equal(last.id, 'ses_duyanh_w4_d6');
  assert.equal(last.date, '2026-12-26'); // Thứ 7 — B6-LEG DAY Tuần 4
  assert.ok(last.name.includes('B6-LEG DAY'));

  // Kiểm tra mọi bài đều map hợp lệ, 0 Elliptical, giữ nguyên ô trống ở B6-LEG DAY Tuần 4
  let blankSetsFound = 0;
  for (const s of sessions) {
    assert.ok(s.notes && s.notes.includes('khởi động'), `Buổi ${s.id} phải giữ ghi chú khởi động trong notes`);
    for (const en of s.entries) {
      assert.ok(exIds.has(en.exerciseId), `Bài lỗi ID: ${en.exerciseId}`);
      assert.equal(/elliptical|trượt tuyết/i.test(en.name), false, 'Tuyệt đối không còn Elliptical');
      assert.ok(en.target && en.target.tempo === '2-0-3-0');
      for (const st of en.sets) {
        if (!st.done) {
          assert.equal(st.reps, null, 'Ô trống không được bịa rep');
          blankSetsFound++;
        }
      }
    }
  }
  assert.ok(blankSetsFound >= 30, `Phải giữ nguyên các ô trống Tuần 3–4 (null), thực tế ${blankSetsFound}`);

  // Kiểm tra B6-LEG DAY Tuần 4: BB Hip Thrust [12, 11] @ 40kg, Leg Press weight=65 & reps=null (chưa edit)
  const hipThrust = last.entries.find((e) => e.name === 'BB Hip Thrust');
  assert.deepEqual(hipThrust.sets.map((s) => s.reps), [12, 11]);
  assert.equal(hipThrust.sets[0].weight, 40);
  const legPress = last.entries.find((e) => e.name === 'Leg Press');
  assert.equal(legPress.sets[0].weight, 65);
  assert.equal(legPress.sets[0].reps, null);
  assert.equal(legPress.sets[0].done, false);

  assert.equal(DUYANH_AUDIT.removedEllipticalRows, 6);
  assert.equal(DUYANH_AUDIT.fixedCellsCount, 40);
});
