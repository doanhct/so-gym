// micronutrientMapper.js — Ánh xạ thông minh 10 Vi chất cốt lõi từ tên & nhóm thực phẩm (không sửa thủ công 324 món),
// gợi ý thực phẩm local bù Vi chất khớp với phần Macro còn lại trong ngày, và cảnh báo ăn uống đơn điệu 3–7 ngày.

import * as L from './logic.js';

export const MICRONUTRIENTS = [
  { key: 'vitA', label: 'Vitamin A', unit: 'mcg', rda: 900, short: 'Vit A' },
  { key: 'vitC', label: 'Vitamin C', unit: 'mg', rda: 90, short: 'Vit C' },
  { key: 'vitD', label: 'Vitamin D', unit: 'IU', rda: 600, short: 'Vit D' },
  { key: 'vitB12', label: 'Vitamin B12', unit: 'mcg', rda: 2.4, short: 'B12' },
  { key: 'iron', label: 'Sắt', unit: 'mg', rda: 12, short: 'Sắt' },
  { key: 'zinc', label: 'Kẽm', unit: 'mg', rda: 11, short: 'Kẽm' },
  { key: 'magnesium', label: 'Magie', unit: 'mg', rda: 400, short: 'Magie' },
  { key: 'calcium', label: 'Canxi', unit: 'mg', rda: 1000, short: 'Canxi' },
  { key: 'potassium', label: 'Kali', unit: 'mg', rda: 3400, short: 'Kali' },
  { key: 'omega3', label: 'Omega-3', unit: 'mg', rda: 1600, short: 'Omega-3' },
];

export const SUPPLEMENT_TICKS = [
  {
    id: 'multi',
    label: 'Multivitamin',
    boost: { vitA: 720, vitC: 75, vitD: 300, vitB12: 2.4, iron: 6, zinc: 9, magnesium: 100, calcium: 150 },
  },
  {
    id: 'vitD3',
    label: 'Vitamin D3',
    boost: { vitD: 600 },
  },
  {
    id: 'omega3',
    label: 'Omega-3',
    boost: { omega3: 1600 },
  },
];

const norm = (s) => L.stripDiacritics(s);

function emptyMicros() {
  return { vitA: 0, vitC: 0, vitD: 0, vitB12: 0, iron: 0, zinc: 0, magnesium: 0, calcium: 0, potassium: 0, omega3: 0 };
}

function addMicros(target, src, mult = 1) {
  for (const m of MICRONUTRIENTS) {
    if (src[m.key]) target[m.key] += src[m.key] * mult;
  }
}

/**
 * Ước tính hàm lượng 10 vi chất trên 100g (hoặc 1 phần với món serving) dựa trên từ khóa tên món & nhóm thực phẩm.
 */
