// db.js — Wrapper IndexedDB không thư viện + cài đặt người dùng HFI trong localStorage.
import { calcHFIPlan } from './logic.js';
import { DEFAULT_MEAL_PRESETS } from './data_extended.js';

const DB_NAME = 'so-gym';
const DB_VERSION = 2;

export const STORE_DEFS = {
  exercises: { keyPath: 'id' },
  templates: { keyPath: 'id' },
  sessions: { keyPath: 'id', indexes: { date: 'date' } },
  foods: { keyPath: 'id' },
  foodLogs: { keyPath: 'id', indexes: { date: 'date' } },
  weights: { keyPath: 'date' },
  mealPhotos: { keyPath: 'id', indexes: { date: 'date' } },
};
export const STORE_NAMES = Object.keys(STORE_DEFS);
export const BACKUP_STORE_NAMES = ['exercises', 'templates', 'sessions', 'foods', 'foodLogs', 'weights'];
export const HISTORY_STORES = ['sessions', 'foodLogs', 'weights', 'mealPhotos'];

let dbInstance = null;
let opening = null;

export function openDB() {
  if (dbInstance) return Promise.resolve(dbInstance);
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      for (const [name, def] of Object.entries(STORE_DEFS)) {
        const store = d.objectStoreNames.contains(name)
          ? req.transaction.objectStore(name)
          : d.createObjectStore(name, { keyPath: def.keyPath });
        for (const [idx, path] of Object.entries(def.indexes || {})) {
          if (!store.indexNames.contains(idx)) store.createIndex(idx, path);
        }
      }
    };
    req.onsuccess = () => {
      dbInstance = req.result;
      dbInstance.onversionchange = () => {
        dbInstance.close();
        dbInstance = null;
      };
      opening = null;
      resolve(dbInstance);
    };
    req.onerror = () => {
      opening = null;
      reject(req.error);
    };
    req.onblocked = () => console.warn('[db] Đang bị chặn bởi tab khác.');
  });
  return opening;
}

async function run(storeNames, mode, fn) {
  const d = await openDB();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(storeNames, mode);
    let out;
    try {
      out = fn(tx);
    } catch (err) {
      try { tx.abort(); } catch { /* đã abort */ }
      reject(err);
      return;
    }
    tx.oncomplete = () => {
      if (out instanceof IDBRequest) resolve(out.result);
      else if (typeof out === 'function') resolve(out());
      else resolve(out);
    };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaction bị huỷ.'));
  });
}

export const db = {
  open: openDB,
  get: (store, key) => run(store, 'readonly', (t) => t.objectStore(store).get(key)),
  getAll: (store) => run(store, 'readonly', (t) => t.objectStore(store).getAll()),
  getAllByIndex: (store, index, value) =>
    run(store, 'readonly', (t) => t.objectStore(store).index(index).getAll(IDBKeyRange.only(value))),
  put: (store, value) => run(store, 'readwrite', (t) => t.objectStore(store).put(value)),
  bulkPut: (store, values) =>
    run(store, 'readwrite', (t) => {
      const st = t.objectStore(store);
      for (const v of values) st.put(v);
      return values.length;
    }),
  delete: (store, key) => run(store, 'readwrite', (t) => t.objectStore(store).delete(key)),
  clear: (store) => run(store, 'readwrite', (t) => t.objectStore(store).clear()),
  count: (store) => run(store, 'readonly', (t) => t.objectStore(store).count()),

  clearStores: (names) =>
    run(names, 'readwrite', (t) => {
      for (const n of names) t.objectStore(n).clear();
    }),

  exportAll: () =>
    run(BACKUP_STORE_NAMES, 'readonly', (t) => {
      const reqs = BACKUP_STORE_NAMES.map((n) => [n, t.objectStore(n).getAll()]);
      return () => Object.fromEntries(reqs.map(([n, r]) => [n, r.result]));
    }),

  importAll: (data, { clear = true } = {}) => {
    const names = BACKUP_STORE_NAMES.filter((n) => Array.isArray(data[n]) || clear);
    return run(names, 'readwrite', (t) => {
      let total = 0;
      for (const n of names) {
        const st = t.objectStore(n);
        if (clear) st.clear();
        for (const rec of data[n] || []) {
          st.put(rec);
          total++;
        }
      }
      return total;
    });
  },
};

export function uid(prefix = 'id') {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}${rand}`;
}

/* ------------------------------------------------------------------ */
/* Cài đặt người dùng & hồ sơ PT HFI (localStorage)                    */
/* ------------------------------------------------------------------ */

const SETTINGS_KEY = 'soGym.settings.v1';

export function defaultSettings() {
  const profile = {
    name: '',
    job: 'Nhân viên văn phòng',
    sex: 'male',
    age: 28,
    height: 175,
    weight: 74,
    bodyFat: 19,
    activity: 'moderate',
    steps: 6000,
    kcalPerStep: 0.03,
    sessionsPerWeek: 4,
    kcalPerSession: 250,
    lf: 0.7,
    ef: 0.75,
    tdeeMethod: 'pal_bf',
    goal: 'cut',
    lossRatePct: 0.5,
    targetWeight: 68,
    targetBF: 12,
    targetFFMI: 22,
    muscleGainPerYear: 5,
    proteinPerKg: 1.8,
    fatPct: 22,
    medicalNote: '',
  };
  const r = calcHFIPlan(profile);
  return {
    profile,
    targets: { kcal: r.kcal, protein: r.protein, carb: r.carb, fat: r.fat, fiber: r.fiber, auto: true },
    dietBreak: [
      { pct: 10, rate: 1.0, maintWeeks: 2 },
      { pct: 5, rate: 1.0, maintWeeks: 2 },
      { pct: 10, rate: 0.5, maintWeeks: 0 },
    ],
    exchange: {
      suppCarb: 0, suppProt: 0, suppFat: 0,
      yogurtUnits: 1, milkUnits: 1.8, vegUnits: 3, fruitUnits: 2, sweetUnits: 0, spiceUnits: 1,
    },
    restDefault: 90,
    autoRest: true,
    sound: true,
    vibrate: true,
    increment: 2.5,
    unit: 'kg',
    mealPresets: DEFAULT_MEAL_PRESETS.map((p) => ({ ...p, items: p.items.map((it) => ({ ...it })) })),
    dailySupps: {},
    hfiSeeded: 4,
    duyAnhImported: 0,
    lastBackupAt: null,
  };
}

function merge(base, extra) {
  if (!extra || typeof extra !== 'object') return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(extra)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object') {
      out[k] = merge(base[k], v);
    } else if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export function normalizeSettings(raw) {
  return merge(defaultSettings(), raw);
}

export function loadSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    if (raw) return normalizeSettings(raw);
  } catch (err) {
    console.warn('[settings] Không đọc được cài đặt, dùng mặc định.', err);
  }
  return defaultSettings();
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
