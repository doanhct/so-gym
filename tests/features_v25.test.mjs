// tests/features_v25.test.mjs — Kiểm thử đơn vị cho bản nâng cấp v2.5.0:
// 1. Kho 358 bài tập gắn 100% thẻ chuyển động giải phẫu (English (Tiếng Việt))
// 2. Độ phủ nhóm chuyển động cho đủ 9 nhóm cơ + không trùng ID / tên
// 3. Hướng dẫn kỹ thuật PT (getExerciseGuide) & tìm bài tương đồng (findSimilarExercises)
// 4. Tìm kiếm thông minh rankByQuery (khớp chính xác → bắt đầu bằng → từ → chuỗi con, không dấu tiếng Việt)

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { SAMPLE_EXERCISES } from '../seed.js';
import {
  MOVEMENT_PATTERNS,
  MOVEMENTS_BY_MUSCLE,
  EXTRA_EXERCISES_V25,
  inferMovements,
  enrichExercise,
  getExerciseGuide,
  findSimilarExercises,
} from '../movements_data.js';
import { rankByQuery } from '../exercise_ui.js';

describe('Kho bài tập v2.5.0 & Chuyển động giải phẫu (Movement Patterns)', () => {
  it('mở rộng đạt 358 bài tập tạ chất lượng và không trùng ID', () => {
    assert.ok(EXTRA_EXERCISES_V25.length >= 70, `Phải thêm >= 70 bài mới, thực tế ${EXTRA_EXERCISES_V25.length}`);
    assert.ok(SAMPLE_EXERCISES.length >= 355, `Tổng số bài phải >= 355, thực tế ${SAMPLE_EXERCISES.length}`);
    const ids = new Set(SAMPLE_EXERCISES.map((e) => e.id));
    assert.equal(ids.size, SAMPLE_EXERCISES.length, 'Không được trùng ID bài tập');
  });

  it('100% bài tập có trường movements dạng mảng theo đúng định dạng Tiếng Anh (Tiếng Việt)', () => {
    const validSet = new Set(Object.values(MOVEMENT_PATTERNS));
    const fmtRe = /^[A-Za-z0-9/,\- ]+\([^()]+\)$/;
    for (const ex of SAMPLE_EXERCISES) {
      assert.ok(Array.isArray(ex.movements) && ex.movements.length >= 1, `${ex.name} thiếu movements`);
      for (const mv of ex.movements) {
        assert.ok(validSet.has(mv), `${ex.name} có chuyển động không nằm trong bảng chuẩn: ${mv}`);
        assert.match(mv, fmtRe, `Định dạng phải là 'English (Tiếng Việt)': ${mv}`);
      }
    }
  });

  it('phủ đủ các chuyển động chuẩn trên toàn bộ 9 nhóm cơ trong MOVEMENTS_BY_MUSCLE', () => {
    const requiredMuscles = Object.keys(MOVEMENTS_BY_MUSCLE);
    assert.equal(requiredMuscles.length, 9, 'Phải có đủ 9 nhóm cơ trong MOVEMENTS_BY_MUSCLE');
    for (const m of requiredMuscles) {
      const mvs = MOVEMENTS_BY_MUSCLE[m];
      assert.ok(Array.isArray(mvs) && mvs.length >= 2, `Nhóm cơ ${m} phải có >= 2 chuyển động chuẩn`);
      for (const mv of mvs) {
        const count = SAMPLE_EXERCISES.filter((e) => e.muscle === m && e.movements.includes(mv)).length;
        assert.ok(count >= 1, `Nhóm cơ "${m}" thiếu bài tập cho chuyển động "${mv}"`);
      }
    }
  });

  it('gắn thẻ chính xác các chuyển động giải phẫu tiêu biểu', () => {
    const byName = (kw) =>
      SAMPLE_EXERCISES.find((e) => e.name.toLowerCase() === kw.toLowerCase()) ||
      SAMPLE_EXERCISES.find((e) => e.name.toLowerCase().includes(kw.toLowerCase()));
    assert.ok(byName('Barbell Bench Press').movements.includes(MOVEMENT_PATTERNS.HORIZONTAL_ADDUCTION));
    assert.ok(byName('Incline Barbell Bench Press').movements.includes(MOVEMENT_PATTERNS.INCLINE_PRESS));
    assert.ok(byName('Lateral Raise').movements.includes(MOVEMENT_PATTERNS.SHOULDER_ABDUCTION));
    assert.ok(byName('Face Pull').movements.includes(MOVEMENT_PATTERNS.EXTERNAL_ROTATION));
    assert.ok(byName('Lat Pulldown').movements.includes(MOVEMENT_PATTERNS.VERTICAL_PULL));
    assert.ok(byName('Seated Cable Row').movements.includes(MOVEMENT_PATTERNS.HORIZONTAL_PULL));
    assert.ok(byName('Leg Extension').movements.includes(MOVEMENT_PATTERNS.KNEE_EXTENSION));
    assert.ok(byName('Lying Leg Curl').movements.includes(MOVEMENT_PATTERNS.KNEE_FLEXION));
    assert.ok(byName('Romanian Deadlift').movements.includes(MOVEMENT_PATTERNS.HIP_HINGE));
    assert.ok(byName('Hip Thrust').movements.includes(MOVEMENT_PATTERNS.HIP_HINGE));
    assert.ok(byName('Standing Calf Raise').movements.includes(MOVEMENT_PATTERNS.ANKLE_PLANTARFLEXION));
    assert.ok(byName('Incline Dumbbell Curl').movements.includes(MOVEMENT_PATTERNS.ELBOW_FLEXION));
    assert.ok(byName('Pushdown').movements.includes(MOVEMENT_PATTERNS.ELBOW_EXTENSION));
    assert.ok(byName('Pallof Press').movements.includes(MOVEMENT_PATTERNS.ANTI_ROTATION));
  });

  it('inferMovements tự động gắn thẻ hợp lệ cho bài tập tự tạo của người dùng', () => {
    const custom1 = enrichExercise({ id: 'c1', name: 'Đẩy ngực dốc lên máy mới', muscle: 'Ngực', rest: 90 });
    assert.ok(custom1.movements.includes(MOVEMENT_PATTERNS.INCLINE_PRESS));
    const custom2 = enrichExercise({ id: 'c2', name: 'Kéo cáp ngang một tay', muscle: 'Lưng', rest: 90 });
    assert.ok(custom2.movements.includes(MOVEMENT_PATTERNS.HORIZONTAL_PULL));
    const fallback = inferMovements({ name: 'Bài tập bí mật XYZ', muscle: 'Vai' });
    assert.ok(fallback.length >= 1);
  });
});

