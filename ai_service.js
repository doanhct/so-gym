// ai_service.js — Quản lý Gemini API key cục bộ, gọi trực tiếp Gemini REST API,
// nén ảnh phía client (max 1024px, JPEG ~0.75), parse JSON macro món ăn & quy đổi theo ghi chú/gram.

import { round, parseNum } from './logic.js';

const KEY_STORAGE = 'soGym.ai.geminiKey.v1';
const MODEL_STORAGE = 'soGym.ai.geminiModel.v1';

export const AI_MODELS = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Khuyên dùng)' },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite (Nhanh, tiết kiệm)' },
  { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
];

export const DEFAULT_AI_MODEL = 'gemini-2.5-flash';

function safeStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function getApiKey() {
  const s = safeStorage();
  return s ? (s.getItem(KEY_STORAGE) || '').trim() : '';
}

export function setApiKey(key) {
  const s = safeStorage();
  if (!s) return false;
  const clean = String(key || '').trim();
  if (!clean) {
    s.removeItem(KEY_STORAGE);
    return true;
  }
  s.setItem(KEY_STORAGE, clean);
  return true;
}

export function clearApiKey() {
  const s = safeStorage();
  if (s) s.removeItem(KEY_STORAGE);
}

export function hasApiKey() {
  return getApiKey().length >= 10;
}

export function getAiModel() {
  const s = safeStorage();
  const saved = s ? s.getItem(MODEL_STORAGE) : null;
  return AI_MODELS.some((m) => m.id === saved) ? saved : DEFAULT_AI_MODEL;
}

export function setAiModel(modelId) {
  const s = safeStorage();
  if (!s) return;
  if (AI_MODELS.some((m) => m.id === modelId)) s.setItem(MODEL_STORAGE, modelId);
}

export function isOnline() {
  if (typeof navigator === 'undefined') return false;
  return navigator.onLine !== false;
}

export function maskApiKey(key) {
  const k = String(key || '').trim();
  if (k.length <= 8) return k ? '••••••••' : '';
  return `${k.slice(0, 6)}••••••${k.slice(-4)}`;
}

/* ========================================================================
   Gọi trực tiếp Google Gemini REST API (không qua server trung gian)
   ======================================================================== */

export class AiApiError extends Error {
  constructor(code, message, status = 0) {
    super(message);
    this.name = 'AiApiError';
    this.code = code; // 'OFFLINE' | 'NO_KEY' | 'INVALID_KEY' | 'QUOTA_EXCEEDED' | 'MODEL_NOT_FOUND' | 'TIMEOUT' | 'BAD_RESPONSE' | 'NETWORK'
    this.status = status;
  }
}

