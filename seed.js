// seed.js — Dữ liệu mẫu chuẩn HFI & PT Nguyễn Công:
// - 167 bài tập (9 nhóm) & 189 thực phẩm HFI từ data_hfi.js
// - 6 buổi Push/Pull/Legs + 4 buổi Full Body / Thân dưới của PT Nguyễn Công
// - Lịch sử 4 tuần tập (có RPE, đánh giá tạ, tempo), nhật ký cơ thể (kg, % mỡ, bước chân, vòng eo) & bữa ăn.
import { toISODate, addDays, parseISODate, parseRepRange, round } from './logic.js';
import { HFI_EXERCISES, HFI_FOODS } from './data_hfi.js';
import { EXTRA_EXERCISES, EXTRA_FOODS, DEFAULT_MEAL_PRESETS } from './data_extended.js';
import { EXTRA_EXERCISES_V25, enrichExercise } from './movements_data.js';

export const SAMPLE_EXERCISES = [...HFI_EXERCISES, ...EXTRA_EXERCISES, ...EXTRA_EXERCISES_V25].map(enrichExercise);
export const SAMPLE_FOODS = [...HFI_FOODS, ...EXTRA_FOODS];
export { DEFAULT_MEAL_PRESETS };

function findEx(query) {
  const q = query.toLowerCase();
  return (
    HFI_EXERCISES.find((e) => e.name.toLowerCase() === q) ||
    HFI_EXERCISES.find((e) => e.name.toLowerCase().includes(q)) ||
    HFI_EXERCISES[0]
  );
}

function findFood(query) {
  const q = query.toLowerCase();
  return (
    HFI_FOODS.find((f) => f.name.toLowerCase() === q) ||
    HFI_FOODS.find((f) => f.name.toLowerCase().includes(q)) ||
    HFI_FOODS[0]
  );
}

const T = (nameQuery, sets, reps, rest, tempo = '2-0-1-0', rpe = 8) => ({
  exerciseId: findEx(nameQuery).id,
  sets,
  reps,
  rest,
  tempo,
  rpe,
});