describe('Chi tiết bài tập (getExerciseGuide) & Bài tương đồng (findSimilarExercises)', () => {
  it('sinh đầy đủ hướng dẫn setup, quỹ đạo, lưu ý form, cơ chính/phụ và thiết bị', () => {
    const bench = SAMPLE_EXERCISES.find((e) => e.name === 'Barbell Bench Press');
    const g = getExerciseGuide(bench);
    assert.equal(g.primary, 'Ngực');
    assert.ok(g.equip.includes('Thanh đòn'));
    assert.ok(g.setup.length > 25);
    assert.ok(g.execution.length > 25);
    assert.ok(g.cue.length > 20);
    assert.ok(g.movements.length >= 1);
  });

  it('tìm và xếp hạng bài tương đồng ưu tiên trùng nhiều chuyển động nhất & cùng nhóm cơ', () => {
    const bench = SAMPLE_EXERCISES.find((e) => e.name === 'Barbell Bench Press');
    const sim = findSimilarExercises(bench, SAMPLE_EXERCISES, { limit: 15 });
    assert.ok(sim.length >= 10);
    // Không bao giờ trả chính bài đang xem
    assert.ok(sim.every((s) => s.exercise.id !== bench.id));
    // Bài đầu tiên phải cùng nhóm cơ Ngực và trùng Horizontal Adduction
    assert.equal(sim[0].exercise.muscle, 'Ngực');
    assert.ok(sim[0].shared.includes(MOVEMENT_PATTERNS.HORIZONTAL_ADDUCTION));
    // Điểm trùng phải giảm dần hợp lệ
    for (let i = 1; i < sim.length; i++) {
      const prevScore = sim[i - 1].sharedCount * 10 + (sim[i - 1].sameMuscle ? 5 : 0);
      const curScore = sim[i].sharedCount * 10 + (sim[i].sameMuscle ? 5 : 0);
      assert.ok(prevScore >= curScore, 'Danh sách bài tương đồng phải xếp theo mức độ trùng giảm dần');
    }
  });
});

describe('Tìm kiếm thông minh không dấu tiếng Việt (rankByQuery)', () => {
  it('ưu tiên khớp chính xác → bắt đầu bằng → đầu từ → chứa bên trong', () => {
    const foods = [
      { name: 'Bánh phở khô' },
      { name: 'Phở bò tái nạm gầu' },
      { name: 'Phở bò tái' },
      { name: 'Nước dùng phở bò tái' },
      { name: 'Cơm trắng' },
    ];
    const ranked = rankByQuery(foods, 'pho bo tai', (f) => f.name);
    assert.equal(ranked.length, 3);
    assert.equal(ranked[0].name, 'Phở bò tái');
    assert.equal(ranked[1].name, 'Phở bò tái nạm gầu');
    assert.equal(ranked[2].name, 'Nước dùng phở bò tái');
  });

  it('ưu tiên món bắt đầu bằng ký tự gõ (vd "ga" -> "Gà..." trước "Ức gà...")', () => {
    const foods = [
      { name: 'Trứng gà luộc' },
      { name: 'Ức gà thịt' },
      { name: 'Gà ta luộc' },
      { name: 'Cơm gà xối mỡ' },
    ];
    const ranked = rankByQuery(foods, 'ga', (f) => f.name);
    assert.equal(ranked[0].name, 'Gà ta luộc');
  });
});

import { SAMPLE_FOODS } from '../seed.js';
import { searchVietnameseFoods } from '../logic.js';