export function estimateFoodMicrosPerBase(food) {
  const out = emptyMicros();
  if (!food) return out;
  const n = norm(food.name);
  const cat = norm(food.cat || '');
  const isServ = food.unit === 'serving';
  const servScale = isServ ? (food.serving?.g ? food.serving.g / 100 : 2.2) : 1;

  // --- Cá béo & Hải sản ---
  if (/ca hoi|salmon/.test(n)) {
    addMicros(out, { vitA: 50, vitD: 520, vitB12: 3.2, iron: 0.8, zinc: 0.6, magnesium: 30, calcium: 15, potassium: 420, omega3: 2100 });
  } else if (/ca thu|ca trich|ca moi|ca nục|ca nuc|ca ngu/.test(n)) {
    addMicros(out, { vitA: 45, vitD: 400, vitB12: 4.5, iron: 1.4, zinc: 0.9, magnesium: 45, calcium: 30, potassium: 380, omega3: 1500 });
  } else if (/ca basa|ca tra|ca ro|ca chep|ca loc|ca dieu hong|ca tuyet|ca chinh|ca /.test(n)) {
    addMicros(out, { vitA: 25, vitD: 180, vitB12: 1.8, iron: 0.7, zinc: 0.6, magnesium: 28, calcium: 20, potassium: 330, omega3: 480 });
  } else if (/hau|ngao|ngheu|so |oc /.test(n)) {
    addMicros(out, { vitA: 60, vitC: 6, vitD: 40, vitB12: 12, iron: 8.5, zinc: 14, magnesium: 40, calcium: 65, potassium: 280, omega3: 550 });
  } else if (/tom|muc|cua|bach tuoc/.test(n)) {
    addMicros(out, { vitA: 40, vitD: 20, vitB12: 1.5, iron: 1.2, zinc: 1.6, magnesium: 35, calcium: 70, potassium: 260, omega3: 350 });
  }
  // --- Nội tạng / Gan ---
  else if (/\bgan\b|tim gan/.test(n)) {
    addMicros(out, { vitA: 2200, vitC: 10, vitD: 45, vitB12: 18, iron: 7.5, zinc: 4.5, magnesium: 20, calcium: 15, potassium: 310, omega3: 120 });
  }
  // --- Thịt đỏ & Thịt gia cầm ---
  else if (/\bbo\b|be |cuu/.test(n)) {
    addMicros(out, { vitB12: 2.5, iron: 2.8, zinc: 5.2, magnesium: 24, calcium: 12, potassium: 350, omega3: 60 });
  } else if (/lon|heo|suon|ba chi|gio lua|cha lua|xuc xich/.test(n)) {
    addMicros(out, { vitB12: 0.9, iron: 1.1, zinc: 2.6, magnesium: 24, calcium: 10, potassium: 370, omega3: 50 });
  } else if (/\bga\b|vit|ngan/.test(n) && !/trung|dau ga|nam dui ga/.test(n)) {
    addMicros(out, { vitA: 15, vitB12: 0.4, iron: 0.9, zinc: 1.2, magnesium: 28, calcium: 12, potassium: 290, omega3: 50 });
  }
  // --- Trứng ---
  else if (/long trang/.test(n)) {
    addMicros(out, { vitB12: 0.1, magnesium: 11, calcium: 7, potassium: 163 });
  } else if (/\btrung\b/.test(n) && !/da trung|trung nuoc|banh trung thu/.test(n)) {
    addMicros(out, { vitA: 160, vitD: 85, vitB12: 1.1, iron: 1.8, zinc: 1.3, magnesium: 12, calcium: 56, potassium: 138, omega3: 110 });
  }
  // --- Sữa & Chế phẩm sữa & Whey ---
  else if (/sua chua|yogurt|phomai|pho mai|sua tuoi|sua tach|sua khong duong|sua dac/.test(n)) {
    addMicros(out, { vitA: 45, vitD: 45, vitB12: 0.5, zinc: 0.5, magnesium: 14, calcium: 150, potassium: 165 });
  } else if (/whey|casein|protein/.test(n)) {
    addMicros(out, { vitB12: 0.8, calcium: 180, magnesium: 45, potassium: 220, zinc: 1.2 });
  }
  // --- Đậu phụ / Đậu hạt ---
  else if (/dau phu|tau hu|dau nanh|edamame|sua dau nanh/.test(n)) {
    addMicros(out, { iron: 2.6, zinc: 1.1, magnesium: 55, calcium: 240, potassium: 240, omega3: 320 });
  } else if (/dau ga|dau den|dau do|dau xanh|dau lang|dau ha lan/.test(n)) {
    addMicros(out, { vitA: 10, vitC: 4, iron: 2.9, zinc: 1.5, magnesium: 65, calcium: 50, potassium: 360, omega3: 100 });
  }
  // --- Chất béo tốt / Hạt / Quả bơ ---
  else if (/hat chia|hat lanh|oc cho/.test(n)) {
    addMicros(out, { iron: 4.5, zinc: 3.5, magnesium: 220, calcium: 320, potassium: 440, omega3: 9000 });
  } else if (/hanh nhan|hat bi|hat dieu|hat huong duong|dau phong|lac|bo dau phong|hat /.test(n)) {
    addMicros(out, { iron: 3.8, zinc: 4.2, magnesium: 240, calcium: 140, potassium: 620, omega3: 180 });
  } else if (/qua bo|\bbo\b/.test(n) && !/pho bo|bun bo|thit bo|bap bo|bo kho/.test(n)) {
    addMicros(out, { vitA: 10, vitC: 10, iron: 0.6, zinc: 0.6, magnesium: 29, calcium: 12, potassium: 485, omega3: 110 });
  } else if (/omega/.test(n)) {
    addMicros(out, { omega3: 1600, vitD: 100 });
  }
  // --- Rau củ giàu vi chất đặc hiệu ---
  else if (/ca rot/.test(n)) {
    addMicros(out, { vitA: 835, vitC: 6, iron: 0.3, magnesium: 12, calcium: 33, potassium: 320 });
  } else if (/rau bina|cai bo xoi|spinach|cai xoan|kale/.test(n)) {
    addMicros(out, { vitA: 470, vitC: 30, iron: 2.7, zinc: 0.5, magnesium: 79, calcium: 110, potassium: 550, omega3: 140 });
  } else if (/bong cai|sup lo|broccoli/.test(n)) {
    addMicros(out, { vitA: 35, vitC: 89, iron: 0.7, zinc: 0.4, magnesium: 21, calcium: 47, potassium: 316, omega3: 80 });
  } else if (/ot chuong/.test(n)) {
    addMicros(out, { vitA: 160, vitC: 128, iron: 0.4, magnesium: 12, calcium: 10, potassium: 210 });
  } else if (/bi do|bi ngo/.test(n)) {
    addMicros(out, { vitA: 425, vitC: 9, iron: 0.8, magnesium: 12, calcium: 21, potassium: 340 });
  } else if (/cai thia|cai ngot|cai xanh|rau muong|rau ngot|rau den|mong toi|rau lang/.test(n)) {
    addMicros(out, { vitA: 240, vitC: 38, iron: 2.0, zinc: 0.4, magnesium: 35, calcium: 105, potassium: 320, omega3: 70 });
  } else if (/ca chua|dua leo|dua chuot|xa lach|bap cai|nam |dau bap|mang tay|su hao|bi xanh|bau/.test(n)) {
    addMicros(out, { vitA: 55, vitC: 22, iron: 0.6, zinc: 0.3, magnesium: 16, calcium: 28, potassium: 240 });
  }
  // --- Trái cây ---
  else if (/\boi\b/.test(n)) {
    addMicros(out, { vitA: 31, vitC: 228, iron: 0.3, magnesium: 22, calcium: 18, potassium: 417 });
  } else if (/cam|quyt|buoi|chanh|kiwi|dau tay/.test(n)) {
    addMicros(out, { vitA: 15, vitC: 60, iron: 0.2, magnesium: 12, calcium: 32, potassium: 200 });
  } else if (/chuoi/.test(n)) {
    addMicros(out, { vitA: 4, vitC: 9, iron: 0.3, zinc: 0.2, magnesium: 27, calcium: 5, potassium: 358 });
  } else if (/du du|xoai/.test(n)) {
    addMicros(out, { vitA: 55, vitC: 50, iron: 0.2, magnesium: 15, calcium: 16, potassium: 190 });
  } else if (/nuoc dua/.test(n)) {
    addMicros(out, { vitC: 3, magnesium: 25, calcium: 24, potassium: 250 });
  } else if (/tao|le |nho|dua hau|thanh long|bo |man|vai|nhan|mit|sau rieng|dua |thom/.test(n) || cat.includes('trai cay')) {
    addMicros(out, { vitA: 15, vitC: 18, iron: 0.2, magnesium: 12, calcium: 12, potassium: 180 });
  }
  // --- Tinh bột giàu vi chất ---
  else if (/khoai lang/.test(n)) {
    addMicros(out, { vitA: 710, vitC: 16, iron: 0.6, zinc: 0.3, magnesium: 25, calcium: 30, potassium: 340 });
  } else if (/khoai tay/.test(n)) {
    addMicros(out, { vitC: 18, iron: 0.8, zinc: 0.3, magnesium: 23, calcium: 12, potassium: 425 });
  } else if (/yen mach|oats/.test(n)) {
    addMicros(out, { iron: 4.3, zinc: 3.6, magnesium: 145, calcium: 54, potassium: 360, omega3: 110 });
  } else if (/gao lut|gao nau|banh mi den|nguyen cam/.test(n)) {
    addMicros(out, { iron: 1.5, zinc: 1.4, magnesium: 55, calcium: 20, potassium: 160 });
  } else if (/com|gao|bun|pho|mien|mi |banh mi|xoi|chao|bap|ngo /.test(n)) {
    addMicros(out, { iron: 0.6, zinc: 0.6, magnesium: 18, calcium: 12, potassium: 95 });
  }

  // Món ăn hỗn hợp (phở bò, bún bò, cơm gà...) bổ sung thêm vi chất thịt/rau đi kèm
  if (isServ) {
    if (/pho bo|bun bo|bo kho/.test(n)) addMicros(out, { vitB12: 1.4, iron: 1.8, zinc: 3.2, potassium: 280 });
    else if (/pho ga|bun ga|com ga|mien ga|chao ga/.test(n)) addMicros(out, { vitB12: 0.35, iron: 0.9, zinc: 1.1, potassium: 260 });
    else if (/bun cha|com tam|banh mi thit/.test(n)) addMicros(out, { vitB12: 0.7, iron: 1.1, zinc: 1.8, potassium: 250 });
    else if (/ca|hai san|bun rieu/.test(n)) addMicros(out, { vitD: 80, vitB12: 1.2, calcium: 90, omega3: 320 });
  } else if (cat.includes('rau cu') && Object.values(out).every((v) => v === 0)) {
    addMicros(out, { vitA: 80, vitC: 25, iron: 0.8, magnesium: 20, calcium: 35, potassium: 240 });
  } else if (cat.includes('giau dam') && Object.values(out).every((v) => v === 0)) {
    addMicros(out, { vitB12: 0.8, iron: 1.0, zinc: 1.5, magnesium: 22, potassium: 260 });
  }

  if (isServ && servScale !== 1 && !/pho |bun |com |mien |chao |banh mi/.test(n)) {
    for (const m of MICRONUTRIENTS) out[m.key] = L.round(out[m.key] * servScale, 2);
  }
  return out;
}