/** Lịch mẫu: PPL 6 buổi/tuần (mặc định T2–T7) + 4 buổi chuẩn PT Nguyễn Công (sẵn trong thư viện lịch). */
export const SAMPLE_TEMPLATES = [
  {
    id: 'tpl_push_a', name: 'Push A – Ngực / Vai / Tay sau', weekday: 1, program: 'PPL 6 buổi',
    exercises: [
      T('Barbell Bench Press', 4, '6-8', 150, '3-1-1-0', 8),
      T('Incline Dumbbell', 3, '8-10', 120, '3-0-1-0', 8),
      T('Overhead Press', 3, '6-8', 150, '2-0-1-0', 8),
      T('Dumbbell Lateral Raise', 4, '12-15', 60, '2-0-1-1', 9),
      T('Cable Push Down', 3, '10-12', 60, '2-0-1-1', 9),
    ],
  },
  {
    id: 'tpl_pull_a', name: 'Pull A – Lưng / Tay trước', weekday: 2, program: 'PPL 6 buổi',
    exercises: [
      T('Sumo Deadlift', 3, '5', 180, '2-0-1-0', 7.5),
      T('Wide Grip Lat Pulldown', 4, '8-10', 90, '3-0-1-1', 8),
      T('Barbell Row', 3, '8-10', 120, '2-0-1-1', 8),
      T('Reverse Pec Deck', 3, '15', 60, '2-0-1-1', 9),
      T('Incline Dumbbell Curl', 3, '10-12', 60, '3-0-1-0', 9),
    ],
  },
  {
    id: 'tpl_legs_a', name: 'Legs A – Squat & Đùi trước', weekday: 3, program: 'PPL 6 buổi',
    exercises: [
      T('Back Squat', 4, '6-8', 180, '3-1-1-0', 8),
      T('Romanian Deadlift', 3, '8-10', 120, '3-0-1-0', 8),
      T('Leg Press', 3, '10-12', 120, '2-0-1-0', 8),
      T('Leg Curl', 3, '12', 60, '2-0-1-1', 9),
      T('Standing Calf Raise', 4, '12-15', 60, '2-1-1-1', 9),
    ],
  },
  {
    id: 'tpl_push_b', name: 'Push B – Vai / Ngực trên', weekday: 4, program: 'PPL 6 buổi',
    exercises: [
      T('Incline Barbell Bench Press', 4, '8-10', 120, '3-0-1-0', 8),
      T('DB shoulder press', 3, '8-10', 90, '2-0-1-0', 8),
      T('High-to-Low Cable Fly', 3, '12-15', 60, '2-1-1-1', 9),
      T('Cable Lateral Raise', 4, '15', 60, '2-0-1-1', 9),
      T('Overhead Cable Extension', 3, '12', 60, '3-0-1-0', 9),
    ],
  },
  {
    id: 'tpl_pull_b', name: 'Pull B – Lưng xô / Vai sau', weekday: 5, program: 'PPL 6 buổi',
    exercises: [
      T('Close Grip Lat Pulldown', 4, '10-12', 90, '3-0-1-1', 8),
      T('Seated Cable Row (lat', 3, '10-12', 90, '2-0-1-1', 8),
      T('One-arm Dumbbell Row', 3, '10', 90, '2-0-1-0', 8),
      T('Cable Rear Delt Fly', 3, '15', 60, '2-0-1-1', 9),
      T('Hammer Curl', 3, '12', 60, '2-0-1-0', 9),
    ],
  },
  {
    id: 'tpl_legs_b', name: 'Legs B – Mông / Đùi sau', weekday: 6, program: 'PPL 6 buổi',
    exercises: [
      T('BB Hip Thrust', 4, '8-10', 120, '2-1-1-0', 8),
      T('Bulgarian Split Squat', 3, '10', 90, '3-0-1-0', 8),
      T('Leg Extension', 3, '12-15', 60, '2-0-1-1', 9),
      T('Machine Hip Abduction', 3, '15-20', 60, '2-0-1-1', 9),
      T('Cable Crunch', 3, '12-15', 60, '2-0-1-1', 8.5),
    ],
  },
  // 4 buổi mẫu từ Sheet 11: Bảng lịch tập của PT. Nguyễn Công
  {
    id: 'tpl_pt_fb1', name: 'PT Nguyễn Công · Full Body 1', weekday: null, program: 'PT Nguyễn Công (4 buổi)',
    exercises: [
      T('Barbell Bench Press', 2, '5', 150, '3-1-1-0', 7),
      T('Wide Grip Lat Pulldown', 2, '12', 90, '3-0-1-1', 7),
      T('Pec Deck', 1, '15', 60, '2-1-1-1', 9),
      T('Seated Cable Row (lat', 1, '12', 90, '2-0-1-1', 7),
      T('Machine Hip Abduction', 2, '15', 60, '2-0-1-1', 9),
      T('Leg Extension', 2, '20', 60, '2-0-1-1', 9),
      T('Leg Curl', 2, '12', 60, '2-0-1-1', 9),
      T('Crunch', 2, '10', 45, '2-0-1-1', 8),
    ],
  },
  {
    id: 'tpl_pt_lower1', name: 'PT Nguyễn Công · Thân dưới 1', weekday: null, program: 'PT Nguyễn Công (4 buổi)',
    exercises: [
      T('BB Hip Thrust', 2, '8', 120, '2-1-1-0', 8),
      T('Leg Press', 2, '10', 120, '3-0-1-0', 8),
      T('Leg Curl', 2, '12', 60, '2-0-1-1', 9),
      T('Machine Hip Abduction', 2, '20', 60, '2-0-1-1', 9),
      T('Walking Lunge', 2, '12', 90, '2-0-1-0', 7),
      T('Hanging Leg Raise', 2, '15', 60, '2-0-1-1', 9),
      T('Plank', 2, '60', 45, '', 9),
    ],
  },
  {
    id: 'tpl_pt_fb2', name: 'PT Nguyễn Công · Full Body 2', weekday: null, program: 'PT Nguyễn Công (4 buổi)',
    exercises: [
      T('Back Squat', 2, '5', 180, '3-1-1-0', 7),
      T('Dumbbell Bench Press', 2, '8', 120, '3-0-1-0', 7),
      T('One-arm Dumbbell Row', 2, '12', 90, '2-0-1-0', 7),
      T('Cable Kickback', 2, '12', 60, '2-0-1-1', 7),
      T('Pec Deck', 1, '15', 60, '2-1-1-1', 9),
      T('Leg Curl', 2, '12', 60, '2-0-1-1', 8),
      T('Facefull', 2, '15', 60, '2-0-1-1', 9),
      T('Leg Extension', 1, '12', 60, '2-0-1-1', 9),
    ],
  },
  {
    id: 'tpl_pt_lower2', name: 'PT Nguyễn Công · Thân dưới 2', weekday: null, program: 'PT Nguyễn Công (4 buổi)',
    exercises: [
      T('Sumo Deadlift', 2, '5', 180, '2-0-1-0', 7),
      T('Bulgarian Split Squat', 2, '8', 90, '3-0-1-0', 7),
      T('Machine Hip Abduction', 2, '20', 60, '2-0-1-1', 9),
      T('Leg Extension', 2, '12', 60, '2-0-1-1', 9),
      T('Leg Curl', 2, '12', 60, '2-0-1-1', 9),
      T('Crunch', 2, '12', 45, '2-0-1-1', 7),
      T('Plank', 2, '60', 45, '', 9),
    ],
  },
];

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