describe('Thuật toán tìm kiếm món ăn tiếng Việt dùng chung (searchVietnameseFoods · v2.5.1)', () => {
  it('gõ có dấu "gà" chỉ khớp nguyên từ "gà", TUYỆT ĐỐI không ra Gạo trắng / Gạo nếp / Gạo lứt', () => {
    const res = searchVietnameseFoods(SAMPLE_FOODS, 'gà');
    const names = res.map((f) => f.name);
    assert.ok(names.length >= 15, `Phải có >= 15 món chứa từ "gà", thực tế ${names.length}`);
    assert.ok(names.some((n) => n.includes('Ức gà')), 'Phải có Ức gà');
    assert.ok(names.some((n) => n.includes('Đùi gà')), 'Phải có Đùi gà');
    assert.ok(names.some((n) => n.includes('Trứng gà')), 'Phải có Trứng gà');
    assert.ok(names.some((n) => n === 'Da gà'), 'Phải có Da gà');
    assert.equal(names.some((n) => /gạo|ngan|ngao|omega|gầu|gan/i.test(n)), false, `Không được chứa Gạo/Ngan/Gầu: ${names.join(', ')}`);
  });

  it('gõ có dấu "cá" không ra "Cánh gà", gõ "gạo" chỉ ra các món Gạo', () => {
    const caNames = searchVietnameseFoods(SAMPLE_FOODS, 'cá').map((f) => f.name);
    assert.ok(caNames.some((n) => n.includes('Cá hồi')), 'Phải có Cá hồi');
    assert.equal(caNames.some((n) => /cánh|cải|cà/i.test(n)), false, `Gõ "cá" không được ra Cánh/Cải/Cà: ${caNames.join(', ')}`);

    const gaoNames = searchVietnameseFoods(SAMPLE_FOODS, 'gạo').map((f) => f.name);
    assert.ok(gaoNames.includes('Gạo trắng') && gaoNames.includes('Gạo nếp'));
    assert.equal(gaoNames.some((n) => /\bgà\b/i.test(n)), false, 'Gõ "gạo" không được ra món gà');
  });

  it('gõ không dấu "ga" xếp đúng 4 tầng: chính xác → nguyên từ (gà) → tiền tố (gạo) → giữa từ (ngan/omega)', () => {
    const res = searchVietnameseFoods(SAMPLE_FOODS, 'ga');
    const names = res.map((f) => f.name);
    const idxGaStart = names.findIndex((n) => n.startsWith('Gà '));
    const idxUcGa = names.indexOf('Ức gà thịt');
    const idxDuiGa = names.indexOf('Đùi gà thịt');
    const idxGaoTrang = names.indexOf('Gạo trắng');
    const idxGaoNep = names.indexOf('Gạo nếp');
    const idxBunNgan = names.indexOf('Bún ngan');
    const idxOmega = names.indexOf('Omega3');

    assert.ok(idxGaStart === 0, `Món bắt đầu bằng "Gà" phải ở vị trí #1, thực tế ${idxGaStart} (${names[0]})`);
    assert.ok(idxUcGa > 0 && idxDuiGa > 0, 'Phải tìm thấy Ức gà thịt và Đùi gà thịt');
    assert.ok(idxGaoTrang > idxUcGa && idxGaoTrang > idxDuiGa, `Gạo trắng (#${idxGaoTrang}) phải nằm SAU Ức gà (#${idxUcGa}) & Đùi gà (#${idxDuiGa})`);
    assert.ok(idxGaoNep > idxUcGa && idxGaoNep > idxDuiGa, `Gạo nếp (#${idxGaoNep}) phải nằm SAU Ức gà & Đùi gà`);
    assert.ok(idxBunNgan > idxGaoTrang, `Bún ngan (#${idxBunNgan}, giữa từ) phải nằm SAU Gạo trắng (#${idxGaoTrang}, tiền tố)`);
    assert.ok(idxOmega > idxGaoTrang, `Omega3 (#${idxOmega}, giữa từ) phải nằm SAU Gạo trắng (#${idxGaoTrang}, tiền tố)`);
  });

  it('hỗ trợ tìm nhiều từ ("uc ga", "ức gà", "com trang", "pho bo tai") — mọi từ khóa đều phải có trong tên món', () => {
    const ucGa = searchVietnameseFoods(SAMPLE_FOODS, 'uc ga').map((f) => f.name);
    assert.ok(ucGa.length >= 2);
    assert.equal(ucGa[0], 'Ức gà thịt');
    assert.ok(ucGa[1].startsWith('Ức gà'));

    const ucGaAccented = searchVietnameseFoods(SAMPLE_FOODS, 'ức gà').map((f) => f.name);
    assert.ok(ucGaAccented.length >= 2);
    assert.ok(ucGaAccented.every((n) => /ức/i.test(n) && /gà/i.test(n)));

    const comTrang = searchVietnameseFoods(SAMPLE_FOODS, 'com trang').map((f) => f.name);
    assert.equal(comTrang[0], 'Cơm trắng');

    const phoBoTai = searchVietnameseFoods(SAMPLE_FOODS, 'pho bo tai').map((f) => f.name);
    assert.equal(phoBoTai[0], 'Phở bò tái');
  });
});