/**
 * Tính bảng 10 vi chất đạt được trong ngày từ foodLogs + các viên bổ sung đã tick.
 */
export function calculateDailyMicronutrients(dayLogs = [], allFoods = [], suppTicks = {}) {
  const foodMap = new Map((allFoods || []).map((f) => [f.id, f]));
  const totals = emptyMicros();

  for (const log of dayLogs || []) {
    const food = (log.foodId && foodMap.get(log.foodId)) || {
      name: log.name,
      unit: log.unit || '100g',
      cat: '',
    };
    const perBase = estimateFoodMicrosPerBase(food);
    const mult = (log.unit || food.unit) === 'serving' ? L.num(log.grams) : L.num(log.grams) / 100;
    addMicros(totals, perBase, mult);
  }

  for (const s of SUPPLEMENT_TICKS) {
    if (suppTicks && suppTicks[s.id]) addMicros(totals, s.boost, 1);
  }

  const items = MICRONUTRIENTS.map((m) => {
    const amount = L.round(totals[m.key], m.unit === 'mcg' ? 1 : 0);
    const pct = m.rda > 0 ? Math.min(150, Math.round((totals[m.key] / m.rda) * 100)) : 0;
    const status = pct >= 100 ? 'ok' : pct >= 60 ? 'mid' : 'low';
    return { ...m, amount, pct, barPct: Math.min(100, pct), status };
  });

  const coveredCount = items.filter((x) => x.pct >= 100).length;
  const deficient = items.filter((x) => x.pct < 65).map((x) => x.key);
  return { items, coveredCount, deficient, suppTicks: { ...(suppTicks || {}) } };
}