function baseWeightFor(name) {
  const n = name.toLowerCase();
  if (n.includes('sumo deadlift')) return [120, 5];
  if (n.includes('back squat')) return [90, 2.5];
  if (n.includes('leg press')) return [160, 5];
  if (n.includes('hip thrust')) return [90, 5];
  if (n.includes('romanian deadlift')) return [80, 2.5];
  if (n.includes('barbell bench press')) return [70, 2.5];
  if (n.includes('incline barbell')) return [60, 2.5];
  if (n.includes('barbell row')) return [60, 2.5];
  if (n.includes('pulldown') || n.includes('cable row')) return [55, 2.5];
  if (n.includes('overhead press')) return [42.5, 1.25];
  if (n.includes('calf')) return [60, 2.5];
  if (n.includes('leg curl') || n.includes('leg extension')) return [40, 2.5];
  if (n.includes('abduction')) return [50, 2.5];
  if (n.includes('one-arm') || n.includes('dumbbell bench')) return [26, 1];
  if (n.includes('shoulder press')) return [20, 1];
  if (n.includes('push down') || n.includes('overhead cable')) return [25, 1.25];
  if (n.includes('bulgarian')) return [16, 1];
  if (n.includes('curl')) return [14, 1];
  if (n.includes('fly') || n.includes('pec deck')) return [15, 1];
  if (n.includes('lateral') || n.includes('rear delt')) return [8, 0.5];
  return [20, 1];
}

