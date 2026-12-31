// seed.js — Dữ liệu mẫu thực tế: thư viện bài tập, lịch PPL 6 buổi/tuần,
// thực phẩm Việt Nam (giá trị trên 100 g), lịch sử 4 tuần tập, cân nặng & bữa ăn.
import { toISODate, addDays, parseISODate, parseRepRange, round } from './logic.js';

export const SAMPLE_EXERCISES = [
  // Ngực
  { id: 'ex_bench', name: 'Đẩy ngực tạ đòn (Bench Press)', muscle: 'Ngực', rest: 150 },
  { id: 'ex_incline_db', name: 'Đẩy ngực dốc lên tạ đơn', muscle: 'Ngực', rest: 120 },
  { id: 'ex_db_bench', name: 'Đẩy ngực ngang tạ đơn', muscle: 'Ngực', rest: 90 },
  { id: 'ex_cable_fly', name: 'Ép ngực cáp (Cable Fly)', muscle: 'Ngực', rest: 60 },
  // Vai
  { id: 'ex_ohp', name: 'Đẩy vai tạ đòn đứng (OHP)', muscle: 'Vai', rest: 150 },
  { id: 'ex_db_shoulder', name: 'Đẩy vai tạ đơn ngồi', muscle: 'Vai', rest: 90 },
  { id: 'ex_lateral', name: 'Dang tay ngang (Lateral Raise)', muscle: 'Vai', rest: 60 },
  { id: 'ex_rear_delt', name: 'Bay vai sau (Reverse Fly)', muscle: 'Vai sau', rest: 60 },
  { id: 'ex_facepull', name: 'Kéo cáp mặt (Face Pull)', muscle: 'Vai sau', rest: 60 },
  // Lưng
  { id: 'ex_deadlift', name: 'Deadlift', muscle: 'Lưng', rest: 180 },
  { id: 'ex_latpd', name: 'Kéo xô (Lat Pulldown)', muscle: 'Lưng', rest: 90 },
  { id: 'ex_row', name: 'Chèo tạ đòn (Barbell Row)', muscle: 'Lưng', rest: 120 },
  { id: 'ex_cable_row', name: 'Chèo cáp ngồi (Seated Row)', muscle: 'Lưng', rest: 90 },
  { id: 'ex_db_row', name: 'Chèo tạ đơn 1 tay', muscle: 'Lưng', rest: 90 },
  // Tay
  { id: 'ex_curl', name: 'Cuốn tạ đòn (Barbell Curl)', muscle: 'Tay trước', rest: 60 },
  { id: 'ex_hammer', name: 'Cuốn búa tạ đơn (Hammer Curl)', muscle: 'Tay trước', rest: 60 },
  { id: 'ex_pushdown', name: 'Kéo cáp tay sau (Pushdown)', muscle: 'Tay sau', rest: 60 },
  { id: 'ex_oh_ext', name: 'Duỗi tay sau qua đầu (cáp)', muscle: 'Tay sau', rest: 60 },
  // Chân
  { id: 'ex_squat', name: 'Squat tạ đòn (Back Squat)', muscle: 'Chân', rest: 180 },
  { id: 'ex_rdl', name: 'Romanian Deadlift (RDL)', muscle: 'Chân', rest: 120 },
  { id: 'ex_legpress', name: 'Đạp đùi (Leg Press)', muscle: 'Chân', rest: 120 },
  { id: 'ex_bulgarian', name: 'Bulgarian Split Squat', muscle: 'Chân', rest: 90 },
  { id: 'ex_legext', name: 'Đá đùi trước (Leg Extension)', muscle: 'Chân', rest: 60 },
  { id: 'ex_legcurl', name: 'Cuốn đùi sau (Leg Curl)', muscle: 'Chân', rest: 60 },
  { id: 'ex_hipthrust', name: 'Hip Thrust tạ đòn', muscle: 'Mông', rest: 120 },
  { id: 'ex_calf', name: 'Nhón bắp chân (Calf Raise)', muscle: 'Bắp chân', rest: 60 },
];

const T = (exerciseId, sets, reps, rest, tempo = '2-0-1-0') => ({ exerciseId, sets, reps, rest, tempo });

