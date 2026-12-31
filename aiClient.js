// aiClient.js — Client gọi AI theo chuẩn OpenAI-compatible (/chat/completions)
// Hỗ trợ lưu cục bộ 3 cấu hình trong localStorage (Base URL, API Key, Model Name),
// gửi text (AI Coach) & gửi ảnh base64 dạng image_url (Chụp ảnh đoán Macro),
// nén ảnh phía client (maxWidth 1024px, JPEG ~0.75) và hiển thị rõ mã lỗi HTTP (401/404/429/CORS/Offline).

import { round, parseNum } from './logic.js';

const BASE_URL_STORAGE = 'soGym.ai.baseUrl.v1';
const KEY_STORAGE = 'soGym.ai.apiKey.v1';
const MODEL_STORAGE = 'soGym.ai.modelName.v1';
const LEGACY_KEY_STORAGE = 'soGym.ai.geminiKey.v1';

export const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';
export const DEFAULT_MODEL_NAME = 'gemini-2.5-flash';

export const AI_PRESETS = [
  { id: 'gemini', label: 'Gemini (OpenAI)', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash' },
  { id: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { id: 'openrouter', label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'google/gemini-2.5-flash' },
  { id: 'groq', label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'meta-llama/llama-4-scout-17b-16e-instruct' },
];

function safeStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/* ========================================================================
   1. Quản lý cấu hình cục bộ (localStorage — KHÔNG xuất vào Backup JSON)
   ======================================================================== */

export function getBaseUrl() {
  const s = safeStorage();
  if (!s) return DEFAULT_BASE_URL;
  const saved = (s.getItem(BASE_URL_STORAGE) || '').trim();
  return saved || DEFAULT_BASE_URL;
}

export function setBaseUrl(url) {
  const s = safeStorage();
  if (!s) return false;
  const clean = String(url || '').trim();
  if (!clean) s.removeItem(BASE_URL_STORAGE);
  else s.setItem(BASE_URL_STORAGE, clean);
  return true;
}

export function getApiKey() {
  const s = safeStorage();
  if (!s) return '';
  const cur = (s.getItem(KEY_STORAGE) || '').trim();
  if (cur) return cur;
  // Di trú nhẹ key cũ (v2.2.0) sang khóa chuẩn mới nếu có
  const legacy = (s.getItem(LEGACY_KEY_STORAGE) || '').trim();
  if (legacy) {
    s.setItem(KEY_STORAGE, legacy);
    s.removeItem(LEGACY_KEY_STORAGE);
    return legacy;
  }
  return '';
}

export function setApiKey(key) {
  const s = safeStorage();
  if (!s) return false;
  const clean = String(key || '').trim();
  s.removeItem(LEGACY_KEY_STORAGE);
  if (!clean) s.removeItem(KEY_STORAGE);
  else s.setItem(KEY_STORAGE, clean);
  return true;
}

export function clearApiKey() {
  const s = safeStorage();
  if (!s) return;
  s.removeItem(KEY_STORAGE);
  s.removeItem(LEGACY_KEY_STORAGE);
}

export function hasApiKey() {
  return getApiKey().length > 0;
}

export function getModelName() {
  const s = safeStorage();
  if (!s) return DEFAULT_MODEL_NAME;
  const saved = (s.getItem(MODEL_STORAGE) || '').trim();
  return saved || DEFAULT_MODEL_NAME;
}

export function setModelName(model) {
  const s = safeStorage();
  if (!s) return false;
  const clean = String(model || '').trim();
  if (!clean) s.removeItem(MODEL_STORAGE);
  else s.setItem(MODEL_STORAGE, clean);
  return true;
}

export function getAiConfig() {
  return {
    baseUrl: getBaseUrl(),
    apiKey: getApiKey(),
    modelName: getModelName(),
  };
}

export function saveAiConfig({ baseUrl, apiKey, modelName }) {
  if (baseUrl !== undefined) setBaseUrl(baseUrl);
  if (apiKey !== undefined) setApiKey(apiKey);
  if (modelName !== undefined) setModelName(modelName);
  return getAiConfig();
}

export function isAiConfigured() {
  const { baseUrl, apiKey, modelName } = getAiConfig();
  return Boolean(baseUrl && apiKey && modelName);
}

export function isOnline() {
  if (typeof navigator === 'undefined') return false;
  return navigator.onLine !== false;
}

export function maskApiKey(key) {
  const k = String(key || '').trim();
  if (!k) return '';
  if (k.length <= 8) return '••••••••';
  return `${k.slice(0, 6)}••••••${k.slice(-4)}`;
}

/* ========================================================================
   2. Chuẩn hóa Endpoint {baseUrl}/chat/completions & gọi OpenAI-compatible
   ======================================================================== */

export function buildChatCompletionsUrl(baseUrl) {
  const raw = String(baseUrl || '').trim();
  if (!raw) throw new AiApiError('INVALID_URL', 'Chưa nhập Base URL (Endpoint).');
  if (!/^https?:\/\//i.test(raw)) {
    throw new AiApiError('INVALID_URL', 'Base URL phải bắt đầu bằng https:// hoặc http://.');
  }
  const stripped = raw.replace(/\/+$/, '');
  if (/\/chat\/completions$/i.test(stripped)) return stripped;
  return `${stripped}/chat/completions`;
}

export class AiApiError extends Error {
  constructor(code, message, status = 0) {
    super(message);
    this.name = 'AiApiError';
    this.code = code; // 'OFFLINE' | 'NO_KEY' | 'INVALID_URL' | 'HTTP_401' | 'HTTP_403' | 'HTTP_404' | 'HTTP_429' | 'HTTP_400' | 'HTTP_5XX' | 'CORS_OR_NETWORK' | 'TIMEOUT' | 'BAD_RESPONSE'
    this.status = status;
  }
}

function extractAssistantText(data) {
  const msg = data?.choices?.[0]?.message;
  if (!msg) return '';
  if (typeof msg.content === 'string') return msg.content.trim();
  if (Array.isArray(msg.content)) {
    return msg.content
      .map((part) => (typeof part === 'string' ? part : part?.text || ''))
      .join('')
      .trim();
  }
  return '';
}

export async function callChatCompletions({
  baseUrl,
  apiKey,
  modelName,
  messages,
  temperature = 0.4,
  maxTokens = 450,
  timeoutMs = 25000,
}) {
  if (!isOnline()) {
    throw new AiApiError('OFFLINE', 'Mất mạng (Offline) — không thể gửi yêu cầu tới API.');
  }
  const cfg = getAiConfig();
  const key = (apiKey !== undefined ? String(apiKey) : cfg.apiKey).trim();
  const mdl = (modelName !== undefined ? String(modelName) : cfg.modelName).trim();
  const endpoint = buildChatCompletionsUrl(baseUrl !== undefined ? baseUrl : cfg.baseUrl);

  if (!key) {
    throw new AiApiError('NO_KEY', 'Chưa nhập API Key trong mục Cài đặt.');
  }
  if (!mdl) {
    throw new AiApiError('INVALID_URL', 'Chưa nhập Model Name trong mục Cài đặt.');
  }

  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;

  let res;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: mdl,
        messages,
        temperature,
        max_tokens: maxTokens,
      }),
      signal: ctrl?.signal,
    });
  } catch (err) {
    if (timer) clearTimeout(timer);
    if (err?.name === 'AbortError') {
      throw new AiApiError('TIMEOUT', 'Hết thời gian chờ (Timeout) — máy chủ API phản hồi quá chậm.');
    }
    throw new AiApiError(
      'CORS_OR_NETWORK',
      'Lỗi mạng hoặc bị chặn CORS (Failed to fetch) — kiểm tra Base URL, kết nối mạng hoặc chính sách CORS của endpoint.',
    );
  } finally {
    if (timer) clearTimeout(timer);
  }

  let data = null;
  let rawBody = '';
  try {
    rawBody = await res.text();
    data = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const apiMsg = data?.error?.message || data?.message || (rawBody && rawBody.length < 160 ? rawBody.trim() : '');
    const detail = apiMsg ? ` (${apiMsg})` : '';
    if (res.status === 401) {
      throw new AiApiError('HTTP_401', `Lỗi HTTP 401: Sai API Key hoặc key đã hết hạn${detail}.`, 401);
    }
    if (res.status === 403) {
      throw new AiApiError('HTTP_403', `Lỗi HTTP 403: API Key bị từ chối quyền truy cập${detail}.`, 403);
    }
    if (res.status === 404) {
      throw new AiApiError('HTTP_404', `Lỗi HTTP 404: Sai Base URL hoặc sai Model Name "${mdl}"${detail}.`, 404);
    }
    if (res.status === 429) {
      throw new AiApiError('HTTP_429', `Lỗi HTTP 429: Hết quota hoặc vượt giới hạn tốc độ API${detail}.`, 429);
    }
    if (res.status === 400) {
      throw new AiApiError('HTTP_400', `Lỗi HTTP 400: Yêu cầu không hợp lệ (kiểm tra Model Name / hỗ trợ ảnh)${detail}.`, 400);
    }
    if (res.status >= 500) {
      throw new AiApiError('HTTP_5XX', `Lỗi HTTP ${res.status}: Máy chủ API đang gặp sự cố${detail}.`, res.status);
    }
    throw new AiApiError(`HTTP_${res.status}`, `Lỗi HTTP ${res.status}${detail}.`, res.status);
  }

  const text = extractAssistantText(data);
  if (!text) {
    throw new AiApiError('BAD_RESPONSE', 'HTTP 200 nhưng phản hồi từ API không có nội dung (choices[0].message.content trống).', 200);
  }
  return { text, model: data?.model || mdl, status: res.status };
}