function buildSessions(today, rng) {
  const sessions = [];
  const startDay = addDays(today, -28);
  const exMap = new Map(HFI_EXERCISES.map((e) => [e.id, e]));
  for (let i = 0; i < 28; i++) {
    const date = addDays(startDay, i);
    const wd = parseISODate(date).getDay();
    const tpl = SAMPLE_TEMPLATES.find((t) => t.weekday === wd);
    if (!tpl) continue;
    if (i === 9 || i === 20) continue;
    const week = Math.floor(i / 7);
    const start = parseISODate(date);
    start.setHours(18, 5 + Math.floor(rng() * 20), 0, 0);
    const entries = tpl.exercises.map((te) => {
      const ex = exMap.get(te.exerciseId);
      const [base, inc] = baseWeightFor(ex.name);
      const range = parseRepRange(te.reps);
      const weight = round(base + inc * week, 2);
      const sets = Array.from({ length: te.sets }, (_, si) => {
        const reps = Math.max(range.min, range.max - Math.floor(si / 2) - (week % 2));
        const rpe = Math.min(10, round(7 + si * 0.5 + rng() * 0.6, 0) + (rng() > 0.5 ? 0.5 : 0));
        const feel = rpe <= 7.5 ? 'light' : rpe >= 9.5 ? 'heavy' : 'medium';
        return {
          weight,
          reps,
          rpe: Math.min(10, rpe),
          feel,
          tempo: te.tempo,
          note: si === 0 && ex.name === 'Back Squat' && week === 3 ? 'Đi sâu tốt, gối ổn' : '',
          done: true,
        };
      });
      return {
        exerciseId: te.exerciseId,
        name: ex.name,
        target: { sets: te.sets, reps: te.reps, rest: te.rest, tempo: te.tempo, rpe: te.rpe },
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
    if (rng() < 0.18) continue;
    const date = addDays(today, -i);
    const prog = (41 - i) / 41;
    const kg = round(75.8 - prog * 1.8 + Math.sin(i * 1.7) * 0.22 + (rng() - 0.5) * 0.25, 1);
    const hasDetail = i % 3 === 1;
    out.push({
      date,
      kg,
      bf: hasDetail ? round(20.2 - prog * 1.2 + (rng() - 0.5) * 0.2, 1) : null,
      steps: Math.round(5200 + rng() * 4800),
      waist: hasDetail ? round(84.5 - prog * 2.1, 1) : null,
      note: '',
    });
  }
  return out;
}

function logItem(date, meal, foodQuery, amount, idx) {
  const food = findFood(foodQuery);
  const k = food.unit === 'serving' ? amount : amount / 100;
  return {
    id: `log_sample_${date}_${idx}`,
    date,
    meal,
    foodId: food.id,
    name: food.name,
    unit: food.unit || '100g',
    grams: amount,
    kcal: Math.round(food.kcal * k),
    p: round(food.p * k, 1),
    c: round(food.c * k, 1),
    f: round(food.f * k, 1),
    fiber: round((food.fiber || 0) * k, 1),
    createdAt: parseISODate(date).getTime() + idx * 1000,
  };
}

function buildFoodLogs(today) {
  const y = addDays(today, -1);
  const plan = [
    [y, 'breakfast', 'Yến mạch', 60], [y, 'breakfast', 'Sữa tươi Vinamilk', 180], [y, 'breakfast', 'Trứng gà luộc', 100],
    [y, 'lunch', 'Cơm trắng', 200], [y, 'lunch', 'Ức gà thịt', 200], [y, 'lunch', 'Súp lơ xanh', 150],
    [y, 'dinner', 'Cơm trắng', 180], [y, 'dinner', 'Cá hồi file', 150], [y, 'dinner', 'Rau muống', 150],
    [y, 'snack', 'Whey Protein Isolate', 30], [y, 'snack', 'Chuối', 120],
    [today, 'breakfast', 'Yến mạch', 60], [today, 'breakfast', 'Sữa tươi Vinamilk', 180], [today, 'breakfast', 'Chuối', 120],
    [today, 'lunch', 'Cơm trắng', 200], [today, 'lunch', 'Ức gà thịt', 200], [today, 'lunch', 'Súp lơ xanh', 150],
  ];
  return plan.map(([d, m, f, g], i) => logItem(d, m, f, g, i));
}

export function buildSampleData(today = toISODate()) {
  const rng = mulberry32(20261231);
  return {
    exercises: SAMPLE_EXERCISES.map((e) => ({ ...e })),
    templates: SAMPLE_TEMPLATES.map((t, i) => ({ ...t, order: i, exercises: t.exercises.map((x) => ({ ...x })) })),
    foods: SAMPLE_FOODS.map((f) => ({ ...f })),
    sessions: buildSessions(today, rng),
    weights: buildWeights(today, rng),
    foodLogs: buildFoodLogs(today),
  };
}