/** Lịch Push/Pull/Legs 6 buổi/tuần (CN nghỉ). weekday: 0=CN … 6=T7. */
export const SAMPLE_TEMPLATES = [
  {
    id: 'tpl_push_a', name: 'Push A – Ngực / Vai / Tay sau', weekday: 1,
    exercises: [
      T('ex_bench', 4, '6-8', 150, '3-1-1-0'),
      T('ex_incline_db', 3, '8-10', 120, '3-0-1-0'),
      T('ex_ohp', 3, '6-8', 150, '2-0-1-0'),
      T('ex_lateral', 4, '12-15', 60, '2-0-1-1'),
      T('ex_pushdown', 3, '10-12', 60, '2-0-1-1'),
    ],
  },
  {
    id: 'tpl_pull_a', name: 'Pull A – Lưng / Tay trước', weekday: 2,
    exercises: [
      T('ex_deadlift', 3, '5', 180, '2-0-1-0'),
      T('ex_latpd', 4, '8-10', 90, '3-0-1-1'),
      T('ex_row', 3, '8-10', 120, '2-0-1-1'),
      T('ex_facepull', 3, '15', 60, '2-0-1-1'),
      T('ex_curl', 3, '10-12', 60, '3-0-1-0'),
    ],
  },
  {
    id: 'tpl_legs_a', name: 'Legs A – Squat focus', weekday: 3,
    exercises: [
      T('ex_squat', 4, '6-8', 180, '3-1-1-0'),
      T('ex_rdl', 3, '8-10', 120, '3-0-1-0'),
      T('ex_legpress', 3, '10-12', 120, '2-0-1-0'),
      T('ex_legcurl', 3, '12', 60, '2-0-1-1'),
      T('ex_calf', 4, '12-15', 60, '2-1-1-1'),
    ],
  },
  {
    id: 'tpl_push_b', name: 'Push B – Vai / Ngực', weekday: 4,
    exercises: [
      T('ex_db_shoulder', 4, '8-10', 90, '2-0-1-0'),
      T('ex_db_bench', 3, '8-10', 90, '3-0-1-0'),
      T('ex_cable_fly', 3, '12-15', 60, '2-1-1-1'),
      T('ex_lateral', 4, '15', 60, '2-0-1-1'),
      T('ex_oh_ext', 3, '12', 60, '3-0-1-0'),
    ],
  },
  {
    id: 'tpl_pull_b', name: 'Pull B – Lưng xô / Vai sau', weekday: 5,
    exercises: [
      T('ex_latpd', 4, '10-12', 90, '3-0-1-1'),
      T('ex_cable_row', 3, '10-12', 90, '2-0-1-1'),
      T('ex_db_row', 3, '10', 90, '2-0-1-0'),
      T('ex_rear_delt', 3, '15', 60, '2-0-1-1'),
      T('ex_hammer', 3, '12', 60, '2-0-1-0'),
    ],
  },
  {
    id: 'tpl_legs_b', name: 'Legs B – Mông / Đùi sau', weekday: 6,
    exercises: [
      T('ex_hipthrust', 4, '8-10', 120, '2-1-1-0'),
      T('ex_bulgarian', 3, '10', 90, '3-0-1-0'),
      T('ex_legext', 3, '12-15', 60, '2-0-1-1'),
      T('ex_legcurl', 3, '12', 60, '2-0-1-1'),
      T('ex_calf', 4, '15', 60, '2-1-1-1'),
    ],
  },
];