async function fetchGemini({ apiKey, model, payload, timeoutMs = 25000 }) {
  if (!isOnline()) {
    throw new AiApiError('OFFLINE', 'Thiết bị đang ngoại tuyến (Offline).');
  }
  const key = (apiKey || getApiKey()).trim();
  if (!key) {
    throw new AiApiError('NO_KEY', 'Chưa cấu hình Gemini API key trong Cài đặt.');
  }
  const mdl = model || getAiModel();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mdl)}:generateContent?key=${encodeURIComponent(key)}`;

  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl?.signal,
    });
  } catch (err) {
    if (timer) clearTimeout(timer);
    if (err?.name === 'AbortError') {
      throw new AiApiError('TIMEOUT', 'Kết nối Gemini API quá thời gian chờ. Vui lòng thử lại.');
    }
    throw new AiApiError('NETWORK', 'Không thể kết nối tới Gemini API (mạng yếu hoặc bị chặn).');
  } finally {
    if (timer) clearTimeout(timer);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const apiMsg = data?.error?.message || '';
    if (res.status === 400 && /api key|invalid/i.test(apiMsg)) {
      throw new AiApiError('INVALID_KEY', 'Gemini API key không hợp lệ. Hãy kiểm tra lại trong Cài đặt.', res.status);
    }
    if (res.status === 401 || res.status === 403) {
      throw new AiApiError('INVALID_KEY', 'API key bị từ chối hoặc chưa bật quyền Gemini API.', res.status);
    }
    if (res.status === 429) {
      throw new AiApiError('QUOTA_EXCEEDED', 'Đã hết hạn mức (quota/rate limit) Gemini API.', res.status);
    }
    if (res.status === 404) {
      throw new AiApiError('MODEL_NOT_FOUND', `Model ${mdl} không khả dụng. Hãy thử đổi model trong Cài đặt.`, res.status);
    }
    throw new AiApiError('NETWORK', apiMsg ? `Lỗi Gemini API (${res.status}): ${apiMsg}` : `Lỗi Gemini API (${res.status}).`, res.status);
  }

  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || '')
    .join('')
    .trim();

  if (!text) {
    const finish = data?.candidates?.[0]?.finishReason;
    throw new AiApiError('BAD_RESPONSE', finish ? `Gemini không trả nội dung (${finish}).` : 'Phản hồi Gemini trống.');
  }
  return { text, model: mdl };
}

export async function callGeminiCoach({ apiKey, model, systemPrompt, userPrompt }) {
  const payload = {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 450,
    },
  };
  return fetchGemini({ apiKey, model, payload, timeoutMs: 22000 });
}

/* ========================================================================
   Nén ảnh phía client (Canvas maxWidth 1024px, JPEG ~0.75)
   ======================================================================== */

export async function compressImageFile(file, { maxWidth = 1024, quality = 0.75 } = {}) {
  if (!file) throw new Error('Chưa chọn tệp ảnh.');
  const origBytes = file.size || 0;

  let imgSrc = null;
  let revoke = false;
  try {
    let source = null;
    let srcW = 0;
    let srcH = 0;

    if (typeof createImageBitmap === 'function') {
      try {
        source = await createImageBitmap(file);
        srcW = source.width;
        srcH = source.height;
      } catch {
        source = null;
      }
    }

    if (!source) {
      imgSrc = typeof URL !== 'undefined' && URL.createObjectURL
        ? (revoke = true, URL.createObjectURL(file))
        : await new Promise((resolve, reject) => {
            const fr = new FileReader();
            fr.onload = () => resolve(fr.result);
            fr.onerror = () => reject(new Error('Không đọc được ảnh.'));
            fr.readAsDataURL(file);
          });
      source = await new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error('Định dạng ảnh không hợp lệ.'));
        im.src = imgSrc;
      });
      srcW = source.naturalWidth || source.width;
      srcH = source.naturalHeight || source.height;
    }

    if (!(srcW > 0 && srcH > 0)) throw new Error('Không đọc được kích thước ảnh.');

    const scale = srcW > maxWidth ? maxWidth / srcW : 1;
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#111114';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);
    if (typeof source.close === 'function') source.close();

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const base64 = dataUrl.split(',')[1] || '';
    const compBytes = Math.round((base64.length * 3) / 4);
    return { dataUrl, base64, mimeType: 'image/jpeg', width, height, origBytes, compBytes };
  } finally {
    if (revoke && imgSrc) URL.revokeObjectURL(imgSrc);
  }
}

/* ========================================================================
   Chụp ảnh đoán Macro: Gemini Vision JSON + parse & quy đổi ghi chú
   ======================================================================== */

const FOOD_JSON_PROMPT = `Bạn là chuyên gia dinh dưỡng thể hình Việt Nam (chuẩn HFI & ĐH Y khoa PNT).
Hãy quan sát ảnh món ăn và ước lượng khẩu phần + dinh dưỡng sát thực tế nhất cho món ăn Việt Nam / quốc tế.
BẮT BUỘC CHỈ TRẢ VỀ ĐÚNG 1 OBJECT JSON HỢP LỆ (không markdown, không giải thích ngoài JSON) theo cấu trúc sau:
{
  "ten_mon": "Tên món ăn bằng tiếng Việt ngắn gọn, rõ ràng",
  "khoi_luong_g": 350,
  "kcal": 520,
  "protein_g": 32,
  "carb_g": 55,
  "fat_g": 18,
  "do_tin_cay": "trung_binh",
  "ghi_chu_sai_so": "Ước lượng dựa trên kích thước đĩa/bát; lượng dầu mỡ, nước sốt hoặc thịt bên dưới có thể chênh ±15-20%."
}
Quy ước:
- khoi_luong_g, kcal, protein_g, carb_g, fat_g là số dương hợp lý, đảm bảo kcal gần khớp 4*protein_g + 4*carb_g + 9*fat_g.
- do_tin_cay chỉ nhận một trong 3 giá trị: "cao", "trung_binh", "thap".
- ghi_chu_sai_so viết ngắn gọn 1–2 câu tiếng Việt nêu rõ nguồn sai số (dầu chiên, sốt, độ sâu bát...).`;

export function parseFoodMacroJson(rawText) {
  let clean = String(rawText || '').trim();
  clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const firstBrace = clean.indexOf('{');
  const lastBrace = clean.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    clean = clean.slice(firstBrace, lastBrace + 1);
  }
  let obj;
  try {
    obj = JSON.parse(clean);
  } catch {
    throw new AiApiError('BAD_RESPONSE', 'AI trả về JSON không đúng định dạng.');
  }
  if (!obj || typeof obj !== 'object') {
    throw new AiApiError('BAD_RESPONSE', 'Dữ liệu phân tích ảnh không hợp lệ.');
  }

  const clampNum = (v, max, d = 1) => {
    const n = parseNum(v);
    if (n === null || n < 0) return 0;
    return round(Math.min(max, n), d);
  };

  const ten_mon = String(obj.ten_mon || obj.name || 'Món ăn ước lượng').trim().slice(0, 80);
  const khoi_luong_g = Math.max(10, clampNum(obj.khoi_luong_g ?? obj.grams ?? 250, 5000, 0));
  const protein_g = clampNum(obj.protein_g ?? obj.protein, 500, 1);
  const carb_g = clampNum(obj.carb_g ?? obj.carb, 800, 1);
  const fat_g = clampNum(obj.fat_g ?? obj.fat, 300, 1);
  let kcal = clampNum(obj.kcal ?? obj.calories, 8000, 0);
  const fromMacro = Math.round(protein_g * 4 + carb_g * 4 + fat_g * 9);
  if (kcal === 0 && fromMacro > 0) kcal = fromMacro;

  const rawConf = String(obj.do_tin_cay ?? obj.confidence ?? 'trung_binh').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let do_tin_cay = 'trung_binh';
  if (/cao|high|^[89]\d|^100/.test(rawConf)) do_tin_cay = 'cao';
  else if (/thap|low|^[1-4]\d/.test(rawConf)) do_tin_cay = 'thap';

  const ghi_chu_sai_so = String(obj.ghi_chu_sai_so || obj.note || 'Ước lượng từ ảnh có thể chênh ±15–20% tùy dầu ăn và khẩu phần thực tế.').trim().slice(0, 260);

  return { ten_mon, khoi_luong_g, kcal, protein_g, carb_g, fat_g, do_tin_cay, ghi_chu_sai_so };
}

export async function analyzeFoodImage({ apiKey, model, base64, mimeType = 'image/jpeg', note = '' }) {
  const userText = note && note.trim()
    ? `${FOOD_JSON_PROMPT}\n\nGhi chú thêm từ người dùng (ưu tiên điều chỉnh theo ghi chú này): "${note.trim()}"`
    : FOOD_JSON_PROMPT;

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: userText },
          { inline_data: { mime_type: mimeType, data: base64 } },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 420,
      responseMimeType: 'application/json',
    },
  };

  const res = await fetchGemini({ apiKey, model, payload, timeoutMs: 28000 });
  return { ...parseFoodMacroJson(res.text), model: res.model };
}

/* ========================================================================
   Quy đổi nhanh Macro theo gram / tỷ lệ / ghi chú tiếng Việt (Offline 100%)
   ======================================================================== */

export function scaleMacroByRatio(base, ratio) {
  const r = Math.max(0.1, Math.min(5, Number(ratio) || 1));
  const protein_g = round((base.protein_g || 0) * r, 1);
  const carb_g = round((base.carb_g || 0) * r, 1);
  const fat_g = round((base.fat_g || 0) * r, 1);
  const khoi_luong_g = Math.max(5, Math.round((base.khoi_luong_g || 100) * r));
  const kcal = Math.round((base.kcal || (base.protein_g * 4 + base.carb_g * 4 + base.fat_g * 9)) * r);
  return { ...base, khoi_luong_g, kcal, protein_g, carb_g, fat_g };
}

export function scaleMacroByGrams(base, newGrams) {
  const baseG = Number(base.khoi_luong_g) > 0 ? Number(base.khoi_luong_g) : 100;
  const g = Math.max(5, Math.min(5000, Number(newGrams) || baseG));
  const r = g / baseG;
  return {
    ...scaleMacroByRatio(base, r),
    khoi_luong_g: Math.round(g),
  };
}

const normVi = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();

export function applyQuickNoteAdjustment(base, noteText) {
  const raw = String(noteText || '').trim();
  const n = normVi(raw);
  if (!n) return { ...base, appliedNotes: [] };

  let out = {
    ten_mon: base.ten_mon,
    khoi_luong_g: Number(base.khoi_luong_g) || 100,
    protein_g: Number(base.protein_g) || 0,
    carb_g: Number(base.carb_g) || 0,
    fat_g: Number(base.fat_g) || 0,
    kcal: Number(base.kcal) || 0,
  };
  const applied = [];

  // 1. Tỷ lệ tổng phần ăn (nửa chén / nửa phần / 1/2 / 3/4 / 1.5 phần / 2 phần / phần trăm)
  let portionRatio = null;
  if (/\b(nua chen|nua bat|nua phan|nua dia|an nua|1\/2|0[.,]5\s*(phan|chen|bat))\b/.test(n)) {
    portionRatio = 0.5;
    applied.push('Giảm còn 50% khẩu phần');
  } else if (/\b(3\/4|0[.,]75\s*(phan|chen|bat))\b/.test(n)) {
    portionRatio = 0.75;
    applied.push('Quy đổi 75% khẩu phần');
  } else if (/\b(2\/3|hai phan ba)\b/.test(n)) {
    portionRatio = 0.67;
    applied.push('Quy đổi ~67% khẩu phần');
  } else if (/\b(1\/3|mot phan ba)\b/.test(n)) {
    portionRatio = 0.33;
    applied.push('Quy đổi ~33% khẩu phần');
  } else if (/\b(1[.,]5\s*(phan|chen|bat|to)|ruoi)\b/.test(n)) {
    portionRatio = 1.5;
    applied.push('Tăng 1,5× khẩu phần');
  } else if (/\b(gap doi|2\s*(phan|chen|bat|dia|to))\b/.test(n)) {
    portionRatio = 2.0;
    applied.push('Tăng 2× khẩu phần');
  } else {
    const pctMatch = n.match(/\b(\d{2,3})\s*%/);
    if (pctMatch) {
      const pct = Number(pctMatch[1]);
      if (pct >= 15 && pct <= 300) {
        portionRatio = pct / 100;
        applied.push(`Quy đổi ${pct}% khẩu phần`);
      }
    }
  }
  if (portionRatio !== null) {
    out = scaleMacroByRatio(out, portionRatio);
  }

  // 2. Điều chỉnh dầu mỡ / sốt / bỏ da
  if (/\b(khong dau|0 dau|luoc|hap|khong mo)\b/.test(n)) {
    out.fat_g = round(out.fat_g * 0.55, 1);
    applied.push('Không dầu/hấp (−45% Fat)');
  } else if (/\b(it dau|it mo|it beo|gan nhu khong dau)\b/.test(n)) {
    out.fat_g = round(out.fat_g * 0.7, 1);
    applied.push('Ít dầu (−30% Fat)');
  } else if (/\b(nhieu dau|chien ngap|nhieu mo)\b/.test(n)) {
    out.fat_g = round(out.fat_g * 1.35 + 4, 1);
    applied.push('Nhiều dầu (+35% Fat)');
  }

  if (/\b(bo da|khong da)\b/.test(n)) {
    out.fat_g = round(out.fat_g * 0.65, 1);
    out.khoi_luong_g = Math.max(20, Math.round(out.khoi_luong_g * 0.92));
    applied.push('Bỏ da (−35% Fat)');
  }

  if (/\b(khong sot|khong nuoc sot|it sot)\b/.test(n)) {
    const k = /khong sot|khong nuoc sot/.test(n) ? 0.72 : 0.85;
    out.fat_g = round(out.fat_g * k, 1);
    out.carb_g = round(out.carb_g * 0.92, 1);
    applied.push(k < 0.8 ? 'Không sốt (−28% Fat, −8% Carb)' : 'Ít sốt (−15% Fat)');
  }

  // 3. Điều chỉnh cơm / tinh bột / thịt
  if (/\b(it com|it bun|it pho|it banh|bot com)\b/.test(n)) {
    out.carb_g = round(out.carb_g * 0.65, 1);
    out.khoi_luong_g = Math.max(30, Math.round(out.khoi_luong_g * 0.85));
    applied.push('Ít cơm/tinh bột (−35% Carb)');
  } else if (/\b(nhieu com|them com|com them)\b/.test(n)) {
    out.carb_g = round(out.carb_g + 28, 1);
    out.protein_g = round(out.protein_g + 2.5, 1);
    out.khoi_luong_g = Math.round(out.khoi_luong_g + 100);
    applied.push('Thêm cơm (+100g / +28g Carb)');
  }

  if (/\b(them thit|them ga|them bo|them ca|nhieu thit)\b/.test(n)) {
    out.protein_g = round(out.protein_g + 15, 1);
    out.fat_g = round(out.fat_g + 3, 1);
    out.khoi_luong_g = Math.round(out.khoi_luong_g + 60);
    applied.push('Thêm thịt (+15g Đạm)');
  } else if (/\b(them trung|1 trung|mot trung)\b/.test(n)) {
    out.protein_g = round(out.protein_g + 6.5, 1);
    out.fat_g = round(out.fat_g + 5, 1);
    out.khoi_luong_g = Math.round(out.khoi_luong_g + 55);
    applied.push('Thêm 1 trứng (+6.5g Đạm, +5g Fat)');
  }

  // Tính lại kcal đồng bộ với macro sau khi chỉnh từng thành phần
  if (applied.length > 0 && (applied.length > 1 || portionRatio === null)) {
    out.kcal = Math.round(out.protein_g * 4 + out.carb_g * 4 + out.fat_g * 9);
  }

  return { ...base, ...out, appliedNotes: applied };
}