/**
 * Gợi ý 3–5 thực phẩm local giàu vi chất `microKey` VÀ tương thích với phần Macro còn lại trong ngày.
 */
export function suggestFoodsForMicronutrient(microKey, remainingMacros = {}, allFoods = [], { limit = 5 } = {}) {
  const meta = MICRONUTRIENTS.find((m) => m.key === microKey);
  if (!meta) return [];

  const remKcal = Math.max(0, L.num(remainingMacros.kcal));
  const remP = Math.max(0, L.num(remainingMacros.p));
  const remC = Math.max(0, L.num(remainingMacros.c));
  const remF = Math.max(0, L.num(remainingMacros.f));
  const tightKcal = remKcal < 180;
  const tightCarb = remC < 20;
  const tightFat = remF < 8;

  const candidates = [];
  for (const food of allFoods || []) {
    if (food.unit === 'serving') continue; // Ưu tiên thực phẩm cân gram dễ chỉnh khớp macro
    const per100 = estimateFoodMicrosPerBase(food);
    const density = per100[microKey] || 0;
    if (density <= 0) continue;

    // Chọn khẩu phần gợi ý thông minh (tự co gọn nếu calo/carb/fat còn ít)
    let grams = food.serving?.g || 100;
    if (food.cat === 'Chất béo tốt' || /hat |dau |bo dau phong/.test(norm(food.name))) grams = 20;
    else if (food.cat === 'Rau củ') grams = 120;
    else if (food.cat === 'Trái cây') grams = 120;
    else if (food.cat === 'Giàu đạm') grams = 100;

    if (tightKcal && food.kcal > 120) grams = Math.min(grams, Math.max(20, Math.round((Math.max(80, remKcal) / food.kcal) * 100 / 10) * 10));
    if (tightCarb && food.c > 15) grams = Math.min(grams, Math.max(30, Math.round((Math.max(12, remC) / food.c) * 100 / 10) * 10));
    if (tightFat && food.f > 10) grams = Math.min(grams, Math.max(15, Math.round((Math.max(5, remF) / food.f) * 100 / 5) * 5));

    const macros = L.calcFoodMacros(food, grams);
    const microGain = (density * grams) / 100;
    const microGainPct = Math.round((microGain / meta.rda) * 100);
    if (microGainPct < 8) continue;

    // Tính điểm tương thích đồng thời: giàu vi chất + khớp phần Macro còn dư
    let score = Math.min(100, microGainPct) * 1.4;
    if (remKcal > 0 && macros.kcal <= remKcal * 1.15) score += 28;
    else if (macros.kcal <= 100) score += 22;
    else score -= Math.min(45, (macros.kcal - remKcal) * 0.25);

    if (tightCarb && macros.c > 15) score -= (macros.c - 12) * 2.2;
    if (tightFat && macros.f > 7) score -= (macros.f - 6) * 3.0;
    if (remP >= 15 && macros.p >= 12) score += 12;

    // Lý do khớp macro dễ hiểu cho người dùng
    let fitLabel = 'Khớp macro còn lại';
    if (macros.kcal <= 75) fitLabel = 'Rất ít calo · Không lo vượt mục tiêu';
    else if (tightCarb && macros.c <= 10) fitLabel = 'Ít Carb · Giàu vi chất';
    else if (macros.p >= 15) fitLabel = 'Bù thêm Đạm + Vi chất';
    else if (macros.kcal > remKcal + 80 && remKcal > 0) fitLabel = 'Cân nhắc giảm nhẹ gram nếu sát calo';

    candidates.push({
      food,
      grams,
      unit: '100g',
      microGain: L.round(microGain, meta.unit === 'mcg' ? 1 : 0),
      microGainPct,
      macros,
      fitLabel,
      score,
    });
  }

  candidates.sort((a, b) => b.score - a.score || b.microGainPct - a.microGainPct || a.macros.kcal - b.macros.kcal);
  return candidates.slice(0, limit);
}