/** Thực phẩm Việt Nam phổ biến — giá trị dinh dưỡng trên 100 g (ước tính). */
const F = (id, name, kcal, p, c, f, serving = null) => ({ id, name, kcal, p, c, f, serving, custom: false });
export const SAMPLE_FOODS = [
  F('f_uc_ga', 'Ức gà (luộc/áp chảo, bỏ da)', 165, 31, 0, 3.6, { g: 150, label: '1 miếng' }),
  F('f_dui_ga', 'Đùi gà (bỏ da)', 177, 24, 0, 8.4, { g: 120, label: '1 đùi' }),
  F('f_trung', 'Trứng gà (cả quả)', 155, 13, 1.1, 11, { g: 50, label: '1 quả' }),
  F('f_long_trang', 'Lòng trắng trứng', 52, 11, 0.7, 0.2, { g: 33, label: '1 lòng trắng' }),
  F('f_bo', 'Thịt bò thăn', 158, 26, 0, 6, { g: 100, label: '1 phần' }),
  F('f_heo_nac', 'Thịt heo nạc', 143, 21, 0, 6, { g: 100, label: '1 phần' }),
  F('f_ca_hoi', 'Cá hồi', 208, 20, 0, 13, { g: 150, label: '1 miếng' }),
  F('f_ca_basa', 'Cá basa phi lê', 92, 15, 0, 3.5, { g: 150, label: '1 miếng' }),
  F('f_tom', 'Tôm (luộc)', 99, 24, 0.2, 0.3, { g: 100, label: '1 phần' }),
  F('f_dau_phu', 'Đậu phụ', 76, 8, 1.9, 4.8, { g: 150, label: '1 bìa' }),
  F('f_com', 'Cơm trắng', 130, 2.7, 28, 0.3, { g: 200, label: '1 chén đầy' }),
  F('f_com_gao_lut', 'Cơm gạo lứt', 112, 2.3, 23.5, 0.8, { g: 200, label: '1 chén' }),
  F('f_bun', 'Bún tươi', 110, 1.7, 25, 0.2, { g: 200, label: '1 phần' }),
  F('f_pho_bo', 'Phở bò (cả nước)', 80, 5.5, 10, 2, { g: 550, label: '1 tô' }),
  F('f_banh_mi', 'Bánh mì (ổ không nhân)', 265, 9, 49, 3.2, { g: 80, label: '1 ổ' }),
  F('f_yen_mach', 'Yến mạch cán', 389, 16.9, 66, 6.9, { g: 50, label: '1 phần' }),
  F('f_khoai_lang', 'Khoai lang luộc', 86, 1.6, 20, 0.1, { g: 200, label: '1 củ vừa' }),
  F('f_khoai_tay', 'Khoai tây luộc', 87, 1.9, 20, 0.1, { g: 150, label: '1 củ' }),
  F('f_rau_song', 'Rau sống / xà lách', 15, 1.4, 2.9, 0.2, { g: 100, label: '1 đĩa' }),
  F('f_bong_cai', 'Bông cải xanh (luộc)', 35, 2.4, 7.2, 0.4, { g: 150, label: '1 đĩa' }),
  F('f_rau_muong', 'Rau muống xào', 60, 2.6, 3.5, 4, { g: 150, label: '1 đĩa' }),
  F('f_chuoi', 'Chuối', 89, 1.1, 23, 0.3, { g: 120, label: '1 quả' }),
  F('f_tao', 'Táo', 52, 0.3, 14, 0.2, { g: 180, label: '1 quả' }),
  F('f_bo_qua', 'Bơ (quả)', 160, 2, 8.5, 14.7, { g: 100, label: '½ quả' }),
  F('f_sua_tuoi', 'Sữa tươi không đường', 62, 3.2, 4.8, 3.3, { g: 180, label: '1 hộp' }),
  F('f_sua_chua', 'Sữa chua không đường', 61, 3.5, 4.7, 3.3, { g: 100, label: '1 hộp' }),
  F('f_sua_chua_hy_lap', 'Sữa chua Hy Lạp', 59, 10, 3.6, 0.4, { g: 170, label: '1 hũ' }),
  F('f_whey', 'Whey protein', 400, 80, 8, 6, { g: 30, label: '1 muỗng' }),
  F('f_dau_phong', 'Đậu phộng rang', 567, 25.8, 16, 49, { g: 30, label: '1 nắm' }),
  F('f_hanh_nhan', 'Hạnh nhân', 579, 21, 22, 50, { g: 28, label: '1 nắm' }),
  F('f_dau_an', 'Dầu ăn / dầu ô liu', 884, 0, 0, 100, { g: 10, label: '1 thìa' }),
];

/* ------------------------------------------------------------------ */
/* Sinh lịch sử mẫu (xác định – cùng ngày tạo ra cùng dữ liệu)          */
/* ------------------------------------------------------------------ */

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Mức tạ khởi điểm (kg) và mức tăng mỗi tuần.
const BASE = {
  ex_bench: [70, 2.5], ex_incline_db: [24, 1], ex_ohp: [42.5, 1.25], ex_lateral: [8, 0],
  ex_pushdown: [25, 1.25], ex_deadlift: [120, 5], ex_latpd: [55, 2.5], ex_row: [60, 2.5],
  ex_facepull: [20, 0], ex_curl: [27.5, 1.25], ex_squat: [90, 2.5], ex_rdl: [80, 2.5],
  ex_legpress: [160, 5], ex_legcurl: [40, 1.25], ex_calf: [60, 2.5], ex_db_shoulder: [20, 1],
  ex_db_bench: [26, 1], ex_cable_fly: [12.5, 0], ex_oh_ext: [20, 1.25], ex_cable_row: [55, 2.5],
  ex_db_row: [28, 1], ex_rear_delt: [7, 0], ex_hammer: [14, 1], ex_bulgarian: [16, 1],
  ex_hipthrust: [90, 5], ex_legext: [45, 2.5],
};