export async function callAiCoachText({ baseUrl, apiKey, modelName, systemPrompt, userPrompt }) {
  return callChatCompletions({
    baseUrl,
    apiKey,
    modelName,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.4,
    maxTokens: 450,
    timeoutMs: 24000,
  });
}

export async function testAiConnection({ baseUrl, apiKey, modelName } = {}) {
  return callChatCompletions({
    baseUrl,
    apiKey,
    modelName,
    messages: [{ role: 'user', content: 'Trả lời đúng 1 chữ: OK' }],
    temperature: 0,
    maxTokens: 16,
    timeoutMs: 15000,
  });
}

/* ========================================================================
   3. Nén ảnh phía client (Canvas maxWidth 1024px, JPEG ~0.75)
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
   4. Chụp ảnh đoán Macro (gửi image_url base64 chuẩn OpenAI-compatible)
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

  const rawConf = String(obj.do_tin_cay ?? obj.confidence ?? 'trung_binh')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  let do_tin_cay = 'trung_binh';
  if (/cao|high|^[89]\d|^100/.test(rawConf)) do_tin_cay = 'cao';
  else if (/thap|low|^[1-4]\d/.test(rawConf)) do_tin_cay = 'thap';

  const ghi_chu_sai_so = String(
    obj.ghi_chu_sai_so || obj.note || 'Ước lượng từ ảnh có thể chênh ±15–20% tùy dầu ăn và khẩu phần thực tế.',
  )
    .trim()
    .slice(0, 260);

  return { ten_mon, khoi_luong_g, kcal, protein_g, carb_g, fat_g, do_tin_cay, ghi_chu_sai_so };
}

export async function analyzeFoodImage({ baseUrl, apiKey, modelName, base64, mimeType = 'image/jpeg', note = '' }) {
  const userText = note && note.trim()
    ? `${FOOD_JSON_PROMPT}\n\nGhi chú thêm từ người dùng (ưu tiên điều chỉnh theo ghi chú này): "${note.trim()}"`
    : FOOD_JSON_PROMPT;

  const imageUrl = base64.startsWith('data:') ? base64 : `data:${mimeType};base64,${base64}`;
  const res = await callChatCompletions({
    baseUrl,
    apiKey,
    modelName,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: userText },
          { type: 'image_url', image_url: { url: imageUrl } },
        ],
      },
    ],
    temperature: 0.2,
    maxTokens: 450,
    timeoutMs: 30000,
  });

  return { ...parseFoodMacroJson(res.text), model: res.model };
}

/* ========================================================================
   5. Quy đổi nhanh Macro theo gram / tỷ lệ / ghi chú tiếng Việt (Offline 100%)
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

  if (applied.length > 0 && (applied.length > 1 || portionRatio === null)) {
    out.kcal = Math.round(out.protein_g * 4 + out.carb_g * 4 + out.fat_g * 9);
  }

  return { ...base, ...out, appliedNotes: applied };
}