/**
 * Quét nhật ký ăn 3–7 ngày liên tiếp gần nhất để phát hiện ăn đơn điệu & gợi ý đổi gió cụ thể.
 */
export function analyzeDietaryDiversity(recentFoodLogs = [], targets = {}) {
  const logs = Array.isArray(recentFoodLogs) ? recentFoodLogs : [];
  const byDate = new Map();
  for (const l of logs) {
    if (!l.date) continue;
    if (!byDate.has(l.date)) byDate.set(l.date, []);
    byDate.get(l.date).push(l);
  }
  const dates = [...byDate.keys()].sort().slice(-7);
  const daysTracked = dates.length;
  if (daysTracked < 3) {
    return {
      hasWarning: false,
      daysTracked,
      monotonyProtein: false,
      lowVariety: false,
      chronicLowFat: false,
      missingVegDays: 0,
      alerts: [],
    };
  }

  const windowLogs = dates.flatMap((d) => byDate.get(d));
  const proteinByKey = new Map();
  let totalProt = 0;
  let fishCount = 0;
  let redMeatCount = 0;
  let eggCount = 0;
  let missingVegDays = 0;
  let lowFatDays = 0;
  const distinctFoods = new Set();

  for (const d of dates) {
    const dLogs = byDate.get(d);
    const dTot = L.sumMacros(dLogs);
    if (targets.fat > 0 && dTot.kcal >= (targets.kcal || 1500) * 0.5 && dTot.f < targets.fat * 0.72) {
      lowFatDays++;
    }
    let hasVegOrFruit = false;
    for (const l of dLogs) {
      const n = norm(l.name);
      distinctFoods.add(n.split('(')[0].trim());
      if (/rau|cai|bong cai|sup lo|ca rot|dua leo|ca chua|xa lach|bi |nam |oi|cam|chuoi|tao|thanh long|buoi|xoai|du du/.test(n)) {
        hasVegOrFruit = true;
      }
      if (/ca hoi|ca thu|ca basa|ca ngu|ca trich|ca ro|ca |tom|muc|hau/.test(n)) fishCount++;
      if (/\bbo\b|thit bo|lon|heo/.test(n)) redMeatCount++;
      if (/trung/.test(n) && !/long trang/.test(n)) eggCount++;
      if (L.num(l.p) >= 5) {
        const key = /uc ga|ga /.test(n) ? 'Thịt gà' : n.split('(')[0].trim();
        proteinByKey.set(key, (proteinByKey.get(key) || 0) + L.num(l.p));
        totalProt += L.num(l.p);
      }
    }
    if (!hasVegOrFruit) missingVegDays++;
  }

  const topProt = [...proteinByKey.entries()].sort((a, b) => b[1] - a[1])[0];
  const topProtShare = totalProt > 0 && topProt ? Math.round((topProt[1] / totalProt) * 100) : 0;
  const monotonyProtein = daysTracked >= 3 && topProtShare >= 72;
  const chronicLowFat = lowFatDays >= 3;
  const lowVariety = daysTracked >= 4 && distinctFoods.size <= 5;
  const missingFish = daysTracked >= 4 && fishCount === 0;
  const missingRedAndEgg = daysTracked >= 4 && redMeatCount === 0 && eggCount === 0;

  const alerts = [];
  if (monotonyProtein) {
    alerts.push({
      id: 'mono_prot',
      severity: 'warn',
      title: `Đạm đang lặp nhiều từ "${topProt[0]}" (${topProtShare}% trong ${daysTracked} ngày)`,
      detail: 'Ăn lặp 1 nguồn đạm kéo dài dễ hụt Omega-3, Sắt, Kẽm, B12 và nhanh ngán.',
      swaps: [
        'Cá hồi / cá thu / cá basa (bổ sung Omega-3 & Fat tốt)',
        'Thịt bò / thăn lợn nạc (bổ sung Sắt, Kẽm, B12)',
        'Trứng gà nguyên quả (bổ sung Choline, Vit A & D)',
      ],
    });
  }
  if (chronicLowFat) {
    alerts.push({
      id: 'low_fat',
      severity: 'warn',
      title: `Fat thấp liên tục ${lowFatDays}/${daysTracked} ngày gần đây`,
      detail: 'Fat quá thấp nhiều ngày dễ ảnh hưởng hormone và giảm hấp thu Vitamin A, D, E, K.',
      swaps: ['1–2 quả trứng nguyên quả', '100g cá hồi / cá thu', '½ quả bơ hoặc 15g hạt hạnh nhân'],
    });
  }
  if (missingVegDays >= 3) {
    alerts.push({
      id: 'low_veg',
      severity: 'info',
      title: `Thiếu rau xanh / trái cây ở ${missingVegDays}/${daysTracked} ngày`,
      detail: 'Rau củ & trái cây là nguồn chính của Vitamin C, A, Kali, Magie và Chất xơ.',
      swaps: ['100g bông cải xanh / cải bó xôi / cà rốt', '1 quả ổi / cam / chuối vào bữa phụ'],
    });
  }
  if (missingFish && !monotonyProtein) {
    alerts.push({
      id: 'no_fish',
      severity: 'info',
      title: `${daysTracked} ngày gần đây chưa có bữa cá / hải sản`,
      detail: 'Thêm 2 bữa cá béo mỗi tuần giúp tăng mạnh Omega-3 giảm viêm khớp khi tập tạ.',
      swaps: ['120g cá hồi áp chảo', '150g cá thu / cá basa kho gừng'],
    });
  } else if (missingRedAndEgg && !monotonyProtein) {
    alerts.push({
      id: 'no_red_egg',
      severity: 'info',
      title: `${daysTracked} ngày gần đây chưa có thịt đỏ hoặc trứng nguyên quả`,
      detail: 'Dễ hụt nhẹ Sắt, Kẽm và Vitamin B12 khi tập cường độ cao.',
      swaps: ['120g thăn bò áp chảo', '2 quả trứng gà luộc nguyên lòng đỏ'],
    });
  }

  return {
    hasWarning: alerts.length > 0,
    daysTracked,
    distinctCount: distinctFoods.size,
    topProteinSource: topProt ? topProt[0] : null,
    topProtShare,
    monotonyProtein,
    lowVariety,
    chronicLowFat,
    missingVegDays,
    alerts,
  };
}