function buildSessions(today, rng) {
  const sessions = [];
  const startDay = addDays(today, -28);
  for (let i = 0; i < 28; i++) {
    const date = addDays(startDay, i);
    const wd = parseISODate(date).getDay();
    const tpl = SAMPLE_TEMPLATES.find((t) => t.weekday === wd);
    if (!tpl) continue;
    if (i === 9 || i === 20) continue; // vài buổi lỡ hẹn cho thực tế
    const week = Math.floor(i / 7);
    const start = parseISODate(date);
    start.setHours(18, 5 + Math.floor(rng() * 20), 0, 0);
    const entries = tpl.exercises.map((te) => {
      const ex = SAMPLE_EXERCISES.find((e) => e.id === te.exerciseId);
      const [base, inc] = BASE[te.exerciseId] || [20, 0];
      const range = parseRepRange(te.reps);
      const weight = round(base + inc * week, 2);
      const sets = Array.from({ length: te.sets }, (_, si) => {
        // Reps giảm dần theo set; tuần chẵn đạt đỉnh, tuần lẻ thấp hơn 1 rep.
        const reps = Math.max(range.min, range.max - Math.floor(si / 2) - (week % 2));
        const rpe = Math.min(10, round(7 + si * 0.5 + rng() * 0.6, 0) + (rng() > 0.5 ? 0.5 : 0));
        return {
          weight: te.exerciseId === 'ex_lateral' || te.exerciseId === 'ex_rear_delt' ? weight + (week >= 2 ? 1 : 0) : weight,
          reps,
          rpe: Math.min(10, rpe),
          tempo: te.tempo,
          note: si === 0 && te.exerciseId === 'ex_squat' && week === 3 ? 'Đi sâu tốt, gối ổn' : '',
          done: true,
        };
      });
      return {
        exerciseId: te.exerciseId,
        name: ex.name,
        target: { sets: te.sets, reps: te.reps, rest: te.rest, tempo: te.tempo },
        sets,
      };
    });
    const duration = (55 + Math.floor(rng() * 25)) * 60000;
    sessions.push({
      id: `ses_sample_${date}`,
      date,
      templateId: tpl.id,
      name: tpl.name,
      startedAt: start.getTime(),
      finishedAt: start.getTime() + duration,
      notes: '',
      entries,
    });
  }
  return sessions;
}

function buildWeights(today, rng) {
  const out = [];
  for (let i = 41; i >= 1; i--) {
    if (rng() < 0.18) continue; // không phải ngày nào cũng cân
    const date = addDays(today, -i);
    const trend = 76.4 - (41 - i) * 0.045;
    const noise = Math.sin(i * 1.7) * 0.25 + (rng() - 0.5) * 0.3;
    out.push({ date, kg: round(trend + noise, 1) });
  }
  return out;
}

function logItem(date, meal, foodId, grams, idx) {
  const food = SAMPLE_FOODS.find((f) => f.id === foodId);
  const k = grams / 100;
  return {
    id: `log_sample_${date}_${idx}`,
    date,
    meal,
    foodId,
    name: food.name,
    grams,
    kcal: Math.round(food.kcal * k),
    p: round(food.p * k, 1),
    c: round(food.c * k, 1),
    f: round(food.f * k, 1),
    createdAt: parseISODate(date).getTime() + idx * 1000,
  };
}

function buildFoodLogs(today) {
  const y = addDays(today, -1);
  const plan = [
    [y, 'breakfast', 'f_yen_mach', 60], [y, 'breakfast', 'f_sua_tuoi', 180], [y, 'breakfast', 'f_trung', 100],
    [y, 'lunch', 'f_com', 200], [y, 'lunch', 'f_uc_ga', 180], [y, 'lunch', 'f_rau_song', 100],
    [y, 'dinner', 'f_com', 180], [y, 'dinner', 'f_ca_hoi', 150], [y, 'dinner', 'f_bong_cai', 150],
    [y, 'snack', 'f_sua_chua_hy_lap', 170], [y, 'snack', 'f_whey', 30], [y, 'snack', 'f_chuoi', 120],
    [today, 'breakfast', 'f_yen_mach', 60], [today, 'breakfast', 'f_sua_tuoi', 180], [today, 'breakfast', 'f_chuoi', 120],
    [today, 'lunch', 'f_com', 200], [today, 'lunch', 'f_uc_ga', 150], [today, 'lunch', 'f_rau_song', 100],
  ];
  return plan.map(([d, m, f, g], i) => logItem(d, m, f, g, i));
}

/** Toàn bộ dữ liệu mẫu, tính tương đối theo ngày hôm nay. */
export function buildSampleData(today = toISODate()) {
  const rng = mulberry32(20261230);
  return {
    exercises: SAMPLE_EXERCISES.map((e) => ({ ...e })),
    templates: SAMPLE_TEMPLATES.map((t, i) => ({ ...t, order: i, exercises: t.exercises.map((x) => ({ ...x })) })),
    foods: SAMPLE_FOODS.map((f) => ({ ...f })),
    sessions: buildSessions(today, rng),
    weights: buildWeights(today, rng),
    foodLogs: buildFoodLogs(today),
  };
}
