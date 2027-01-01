// app.js — Sổ Gym HFI v2 (Vanilla JS, ES Modules, không build step, 100% offline PWA).
import {
  db, uid, STORE_NAMES, HISTORY_STORES,
  loadSettings, saveSettings, defaultSettings, normalizeSettings,
} from './db.js';
import * as L from './logic.js';
import { buildSampleData, SAMPLE_EXERCISES, SAMPLE_FOODS, SAMPLE_TEMPLATES } from './seed.js';
import { lineChart, barChart, ringChart } from './charts.js';
import { renderCalculatorSubtab, renderExchangeSubtab, openRpeRmSheet } from './tools_ui.js';
import {
  openOfflineAdvisorSheet,
  renderPostWorkoutReviewHtml,
  openMicronutrientSuggestSheet,
} from './ai_ui.js';
import { buildPostWorkoutReview, buildCycleReview } from './ai_coach.js';
import {
  WORKOUT_PROGRAMS,
  WORKOUT_PROGRAM_COUNT,
  TEMPLATE_GOAL_FILTERS,
  TEMPLATE_FREQ_FILTERS,
  MAXIMALIST_NOTE,
  buildTemplatesFromProgram,
} from './workoutTemplates.js';
import {
  MICRONUTRIENTS,
  SUPPLEMENT_TICKS,
  calculateDailyMicronutrients,
  analyzeDietaryDiversity,
} from './micronutrientMapper.js';
import {
  openMealPhotoSheet,
  openPhotoViewerSheet,
  openMealCalendarSheet,
  getPhotoUrl,
} from './meal_photos_ui.js';
import { getRawCookedMeta, DEFAULT_MEAL_PRESETS } from './data_extended.js';
import {
  openMealPresetsSheet,
  openRawCookedSwapSheet,
  openMacroFillerSheet,
} from './nutrition_tools.js';
import { MOVEMENTS_BY_MUSCLE, enrichExercise } from './movements_data.js';
import { openExerciseDetailSheet, openQuickSwapSheet, rankByQuery, ensurePillVisible } from './exercise_ui.js';
import { DUYANH_IMPORT_VERSION, DUYANH_EXTRA_EXERCISES, buildDuyAnhSessions } from './duyanh_import.js';
import { openWorkoutCalendarSheet } from './workout_calendar_ui.js';

const APP_VERSION = '2.7.0';

/* ========================================================================
   Tiện ích
   ======================================================================== */

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const fmt = (n, d = 1) => L.fmtNum(n, d);
const inVal = (v) => (v === null || v === undefined || v === '' ? '' : String(v).replace('.', ','));
const toInt = (v) => {
  const n = L.parseNum(v);
  return n === null ? null : Math.round(n);
};
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
const clone = (o) => JSON.parse(JSON.stringify(o));

function debounce(fn, ms) {
  let t = null;
  const d = () => {
    clearTimeout(t);
    t = setTimeout(() => { t = null; fn(); }, ms);
  };
  d.flush = () => {
    if (t) { clearTimeout(t); t = null; fn(); }
  };
  return d;
}

const MEALS = [
  { id: 'breakfast', label: 'Bữa sáng' },
  { id: 'lunch', label: 'Bữa trưa' },
  { id: 'dinner', label: 'Bữa tối' },
  { id: 'snack', label: 'Bữa phụ' },
];
const mealLabel = (id) => (MEALS.find((m) => m.id === id) || MEALS[0]).label;
function defaultMeal() {
  const h = new Date().getHours();
  if (h < 10) return 'breakfast';
  if (h < 14) return 'lunch';
  if (h < 17) return 'snack';
  return 'dinner';
}

const TABS = ['workout', 'nutrition', 'progress', 'settings'];

/* ========================================================================
   Trạng thái
   ======================================================================== */

const state = {
  settings: loadSettings(),
  tab: null,
  today: L.toISODate(),
  exercises: [],
  templates: [],
  foods: [],
  sessions: [],
  weights: [],
  scroll: {},
  w: { date: L.toISODate(), session: null, expanded: new Set(), pick: {} },
  n: {
    date: L.toISODate(),
    subtab: 'log', // 'log' | 'calc' | 'exchange'
    calcMode: 'hfi', // 'hfi' | 'pnt'
    exchPick: {
      grains: 'Cơm gạo tẻ', protein: 'Thịt gà ta', fat: 'Dầu thực vật',
      veg: 'Bông cải', fruit: 'Chuối già', dairy: 'Sữa tươi', spice: 'Nước mắm', sweet: 'Đường cát',
    },
  },
  calc: null,
  clinical: {
    type: 'pregnancy',
    pregnancy: { preWeight: 55, heightCm: 160, trimester: 2, carbPct: 55, protPct: 15, fatPct: 30 },
    lactation: { preWeight: 52, status: 'good', fatPct: 30 },
    disease: { sex: 'male', ageGroup: '20-29', weight: 60, stressPct: 20, feverDeg: 0, dyspnea: false, carbPct: 60, protPct: 16, fatPct: 24 },
  },
  p: { range: 30, bodyMetric: 'kg', ex: null, metric: 'top', volMode: 'week' },
  swReg: null,
  updateRequested: false,
};

const exById = (id) => state.exercises.find((e) => e.id === id) || null;
const tplById = (id) => state.templates.find((t) => t.id === id) || null;
const hasWeekday = (t) => t.weekday !== null && t.weekday !== undefined && t.weekday !== '';
const templateForWeekday = (wd) => state.templates.find((t) => hasWeekday(t) && Number(t.weekday) === wd) || null;
const templateForDate = (date) => templateForWeekday(L.parseISODate(date).getDay());
const sessionForDate = (date) => state.sessions.find((s) => s.date === date) || null;
const weekdayLabel = (wd) => (wd === null || wd === undefined || wd === '' ? 'Không cố định' : L.WEEKDAY_LONG[Number(wd)]);
const shortName = (n) => String(n || '').split(/\s[–—-]\s|[:(·]/)[0].trim();

function sortCaches() {
  state.exercises.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  state.foods.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  const wk = (t) => (hasWeekday(t) ? (Number(t.weekday) + 6) % 7 : 99);
  state.templates.sort((a, b) => wk(a) - wk(b) || (a.order ?? 0) - (b.order ?? 0));
  state.sessions.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.startedAt || 0) - (b.startedAt || 0)));
  state.weights.sort((a, b) => (a.date < b.date ? -1 : 1));
}

async function refreshCache() {
  const [rawExercises, templates, foods, sessions, weights] = await Promise.all([
    db.getAll('exercises'), db.getAll('templates'), db.getAll('foods'), db.getAll('sessions'), db.getAll('weights'),
  ]);
  const exercises = rawExercises.map(enrichExercise);
  Object.assign(state, { exercises, templates, foods, sessions, weights });
  sortCaches();
}

function persistSettings() {
  try {
    saveSettings(state.settings);
  } catch {
    toast('Không lưu được cài đặt (bộ nhớ đầy?)', 'error');
  }
}

/* ========================================================================
   Toast, sheet (hỗ trợ visualViewport chống giật bàn phím ảo iOS)
   ======================================================================== */

let toastTimer = null;
function toast(msg, type = '') {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = 'toast'; }, 2600);
}

const sheet = {
  onClose: null,
  _vvSync: null,
  _bindViewport() {
    const root = $('#sheet-root');
    const sync = () => {
      const vv = window.visualViewport;
      if (vv) {
        root.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
        root.style.setProperty('--vvt', `${Math.round(vv.offsetTop)}px`);
      } else {
        root.style.removeProperty('--vvh');
        root.style.removeProperty('--vvt');
      }
    };
    this._unbindViewport();
    this._vvSync = sync;
    sync();
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', sync);
      window.visualViewport.addEventListener('scroll', sync);
    }
  },
  _unbindViewport() {
    if (this._vvSync && window.visualViewport) {
      window.visualViewport.removeEventListener('resize', this._vvSync);
      window.visualViewport.removeEventListener('scroll', this._vvSync);
    }
    this._vvSync = null;
  },
  open({ title, body, tall = false, flexBody = false, onMount, onClose }) {
    const root = $('#sheet-root');
    $('#sheet-title').textContent = title;
    const old = $('#sheet-body');
    const fresh = old.cloneNode(false);
    fresh.className = `sheet-body${flexBody ? ' sheet-flex-body' : ''}`;
    fresh.innerHTML = body;
    old.replaceWith(fresh);
    this.onClose = onClose || null;
    root.classList.toggle('tall', Boolean(tall));
    root.hidden = false;
    document.body.classList.add('sheet-open');
    this._bindViewport();
    requestAnimationFrame(() => root.classList.add('open'));
    onMount?.(fresh);
    return fresh;
  },
  close() {
    const root = $('#sheet-root');
    if (root.hidden) return;
    root.classList.remove('open');
    document.body.classList.remove('sheet-open');
    this._unbindViewport();
    const cb = this.onClose;
    this.onClose = null;
    setTimeout(() => {
      if (!root.classList.contains('open')) {
        root.hidden = true;
        root.classList.remove('tall');
        $('#sheet-body').innerHTML = '';
      }
    }, 280);
    cb?.();
  },
  get isOpen() { return !$('#sheet-root').hidden; },
};

function pageHead(eyebrow, title, actionsHtml = '') {
  return `<header class="page-head"><div><p class="eyebrow">${eyebrow}</p><h2 class="page-title">${title}</h2></div>${actionsHtml ? `<div class="head-actions">${actionsHtml}</div>` : ''}</header>`;
}

function segHtml(group, options, value, cls = '') {
  return `<div class="seg ${cls}" data-seg="${group}" role="group">${options
    .map(([v, label]) => `<button type="button" data-action="seg" data-value="${esc(v)}" aria-pressed="${String(v) === String(value)}">${esc(label)}</button>`)
    .join('')}</div>`;
}

function underlineTabsHtml(group, options, value) {
  return `<div class="underline-tabs" data-seg="${group}" role="tablist">${options
    .map(([v, label]) => `<button type="button" role="tab" data-action="seg" data-value="${esc(v)}" aria-pressed="${String(v) === String(value)}">${esc(label)}</button>`)
    .join('')}</div>`;
}

/* ========================================================================
   Âm thanh (Web Audio API) & Đồng hồ nghỉ
   ======================================================================== */

const audio = {
  ctx: null,
  unlock() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) {
        try { if (navigator.audioSession) navigator.audioSession.type = 'transient'; } catch { /* bỏ qua */ }
        this.ctx = new AC();
      }
      if (this.ctx.state !== 'running') {
        this.ctx.resume?.();
        const buf = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.ctx.destination);
        src.start(0);
      }
    } catch { /* không hỗ trợ */ }
  },
  tone(freq, at, dur, vol = 0.3) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + at + 0.01;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  },
  tick() { this.tone(660, 0, 0.09, 0.12); },
  done() {
    this.tone(880, 0, 0.18, 0.32);
    this.tone(880, 0.24, 0.18, 0.32);
    this.tone(1320, 0.48, 0.35, 0.36);
  },
};

const REST_KEY = 'soGym.rest';
const rest = {
  state: 'idle',
  endAt: 0,
  total: 0,
  iv: null,
  lastSec: null,
  idleTimer: null,
  init() {
    this.sync();
    this.updateVisibility();
  },
  persist() {
    try {
      localStorage.setItem(REST_KEY, JSON.stringify({ endTimestamp: this.endAt, endAt: this.endAt, total: this.total }));
    } catch { /* bỏ qua */ }
  },
  readSaved() {
    try {
      const saved = JSON.parse(localStorage.getItem(REST_KEY) || 'null');
      if (!saved) return null;
      const endTimestamp = Number(saved.endTimestamp || saved.endAt || 0);
      const total = Number(saved.total || 0);
      return endTimestamp > 0 && total > 0 ? { endTimestamp, total } : null;
    } catch {
      return null;
    }
  },
  /** Đồng bộ tức thì theo mốc tuyệt đối endTimestamp - Date.now() (chống đóng băng khi iOS đưa app xuống nền). */
  sync() {
    const saved = this.readSaved();
    if (this.state !== 'running') {
      if (!saved) return;
      this.endAt = saved.endTimestamp;
      this.total = saved.total;
      if (this.endAt > Date.now()) {
        this.setState('running');
        this.loop();
      } else {
        this.finish((Date.now() - this.endAt) / 1000);
      }
      return;
    }
    if (saved && saved.endTimestamp > 0) {
      this.endAt = saved.endTimestamp;
      this.total = saved.total;
    }
    this.tick();
    if (this.state === 'running' && !document.hidden && !this.iv) {
      this.loop();
    }
  },
  pauseInterval() {
    if (this.iv) {
      clearInterval(this.iv);
      this.iv = null;
    }
  },
  start(sec) {
    sec = L.clamp(Math.round(L.num(sec)) || state.settings.restDefault, 5, 3600);
    audio.unlock();
    clearTimeout(this.idleTimer);
    this.total = sec;
    this.endAt = Date.now() + sec * 1000;
    this.lastSec = null;
    this.setState('running');
    this.persist();
    this.loop();
  },
  adjust(delta) {
    if (this.state !== 'running') {
      if (delta > 0) this.start(delta);
      return;
    }
    this.endAt += delta * 1000;
    this.total = Math.max(1, this.total + delta);
    if (this.endAt <= Date.now()) {
      this.stop();
      toast('Đã dừng đồng hồ nghỉ');
      return;
    }
    this.persist();
    this.tick();
  },
  stop() {
    this.pauseInterval();
    clearTimeout(this.idleTimer);
    localStorage.removeItem(REST_KEY);
    this.endAt = 0;
    this.setState('idle');
  },
  loop() {
    this.pauseInterval();
    this.iv = setInterval(() => this.tick(), 250);
    this.tick();
  },
  tick() {
    if (this.state !== 'running') return;
    const left = (this.endAt - Date.now()) / 1000;
    if (left <= 0) {
      this.finish(-left);
      return;
    }
    const s = Math.ceil(left);
    if (s <= 3 && s !== this.lastSec && state.settings.sound && !document.hidden) audio.tick();
    this.lastSec = s;
    const tEl = $('#rd-time');
    const subEl = $('#rd-sub');
    const barEl = $('#rd-bar');
    if (tEl) tEl.textContent = L.fmtClock(left);
    if (subEl) subEl.textContent = `Nghỉ ${L.fmtClock(this.total)}`;
    if (barEl) barEl.style.width = `${L.clamp((1 - left / this.total) * 100, 0, 100)}%`;
  },
  finish(overdueSec = 0) {
    this.pauseInterval();
    localStorage.removeItem(REST_KEY);
    this.endAt = 0;
    this.setState('finished');
    const tEl = $('#rd-time');
    const subEl = $('#rd-sub');
    const barEl = $('#rd-bar');
    if (tEl) tEl.textContent = '0:00';
    if (subEl) subEl.textContent = 'Hết giờ nghỉ — vào set tiếp!';
    if (barEl) barEl.style.width = '100%';
    if (overdueSec < 25) {
      if (state.settings.sound) audio.done();
      if (state.settings.vibrate && navigator.vibrate) navigator.vibrate([250, 120, 250, 120, 400]);
    }
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      if (this.state === 'finished') this.setState('idle');
    }, 6000);
  },
  setState(s) {
    this.state = s;
    const dock = $('#rest-dock');
    if (dock) dock.dataset.state = s;
    if (s === 'idle' && $('#rd-bar')) $('#rd-bar').style.width = '0%';
    this.updateVisibility();
  },
  updateVisibility() {
    const visible = this.state !== 'idle' || (state.tab === 'workout' && !!state.w.session);
    document.body.classList.toggle('rest-visible', visible);
  },
};

/* ========================================================================
   TAB 1 — TẬP LUYỆN
   ======================================================================== */

const saveSession = debounce(() => {
  const s = state.w.session;
  if (s) db.put('sessions', s).catch(() => toast('Lỗi lưu buổi tập', 'error'));
}, 350);

async function saveSessionNow() {
  saveSession.flush();
  const s = state.w.session;
  if (s) await db.put('sessions', s);
}

function durationHtml(ms) {
  const m = Math.max(0, Math.floor(ms / 60000));
  if (m < 60) return `${m}<small>phút</small>`;
  return `${Math.floor(m / 60)}<small>g</small>${String(m % 60).padStart(2, '0')}<small>p</small>`;
}

function bestSetText(sets) {
  let top = sets[0];
  for (const s of sets) if (L.num(s.weight) > L.num(top.weight) || (L.num(s.weight) === L.num(top.weight) && L.num(s.reps) > L.num(top.reps))) top = s;
  return `${fmt(top.weight, 2)} kg × ${top.reps}`;
}

function renderWorkout() {
  const date = state.w.date;
  const session = sessionForDate(date);
  state.w.session = session;
  const ws = L.startOfWeek(date);
  const headBtns = `
    <button type="button" class="ai-btn-pill" data-action="open-ai-coach" id="btn-ai-coach" aria-label="Mở Phân tích và Lời khuyên">${icon('sparkle', 'sm')}<span>Phân tích</span></button>
    <button type="button" class="icon-btn" data-action="open-rpe-calc" id="btn-rpe-calc" aria-label="Tính REP theo RPE và %1RM">${icon('calc')}</button>
    <button type="button" class="icon-btn" data-action="manage-templates" id="btn-manage-templates" aria-label="Kho 40 giáo án, lịch tập và thư viện bài tập">${icon('calendar')}</button>`;
  const cycle = buildCycleReview(state, []);
  const cycleBanner =
    cycle && cycle.cycleReady && !session
      ? `<button type="button" class="cycle-ready-banner" data-action="open-cycle-review" id="btn-cycle-banner">
          <div>
            <strong>${cycle.completedFullRotation ? 'Đã xong 1 vòng lịch tập!' : 'Tổng kết chu kỳ 7 ngày đã sẵn sàng'}</strong>
            <small>${cycle.sessionsCount}/${cycle.targetSessions} buổi · Volume ${fmt(cycle.cycleVolume, 0)} kg · Bấm xem đánh giá &amp; đề xuất vòng sau</small>
          </div>
          ${icon('chev-right', 'sm')}
        </button>`
      : '';
  $('#workout-view').innerHTML = `
    ${pageHead(esc(L.fmtDateLong(date)), 'Tập luyện', headBtns)}
    <div class="week-nav">
      <button type="button" class="icon-btn plain" data-action="week-shift" data-delta="-7" id="btn-week-prev" aria-label="Tuần trước">${icon('chev-left')}</button>
      <button type="button" class="week-cal-btn" data-action="open-workout-calendar" id="btn-workout-calendar" aria-label="Mở lịch chọn ngày theo tháng">
        ${icon('calendar', 'sm')}
        <span>Tuần ${L.fmtDateShort(ws)} – ${L.fmtDateShort(L.addDays(ws, 6))}</span>
      </button>
      ${date !== state.today ? `<button type="button" class="chip today-btn" data-action="go-today" id="btn-go-today">Hôm nay</button>` : ''}
      <button type="button" class="icon-btn plain" data-action="week-shift" data-delta="7" id="btn-week-next" aria-label="Tuần sau">${icon('chev-right')}</button>
    </div>
    <div class="week-strip">${weekStripHtml(ws, date)}</div>
    ${cycleBanner}
    ${session ? sessionHtml(session) : planHtml(date)}`;
  rest.updateVisibility();
}

function weekStripHtml(ws, selected) {
  const byDate = new Map(state.sessions.map((s) => [s.date, s]));
  let html = '';
  for (let i = 0; i < 7; i++) {
    const d = L.addDays(ws, i);
    const dt = L.parseISODate(d);
    const wd = dt.getDay();
    const tpl = templateForWeekday(wd);
    const s = byDate.get(d);
    const mark = s ? `<i class="mark ${s.finishedAt ? '' : 'partial'}"></i>` : '';
    const cls = ['day', d === selected && 'selected', d === state.today && 'today'].filter(Boolean).join(' ');
    const label = s ? shortName(s.name) : tpl ? shortName(tpl.name) : 'Nghỉ';
    html += `<button type="button" class="${cls}" data-action="pick-date" data-date="${d}" id="day-${d}" aria-pressed="${d === selected}" aria-label="${L.WEEKDAY_LONG[wd]} ${L.fmtDateShort(d)}: ${esc(label)}">
      <span class="wd">${L.WEEKDAY_SHORT[wd]}</span><span class="dn">${dt.getDate()}</span><span class="tp">${esc(label)}</span>${mark}</button>`;
  }
  return html;
}

function pickedTemplate(date) {
  const picked = state.w.pick[date];
  if (picked === undefined) return templateForDate(date);
  return picked ? tplById(picked) : null;
}

function planHtml(date) {
  const picked = state.w.pick[date];
  const tpl = pickedTemplate(date);
  const isToday = date === state.today;
  const opts = state.templates
    .map((t) => `<option value="${t.id}" ${tpl && tpl.id === t.id ? 'selected' : ''}>${esc(t.name)}${hasWeekday(t) ? ` · ${L.WEEKDAY_SHORT[t.weekday]}` : ''}</option>`)
    .join('');

  let body;
  if (tpl) {
    const items = tpl.exercises
      .map((te, i) => {
        const ex = exById(te.exerciseId);
        if (!ex) return '';
        const last = L.lastPerformance(state.sessions, te.exerciseId, date);
        const rpeTxt = te.rpe ? ` · RPE ${te.rpe} (RIR ${L.rirFromRpe(te.rpe)})` : '';
        return `<li><span class="idx">${i + 1}</span><div class="nm"><strong>${esc(ex.name)}</strong><small>${last ? `Lần trước ${L.fmtDateShort(last.date)}: ${bestSetText(last.sets)}` : 'Chưa có lịch sử'}${rpeTxt}</small></div><span class="tg">${te.sets}×${esc(te.reps)}</span></li>`;
      })
      .join('');
    body = `<p class="eyebrow">${isToday ? 'Lịch hôm nay' : `Lịch ${L.WEEKDAY_LONG[L.parseISODate(date).getDay()].toLowerCase()}`}</p>
      <h3 class="card-title" style="margin:4px 0 0;font-size:21px">${esc(tpl.name)}</h3>
      <ul class="plan-list">${items}</ul>`;
  } else if (picked === undefined) {
    body = `<div class="rest-day"><span class="big-icon">${icon('shield')}</span><h3>Ngày nghỉ</h3><p class="muted small">Hồi phục là lúc cơ bắp phát triển. Bạn vẫn có thể chọn một buổi tập bên dưới hoặc tập Mobility / Cardio.</p></div>`;
  } else {
    body = `<div class="rest-day"><span class="big-icon">${icon('plus')}</span><h3>Buổi trống</h3><p class="muted small">Bắt đầu rồi tự thêm bài tập từ kho ${state.exercises.length} bài HFI.</p></div>`;
  }

  return `<div class="card">
    ${body}
    <label class="field" style="margin:4px 0 14px"><span>Chọn buổi tập</span>
      <select id="tpl-select" data-change="pick-template">${opts}<option value="" ${!tpl ? 'selected' : ''}>Buổi trống (tự thêm bài)</option></select>
    </label>
    <button type="button" class="btn primary lg block" data-action="start-session" id="btn-start-session">${icon('play')} ${tpl ? 'Bắt đầu buổi tập' : 'Bắt đầu buổi trống'}</button>
  </div>`;
}

function sessionHtml(s) {
  const cards = s.entries.length
    ? s.entries.map((en, ei) => exerciseCardHtml(en, ei, s)).join('')
    : `<div class="chart-empty">Chưa có bài tập nào. Thêm bài tập để bắt đầu ghi set.</div>`;
  return `
    <div class="card session-head">
      <div class="sh-top">
        <div>
          <span class="status-pill ${s.finishedAt ? 'done' : ''}">${s.finishedAt ? 'Đã hoàn thành' : 'Đang tập'}</span>
          <h3>${esc(s.name)}</h3>
        </div>
        <button type="button" class="icon-btn" data-action="session-menu" id="btn-session-menu" aria-label="Tùy chọn buổi tập">${icon('more')}</button>
      </div>
      ${s.notes ? `<div class="session-warmup-note">${esc(s.notes)}</div>` : ''}
      <div class="stat-row" id="session-stats">${sessionStatsHtml(s)}</div>
    </div>
    ${cards}
    <button type="button" class="btn ghost block" data-action="add-exercise" id="btn-add-exercise">${icon('plus')} Thêm bài tập</button>
    ${s.finishedAt ? '' : `<button type="button" class="btn primary lg block" data-action="finish-session" id="btn-finish-session">${icon('check')} Kết thúc buổi tập</button>`}`;
}

function sessionStatsHtml(s) {
  const st = L.sessionStats(s);
  return `<div class="stat"><span class="v">${fmt(st.volume, 0)}<small>kg</small></span><span class="k">Volume</span></div>
    <div class="stat"><span class="v">${st.setsDone}<small>/${st.setsTotal}</small></span><span class="k">Set xong</span></div>
    <div class="stat"><span class="v" id="session-time">${durationHtml(st.durationMs)}</span><span class="k">${s.finishedAt ? 'Thời lượng' : 'Đã tập'}</span></div>`;
}

function entryRest(en) {
  return L.num(en.target?.rest) || exById(en.exerciseId)?.rest || state.settings.restDefault;
}

function exerciseCardHtml(en, ei, s) {
  const ex = exById(en.exerciseId);
  const last = L.lastPerformance(state.sessions, en.exerciseId, s.date, s.id);
  const sug = last ? L.suggestOverload(last.sets, en.target?.reps, state.settings.increment) : null;
  const rSec = entryRest(en);
  const done = en.sets.filter((x) => x.done).length;
  const meta = [
    ex?.muscle,
    en.target?.reps ? `${en.target.sets || en.sets.length}×${en.target.reps}` : null,
    en.target?.rpe ? `RPE ${en.target.rpe} (RIR ${L.rirFromRpe(en.target.rpe)})` : null,
    `nghỉ ${rSec}s`,
    en.target?.tempo ? `tempo ${en.target.tempo}` : null,
  ].filter(Boolean).join(' · ');

  const lastHtml = last
    ? `<div class="last-perf">
        <div class="lp-row"><span class="lp-label">Lần trước · ${L.fmtDateShort(last.date)}</span>
        <span class="lp-sets">${last.sets.map((x) => `${fmt(x.weight, 2)}×${x.reps}${x.rpe ? `<span class="dim">@${fmt(x.rpe)}</span>` : ''}${x.feel ? `<span class="dim">(${L.feelLabel(x.feel)})</span>` : ''}`).join(' · ')}</span></div>
        ${sug ? `<div class="lp-suggest ${sug.type}">${icon(sug.type === 'up' ? 'trend-up' : 'target', 'sm')}<span>${esc(sug.text)}</span>
          <button type="button" class="chip" data-action="apply-suggest" data-ei="${ei}">Áp dụng</button></div>` : ''}
      </div>`
    : `<div class="last-perf empty">Chưa có lịch sử cho bài này — hãy ghi set đầu tiên.</div>`;

  return `<article class="card ex-card" data-ei="${ei}" id="ex-card-${ei}">
    <header class="ex-head">
      <div class="ex-title" data-action="view-exercise-detail" data-id="${esc(en.exerciseId)}" style="cursor:pointer"><h3>${esc(en.name)}</h3><p>${esc(meta)}</p></div>
      <button type="button" class="ex-head-swap" data-action="swap-exercise" data-ei="${ei}" id="btn-swap-ex-${ei}" aria-label="Đổi bài tập nhanh">${icon('swap', 'sm')}<span>Đổi</span></button>
      <span class="ex-count ${done === en.sets.length && done > 0 ? 'full' : ''}">${done}/${en.sets.length}</span>
      <button type="button" class="icon-btn plain" data-action="exercise-menu" data-ei="${ei}" aria-label="Tùy chọn bài tập">${icon('more')}</button>
    </header>
    ${lastHtml}
    <div class="set-head" aria-hidden="true"><span>Set</span><span>kg</span><span>Reps</span><span>RPE</span><span>✓</span></div>
    <div class="sets">${en.sets.map((x, si) => setRowHtml(x, si, ei, last)).join('')}</div>
    <div class="ex-foot">
      <button type="button" class="btn ghost sm" data-action="add-set" data-ei="${ei}">${icon('plus', 'sm')} Thêm set</button>
      <button type="button" class="btn sm" data-action="rest-start" data-sec="${rSec}">${icon('timer', 'sm')} Nghỉ ${rSec}s</button>
    </div>
  </article>`;
}

function setRowHtml(set, si, ei, last) {
  const ph = last ? last.sets[si] || last.sets[last.sets.length - 1] : null;
  const open = state.w.expanded.has(`${ei}:${si}`);
  const n = si + 1;
  const rir = L.rirFromRpe(set.rpe);
  const hasDetail = !!(set.tempo || set.note || set.feel);
  return `<div class="set ${set.done ? 'done' : ''} ${open ? 'open' : ''}" data-ei="${ei}" data-si="${si}">
    <div class="set-main">
      <button type="button" class="set-num" data-action="toggle-set-detail" aria-expanded="${open}" aria-label="Set ${n}: RIR, đánh giá tạ, tempo, ghi chú">${n}${hasDetail ? '<i class="dot"></i>' : ''}</button>
      <input data-f="weight" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="${inVal(set.weight)}" placeholder="${ph ? inVal(ph.weight) : '0'}" aria-label="Mức tạ (kg) set ${n}">
      <input data-f="reps" inputmode="numeric" pattern="[0-9]*" enterkeyhint="next" autocomplete="off" value="${inVal(set.reps)}" placeholder="${ph ? ph.reps : '0'}" aria-label="Số reps set ${n}">
      <input data-f="rpe" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${inVal(set.rpe)}" placeholder="${ph && ph.rpe ? inVal(ph.rpe) : '–'}" aria-label="RPE (1–10) set ${n}">
      <button type="button" class="check" data-action="toggle-done" aria-pressed="${!!set.done}" aria-label="Hoàn thành set ${n}">${icon('check')}</button>
    </div>
    <div class="set-detail-v2">
      <div class="feel-bar">
        <span class="rir-pill" data-rir-el>RIR: ${rir !== null ? fmt(rir) : '–'}</span>
        ${L.WEIGHT_FEELS.map((fl) => `<button type="button" class="chip ${fl.id} ${set.feel === fl.id ? 'active' : ''}" data-action="set-feel" data-feel="${fl.id}">${fl.label}</button>`).join('')}
      </div>
      <div class="set-detail-row">
        <label class="mini"><span>Tempo</span><input data-f="tempo" autocomplete="off" value="${esc(set.tempo || '')}" placeholder="3-1-1-0"></label>
        <label class="mini"><span>Ghi chú</span><input data-f="note" autocomplete="off" value="${esc(set.note || '')}" placeholder="vd: khoá vai tốt"></label>
        <button type="button" class="icon-btn danger" data-action="delete-set" aria-label="Xoá set ${n}">${icon('trash')}</button>
      </div>
    </div>
  </div>`;
}

function rerenderCard(ei) {
  const s = state.w.session;
  const card = $(`#ex-card-${ei}`);
  if (!s || !card) return renderWorkout();
  card.outerHTML = exerciseCardHtml(s.entries[ei], ei, s);
  updateSessionStats();
}

function updateSessionStats() {
  const s = state.w.session;
  const el = $('#session-stats');
  if (s && el) el.innerHTML = sessionStatsHtml(s);
}

function blankSet(tempo = '') {
  return { weight: null, reps: null, rpe: null, feel: '', tempo, note: '', done: false };
}

function makeEntry(exerciseId, te = {}) {
  const ex = exById(exerciseId);
  if (!ex) return null;
  const n = L.clamp(toInt(te.sets) || 3, 1, 20);
  const tempo = te.tempo || '';
  return {
    exerciseId,
    name: ex.name,
    target: { sets: n, reps: te.reps || '8-12', rest: toInt(te.rest) || ex.rest || state.settings.restDefault, tempo, rpe: te.rpe || null },
    sets: Array.from({ length: n }, () => blankSet(tempo)),
  };
}

async function startSession() {
  const date = state.w.date;
  if (sessionForDate(date)) return renderWorkout();
  const tpl = pickedTemplate(date);
  const now = new Date();
  const start = L.parseISODate(date);
  start.setHours(now.getHours(), now.getMinutes(), now.getSeconds());
  const session = {
    id: uid('ses'),
    date,
    templateId: tpl?.id || null,
    name: tpl ? tpl.name : 'Buổi tập tự do',
    startedAt: date === state.today ? Date.now() : start.getTime(),
    finishedAt: null,
    notes: '',
    entries: tpl ? tpl.exercises.map((te) => makeEntry(te.exerciseId, te)).filter(Boolean) : [],
  };
  state.sessions.push(session);
  sortCaches();
  await db.put('sessions', session);
  audio.unlock();
  state.w.expanded.clear();
  renderWorkout();
  toast(tpl ? `Bắt đầu: ${shortName(tpl.name)} — cố lên!` : 'Đã tạo buổi trống');
  if (!tpl) openAddExercise();
}

function setFromEl(el) {
  const row = el.closest('.set');
  if (!row || !state.w.session) return null;
  const ei = Number(row.dataset.ei);
  const si = Number(row.dataset.si);
  const en = state.w.session.entries[ei];
  return { row, ei, si, en, set: en?.sets[si] };
}

function syncSetDot(row, set) {
  const numBtn = row.querySelector('.set-num');
  if (!numBtn) return;
  const hasDot = !!numBtn.querySelector('.dot');
  const need = !!(set.tempo || set.note || set.feel);
  if (need && !hasDot) numBtn.insertAdjacentHTML('beforeend', '<i class="dot"></i>');
  if (!need && hasDot) numBtn.querySelector('.dot').remove();
}

function onSetInput(e) {
  const inp = e.target.closest('input[data-f]');
  if (!inp) return;
  const ctx = setFromEl(inp);
  if (!ctx?.set) return;
  const f = inp.dataset.f;
  const v = inp.value;
  if (f === 'weight') ctx.set.weight = L.parseNum(v);
  else if (f === 'reps') ctx.set.reps = toInt(v);
  else if (f === 'rpe') {
    ctx.set.rpe = L.parseNum(v);
    const rirEl = ctx.row.querySelector('[data-rir-el]');
    const rir = L.rirFromRpe(ctx.set.rpe);
    if (rirEl) rirEl.textContent = `RIR: ${rir !== null ? fmt(rir) : '–'}`;
  } else ctx.set[f] = v;
  saveSession();
  if (ctx.set.done) updateSessionStats();
}

function onSetChange(e) {
  const inp = e.target.closest('input[data-f]');
  if (!inp) return;
  const ctx = setFromEl(inp);
  if (!ctx?.set) return;
  const f = inp.dataset.f;
  if (f === 'rpe' && ctx.set.rpe !== null) {
    ctx.set.rpe = L.clamp(Math.round(ctx.set.rpe * 2) / 2, 1, 10);
    inp.value = inVal(ctx.set.rpe);
    const rirEl = ctx.row.querySelector('[data-rir-el]');
    if (rirEl) rirEl.textContent = `RIR: ${fmt(L.rirFromRpe(ctx.set.rpe))}`;
  }
  if (f === 'weight' && ctx.set.weight !== null) {
    ctx.set.weight = L.clamp(L.round(ctx.set.weight, 2), 0, 1000);
    inp.value = inVal(ctx.set.weight);
  }
  if (f === 'reps' && ctx.set.reps !== null) {
    ctx.set.reps = L.clamp(ctx.set.reps, 0, 999);
    inp.value = inVal(ctx.set.reps);
  }
  if (f === 'tempo' || f === 'note') {
    ctx.set[f] = inp.value.trim();
    syncSetDot(ctx.row, ctx.set);
  }
  saveSession();
}

function setFeel(el) {
  const ctx = setFromEl(el);
  if (!ctx?.set) return;
  const next = ctx.set.feel === el.dataset.feel ? '' : el.dataset.feel;
  ctx.set.feel = next;
  ctx.row.querySelectorAll('[data-action="set-feel"]').forEach((b) => b.classList.toggle('active', b.dataset.feel === next));
  syncSetDot(ctx.row, ctx.set);
  saveSession();
}

async function toggleDone(el) {
  const ctx = setFromEl(el);
  if (!ctx?.set) return;
  const { row, ei, si, en, set } = ctx;
  if (!set.done) {
    const wIn = row.querySelector('[data-f="weight"]');
    const rIn = row.querySelector('[data-f="reps"]');
    const pIn = row.querySelector('[data-f="rpe"]');
    if (set.weight === null) set.weight = L.parseNum(wIn.placeholder) ?? 0;
    if (set.reps === null) set.reps = toInt(rIn.placeholder);
    if (set.rpe === null && pIn.placeholder !== '–') set.rpe = L.parseNum(pIn.placeholder);
    if (!set.reps || set.reps <= 0) {
      set.reps = null;
      toast('Nhập số reps trước khi hoàn thành set', 'error');
      rIn.focus();
      return;
    }
    set.done = true;
    if (navigator.vibrate) navigator.vibrate(12);
  } else {
    set.done = false;
  }
  const last = L.lastPerformance(state.sessions, en.exerciseId, state.w.session.date, state.w.session.id);
  row.outerHTML = setRowHtml(set, si, ei, last);
  const card = $(`#ex-card-${ei}`);
  const newRow = card.querySelector(`.set[data-si="${si}"]`);
  if (set.done) newRow.classList.add('pop');
  const done = en.sets.filter((x) => x.done).length;
  const badge = card.querySelector('.ex-count');
  badge.textContent = `${done}/${en.sets.length}`;
  badge.classList.toggle('full', done === en.sets.length);
  updateSessionStats();
  await saveSessionNow();
  if (set.done && state.settings.autoRest) rest.start(entryRest(en));
}

function addSet(el) {
  const ei = Number(el.dataset.ei);
  const en = state.w.session.entries[ei];
  const prev = en.sets[en.sets.length - 1];
  en.sets.push(prev ? { ...blankSet(prev.tempo), weight: prev.weight, reps: prev.reps } : blankSet(en.target?.tempo || ''));
  rerenderCard(ei);
  saveSession();
}

function deleteSet(el) {
  const ctx = setFromEl(el);
  if (!ctx) return;
  if (ctx.set.done && !confirm(`Xoá set ${ctx.si + 1} đã hoàn thành?`)) return;
  ctx.en.sets.splice(ctx.si, 1);
  state.w.expanded.clear();
  rerenderCard(ctx.ei);
  saveSession();
}

function applySuggest(el) {
  const ei = Number(el.dataset.ei);
  const s = state.w.session;
  const en = s.entries[ei];
  const last = L.lastPerformance(state.sessions, en.exerciseId, s.date, s.id);
  const sug = last && L.suggestOverload(last.sets, en.target?.reps, state.settings.increment);
  if (!sug) return;
  for (const set of en.sets) {
    if (set.done) continue;
    set.weight = sug.weight;
    if (set.reps === null) set.reps = sug.reps;
  }
  rerenderCard(ei);
  saveSession();
  toast(`Đã áp dụng ${fmt(sug.weight, 2)} kg cho các set chưa tập`);
}

function openExerciseMenu(el) {
  const ei = Number(el.dataset.ei);
  const s = state.w.session;
  const en = s.entries[ei];
  const rSec = entryRest(en);
  sheet.open({
    title: en.name,
    body: `<div class="stack">
      <div class="field"><span>Thời gian nghỉ cho bài này</span>
        <div class="chip-row">${[45, 60, 90, 120, 150, 180, 240].map((v) => `<button type="button" class="chip ${v === rSec ? 'active' : ''}" data-sa="rest" data-v="${v}">${v}s</button>`).join('')}</div></div>
      <label class="field"><span>Tempo mặc định (áp cho set chưa nhập)</span><input id="em-tempo" value="${esc(en.target?.tempo || '')}" placeholder="3-1-1-0" autocomplete="off"></label>
      <div class="menu-list">
        <button type="button" class="btn" data-sa="rm-calc">${icon('calc')} Tính tạ / REP theo RPE &amp; %1RM</button>
        <button type="button" class="btn" data-sa="up" ${ei === 0 ? 'disabled' : ''}>${icon('up')} Di chuyển lên</button>
        <button type="button" class="btn" data-sa="down" ${ei === s.entries.length - 1 ? 'disabled' : ''}>${icon('down')} Di chuyển xuống</button>
        <button type="button" class="btn" data-sa="swap">${icon('refresh')} Đổi sang bài khác (máy bận)</button>
        <button type="button" class="btn danger" data-sa="remove">${icon('trash')} Xoá khỏi buổi tập</button>
      </div></div>`,
    onMount(body) {
      body.querySelector('#em-tempo').addEventListener('change', (e) => {
        const t = e.target.value.trim();
        en.target = { ...(en.target || {}), tempo: t };
        en.sets.forEach((x) => { if (!x.done && !x.tempo) x.tempo = t; });
        saveSession();
        rerenderCard(ei);
      });
      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        const a = b.dataset.sa;
        if (a === 'rm-calc') { openRpeRmSheet({ sheet, state, exerciseId: en.exerciseId }); return; }
        if (a === 'rest') {
          en.target = { ...(en.target || {}), rest: Number(b.dataset.v) };
          body.querySelectorAll('[data-sa="rest"]').forEach((c) => c.classList.toggle('active', c === b));
          saveSession();
          rerenderCard(ei);
          return;
        }
        if (a === 'up' || a === 'down') {
          const j = a === 'up' ? ei - 1 : ei + 1;
          [s.entries[ei], s.entries[j]] = [s.entries[j], s.entries[ei]];
          state.w.expanded.clear();
          sheet.close();
          saveSession();
          renderWorkout();
          $(`#ex-card-${j}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        if (a === 'swap') {
          openQuickSwapForEntry(ei);
          return;
        }
        if (a === 'remove') {
          const doneCount = en.sets.filter((x) => x.done).length;
          if (doneCount && !confirm(`Bài này có ${doneCount} set đã hoàn thành. Vẫn xoá?`)) return;
          s.entries.splice(ei, 1);
          state.w.expanded.clear();
          sheet.close();
          saveSession();
          renderWorkout();
        }
      });
    },
  });
}

function openDetailForExercise(ex, { onBack = null, allowEdit = false } = {}) {
  if (!ex) return;
  openExerciseDetailSheet({
    sheet,
    exercise: ex,
    allExercises: state.exercises,
    sessions: state.sessions,
    onBack,
    onEdit: allowEdit ? (e) => openExerciseEditor(e) : null,
  });
}

function swapExerciseInSession(ei, newEx) {
  const s = state.w.session;
  const en = s?.entries?.[ei];
  if (!en || !newEx) return;
  const oldName = en.name;
  en.exerciseId = newEx.id;
  en.name = newEx.name;
  en.target = { ...(en.target || {}), rest: newEx.rest || en.target?.rest || state.settings.restDefault };
  // Chỉ reset các set chưa hoàn thành để hiển thị placeholder lịch sử bài mới; giữ nguyên set đã tập & các bài khác.
  en.sets.forEach((x) => {
    if (!x.done) {
      x.weight = null;
      x.reps = null;
      x.rpe = null;
    }
  });
  sheet.close();
  saveSession();
  renderWorkout();
  $(`#ex-card-${ei}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  toast(`Đã đổi "${oldName}" → "${newEx.name}"`, 'success');
}

function openQuickSwapForEntry(ei) {
  const s = state.w.session;
  const en = s?.entries?.[ei];
  if (!en) return;
  openQuickSwapSheet({
    sheet,
    entry: en,
    entryIndex: ei,
    session: s,
    allExercises: state.exercises,
    sessions: state.sessions,
    onSwap: (newEx) => swapExerciseInSession(ei, newEx),
    onViewDetail: (ex, backFn) => openDetailForExercise(ex, { onBack: backFn }),
  });
}

function openSessionMenu() {
  const s = state.w.session;
  if (!s) return;
  sheet.open({
    title: 'Tùy chọn buổi tập',
    body: `<div class="menu-list">
      <button type="button" class="btn" data-sa="rename">${icon('edit')} Đổi tên buổi tập</button>
      ${s.finishedAt ? `<button type="button" class="btn" data-sa="reopen">${icon('refresh')} Mở lại buổi tập</button>` : ''}
      <button type="button" class="btn" data-sa="save-tpl">${icon('calendar')} Lưu thành lịch mẫu mới</button>
      <button type="button" class="btn danger" data-sa="delete">${icon('trash')} Xoá buổi tập</button>
    </div>`,
    onMount(body) {
      body.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        const a = b.dataset.sa;
        if (a === 'rename') {
          const name = prompt('Tên buổi tập', s.name);
          if (name && name.trim()) {
            s.name = name.trim();
            await saveSessionNow();
            sheet.close();
            renderWorkout();
          }
        } else if (a === 'reopen') {
          s.finishedAt = null;
          await saveSessionNow();
          sheet.close();
          renderWorkout();
        } else if (a === 'save-tpl') {
          const draft = {
            id: uid('tpl'),
            name: `${s.name} (mẫu)`,
            weekday: null,
            order: state.templates.length,
            exercises: s.entries.map((en) => ({
              exerciseId: en.exerciseId,
              sets: en.sets.length || 3,
              reps: en.target?.reps || '8-12',
              rest: entryRest(en),
              tempo: en.target?.tempo || '',
              rpe: en.target?.rpe || null,
            })),
          };
          openTemplateEditor(draft, true);
        } else if (a === 'delete') {
          if (!confirm(`Xoá buổi "${s.name}" ngày ${L.fmtDateShort(s.date)}? Không thể hoàn tác.`)) return;
          await db.delete('sessions', s.id);
          state.sessions = state.sessions.filter((x) => x.id !== s.id);
          state.w.session = null;
          sheet.close();
          renderWorkout();
          toast('Đã xoá buổi tập');
        }
      });
    },
  });
}

function openAddExercise() {
  const s = state.w.session;
  if (!s) return;
  openExercisePicker({
    title: 'Thêm bài tập',
    onPick: (ex) => {
      const entry = makeEntry(ex.id, { sets: 3, reps: '8-12', rest: ex.rest, tempo: '' });
      s.entries.push(entry);
      sheet.close();
      saveSession();
      renderWorkout();
      $(`#ex-card-${s.entries.length - 1}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
  });
}

function newPRs(session) {
  const before = new Map(
    L.personalRecords(state.sessions.filter((x) => x.id !== session.id && x.date <= session.date)).map((p) => [p.exerciseId, p]),
  );
  return L.personalRecords([session])
    .map((p) => {
      const b = before.get(p.exerciseId);
      if (!b) return null;
      if (p.maxWeight > b.maxWeight) return { ...p, kind: 'weight', prev: b.maxWeight };
      if (p.bestE1RM > b.bestE1RM) return { ...p, kind: 'e1rm', prev: b.bestE1RM };
      return null;
    })
    .filter(Boolean);
}

async function finishSession() {
  const s = state.w.session;
  if (!s) return;
  const st = L.sessionStats(s);
  const left = st.setsTotal - st.setsDone;
  if (st.setsDone === 0 && !confirm('Chưa có set nào hoàn thành. Vẫn kết thúc buổi tập?')) return;
  if (st.setsDone > 0 && left > 0 && !confirm(`Còn ${left} set chưa hoàn thành. Vẫn kết thúc?`)) return;
  s.finishedAt = s.date === state.today ? Date.now() : (s.startedAt || Date.now()) + 60 * 60000;
  await saveSessionNow();
  rest.stop();
  renderWorkout();
  const fin = L.sessionStats(s);
  const review = buildPostWorkoutReview(s, state.sessions, state.exercises);
  const cycle = buildCycleReview(state, []);
  sheet.open({
    title: 'Tổng kết buổi tập',
    body: `<div class="summary-hero"><span class="big-icon">${icon('check')}</span><h3>Hoàn thành!</h3><p class="muted">${esc(s.name)} · ${durationHtml(fin.durationMs)}</p></div>
      ${renderPostWorkoutReviewHtml(review)}
      ${
        cycle?.completedFullRotation
          ? `<div class="cycle-complete-callout">
              <strong>Chúc mừng! Bạn vừa hoàn thành trọn vẹn 1 vòng lịch tập.</strong>
              <button type="button" class="btn sm" data-action="open-cycle-review">Xem Tổng kết chu kỳ →</button>
            </div>`
          : ''
      }
      <div class="sheet-actions" style="margin-top:14px">
        <button type="button" class="btn" data-action="open-ai-coach">Phân tích hôm nay</button>
        <button type="button" class="btn primary" data-action="close-sheet">Xong</button>
      </div>`,
  });
}

/* ---------- Thư viện bài tập (167 bài HFI) & Lịch mẫu ---------- */

function exerciseFormHtml(ex = {}) {
  const muscles = [...new Set(state.exercises.map((e) => e.muscle).filter(Boolean))];
  return `<div class="stack">
    <label class="field"><span>Tên bài tập</span><input id="exf-name" value="${esc(ex.name || '')}" placeholder="vd: Đẩy ngực máy" autocomplete="off"></label>
    <div class="form-grid">
      <label class="field"><span>Nhóm cơ</span><input id="exf-muscle" list="exf-muscles" value="${esc(ex.muscle || '')}" placeholder="Ngực" autocomplete="off">
        <datalist id="exf-muscles">${muscles.map((m) => `<option value="${esc(m)}">`).join('')}</datalist></label>
      <label class="field"><span>Nghỉ mặc định</span><select id="exf-rest">${[45, 60, 90, 120, 150, 180, 240].map((v) => `<option value="${v}" ${(ex.rest || 90) === v ? 'selected' : ''}>${v} giây</option>`).join('')}</select></label>
    </div></div>`;
}

function readExerciseForm(body) {
  const name = body.querySelector('#exf-name').value.trim();
  if (!name) {
    toast('Nhập tên bài tập', 'error');
    body.querySelector('#exf-name').focus();
    return null;
  }
  return {
    name,
    muscle: body.querySelector('#exf-muscle').value.trim() || 'Khác',
    rest: Number(body.querySelector('#exf-rest').value) || 90,
  };
}

function movementPillsHtml(muscle, activeMv = '') {
  if (!muscle) return '';
  const inMuscle = state.exercises.filter((e) => e.muscle === muscle);
  const preset = MOVEMENTS_BY_MUSCLE[muscle] || [];
  const discovered = [...new Set(inMuscle.flatMap((e) => e.movements || []))];
  const ordered = [...new Set([...preset, ...discovered])].filter((mv) =>
    inMuscle.some((e) => (e.movements || []).includes(mv)),
  );
  if (!ordered.length) return '';
  const counts = new Map(ordered.map((mv) => [mv, inMuscle.filter((e) => (e.movements || []).includes(mv)).length]));
  return `<div class="mv-pills" id="mv-pills">
    <button type="button" class="chip ${!activeMv ? 'active' : ''}" data-sa="mv" data-mv="">Tất cả chuyển động (${inMuscle.length})</button>
    ${ordered.map((mv) => `<button type="button" class="chip ${activeMv === mv ? 'active' : ''}" data-sa="mv" data-mv="${esc(mv)}">${esc(mv)} (${counts.get(mv)})</button>`).join('')}
  </div>`;
}

function exerciseRowHtml(e, mode) {
  const mv = (e.movements && e.movements[0]) || '';
  const sub = `${mv ? `${esc(mv)} · ` : ''}Nghỉ ${e.rest || 90}s${e.beginner ? ' · NB' : ''}`;
  if (mode === 'library') {
    return `<div class="ex-lib-row">
      <button type="button" class="list-item" data-sa="detail" data-id="${esc(e.id)}"><div class="nm"><strong>${esc(e.name)}</strong><small>${sub}</small></div>${icon('chev-right', 'sm')}</button>
      <button type="button" class="icon-btn plain" data-sa="edit" data-id="${esc(e.id)}" aria-label="Sửa ${esc(e.name)}">${icon('edit', 'sm')}</button>
    </div>`;
  }
  return `<div class="ex-lib-row">
    <button type="button" class="list-item" data-sa="pick" data-id="${esc(e.id)}"><div class="nm"><strong>${esc(e.name)}</strong><small>${sub}</small></div>${icon('plus', 'sm')}</button>
    <button type="button" class="icon-btn plain" data-sa="detail" data-id="${esc(e.id)}" aria-label="Chi tiết ${esc(e.name)}">${icon('list', 'sm')}</button>
  </div>`;
}

function exerciseListHtml(q, opts = {}) {
  const mode = typeof opts === 'boolean' ? (opts ? 'library' : 'pick') : (opts.mode || 'pick');
  const muscleFilter = typeof opts === 'object' ? (opts.muscleFilter || '') : '';
  const movementFilter = typeof opts === 'object' ? (opts.movementFilter || '') : '';

  const base = state.exercises.filter((e) => {
    if (muscleFilter && e.muscle !== muscleFilter) return false;
    if (movementFilter && !(e.movements || []).includes(movementFilter)) return false;
    return true;
  });

  const nq = norm(q).trim();
  const list = nq
    ? rankByQuery(base, nq, (e) => e.name, (e) => `${e.muscle} ${(e.movements || []).join(' ')}`)
    : base;

  if (!list.length) return `<div class="list-empty">Không tìm thấy bài tập phù hợp.</div>`;

  // Khi đang tìm kiếm, giữ thứ tự khớp chính xác / bắt đầu bằng từ khoá ở trên cùng (không xáo trộn theo nhóm)
  if (nq || muscleFilter) {
    const label = muscleFilter
      ? `${muscleFilter}${movementFilter ? ` · ${movementFilter}` : ''} (${list.length})`
      : `Kết quả phù hợp (${list.length})`;
    return `<div class="list-group">${esc(label)}</div>${list.map((e) => exerciseRowHtml(e, mode)).join('')}`;
  }

  const groups = new Map();
  for (const e of list) {
    const g = e.muscle || 'Khác';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(e);
  }
  return [...groups.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], 'vi'))
    .map(([g, items]) => `<div class="list-group">${esc(g)} (${items.length})</div>${items.map((e) => exerciseRowHtml(e, mode)).join('')}`)
    .join('');
}

function openExercisePicker({ title = 'Chọn bài tập', onPick, onBack, initial = {} }) {
  let muscle = initial.muscle || '';
  let movement = initial.movement || '';
  let query = initial.query || '';
  const muscles = [...new Set(state.exercises.map((e) => e.muscle).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
  sheet.open({
    title,
    tall: true,
    flexBody: true,
    body: `<div class="search">
        ${onBack ? `<button type="button" class="btn sm ghost" data-sa="back" style="margin-bottom:8px">${icon('chev-left', 'sm')} Quay lại</button>` : ''}
        <div class="search-box">${icon('search')}<input class="input" type="search" id="ex-search" value="${esc(query)}" placeholder="Tìm trong ${state.exercises.length} bài tập hoặc tên chuyển động…" autocomplete="off" enterkeyhint="search"></div>
        <div class="cat-pills" id="ex-cat-pills">
          <button type="button" class="chip ${!muscle ? 'active' : ''}" data-sa="cat" data-cat="">Tất cả (${state.exercises.length})</button>
          ${muscles.map((m) => `<button type="button" class="chip ${muscle === m ? 'active' : ''}" data-sa="cat" data-cat="${esc(m)}">${esc(m)}</button>`).join('')}
        </div>
        <div id="ex-mv-wrap">${movementPillsHtml(muscle, movement)}</div>
      </div>
      <div class="list sheet-scroll-list" id="ex-list">${exerciseListHtml(query, { mode: 'pick', muscleFilter: muscle, movementFilter: movement })}</div>
      <div class="sheet-flex-foot">
        <details class="card" style="margin:0"><summary>${icon('plus')} Tạo bài tập mới ${icon('chev-down', 'chev')}</summary>
          ${exerciseFormHtml()}<button type="button" class="btn primary block" style="margin-top:12px" data-sa="create">Tạo &amp; chọn</button></details>
      </div>`,
    onMount(body) {
      const search = body.querySelector('#ex-search');
      const listEl = body.querySelector('#ex-list');
      const catBar = body.querySelector('#ex-cat-pills');
      const mvWrap = body.querySelector('#ex-mv-wrap');

      if (catBar && initial.catScrollLeft > 0) catBar.scrollLeft = initial.catScrollLeft;
      const initMvBar = mvWrap.querySelector('#mv-pills');
      if (initMvBar && initial.mvScrollLeft > 0) initMvBar.scrollLeft = initial.mvScrollLeft;

      const refreshList = () => {
        query = search.value;
        listEl.innerHTML = exerciseListHtml(query, { mode: 'pick', muscleFilter: muscle, movementFilter: movement });
        listEl.scrollTop = 0;
      };
      search.addEventListener('input', refreshList);
      body.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        if (b.dataset.sa === 'back') onBack?.();
        else if (b.dataset.sa === 'cat') {
          const prevCatScroll = catBar ? catBar.scrollLeft : 0;
          const nextMuscle = b.dataset.cat;
          const changedMuscle = nextMuscle !== muscle;
          muscle = nextMuscle;
          catBar?.querySelectorAll('[data-sa="cat"]').forEach((c) => c.classList.toggle('active', c === b));
          if (catBar) {
            catBar.scrollLeft = prevCatScroll;
            ensurePillVisible(catBar, b);
          }
          if (changedMuscle) {
            movement = '';
            mvWrap.innerHTML = movementPillsHtml(muscle, movement);
          }
          refreshList();
        } else if (b.dataset.sa === 'mv') {
          const mvBar = mvWrap.querySelector('#mv-pills');
          const prevMvScroll = mvBar ? mvBar.scrollLeft : 0;
          movement = b.dataset.mv;
          mvBar?.querySelectorAll('[data-sa="mv"]').forEach((c) => c.classList.toggle('active', c === b));
          if (mvBar) {
            mvBar.scrollLeft = prevMvScroll;
            ensurePillVisible(mvBar, b);
          }
          refreshList();
        } else if (b.dataset.sa === 'pick') {
          const ex = exById(b.dataset.id);
          if (ex) onPick(ex);
        } else if (b.dataset.sa === 'detail') {
          const ex = exById(b.dataset.id);
          const mvBar = mvWrap.querySelector('#mv-pills');
          const snap = {
            muscle,
            movement,
            query,
            catScrollLeft: catBar ? catBar.scrollLeft : 0,
            mvScrollLeft: mvBar ? mvBar.scrollLeft : 0,
          };
          if (ex) openDetailForExercise(ex, { onBack: () => openExercisePicker({ title, onPick, onBack, initial: snap }) });
        } else if (b.dataset.sa === 'create') {
          const data = readExerciseForm(body);
          if (!data) return;
          const ex = enrichExercise({ id: uid('ex'), ...data, custom: true });
          await db.put('exercises', ex);
          state.exercises.push(ex);
          sortCaches();
          toast(`Đã tạo "${ex.name}"`, 'success');
          onPick(ex);
        }
      });
    },
  });
}

async function applyWorkoutProgram(program, mode = 'replace') {
  if (!program) return;
  if (mode === 'replace') {
    const hasCustom = state.templates.some((t) => !t.id.startsWith('tpl_'));
    if (
      hasCustom &&
      !confirm(`Thay thế toàn bộ ${state.templates.length} buổi tập đang dùng bằng "${program.name}" (${program.daysPerWeek} buổi/tuần)?\nLịch sử tập đã lưu vẫn giữ nguyên 100%.`)
    ) {
      return;
    }
    await db.clear('templates');
    const built = buildTemplatesFromProgram(program, { mode: 'replace', startOrder: 0, uidFn: uid });
    await db.bulkPut('templates', built);
  } else {
    const built = buildTemplatesFromProgram(program, { mode: 'append', startOrder: state.templates.length, uidFn: uid });
    await db.bulkPut('templates', built);
  }
  await refreshCache();
  state.w.pick = {};
  renderWorkout();
  openTemplateManager({ initialTab: 'my' });
  toast(
    mode === 'replace'
      ? `Đã áp dụng "${program.name}" (${program.daysPerWeek} buổi/tuần)`
      : `Đã thêm ${program.days.length} buổi từ "${program.name}" vào lịch của bạn`,
    'success',
  );
}

function openProgramPreview(program, backState = {}) {
  const isMax = program.goal === 'maximalist';
  const daysHtml = program.days
    .map(
      (d, di) => `<div class="prog-day-card">
        <div class="prog-day-head">
          <strong>${di + 1}. ${esc(d.name)}</strong>
          <span class="muted small">${d.weekday ? L.WEEKDAY_SHORT[d.weekday] : 'Linh hoạt'} · ${d.exercises.length} bài</span>
        </div>
        <ul class="prog-ex-list">
          ${d.exercises
            .map((te) => {
              const ex = exById(te.exerciseId);
              return `<li>
                <span class="prog-ex-name">${esc(ex ? ex.name : te.exerciseId)}</span>
                <span class="prog-ex-spec">${te.sets}×${esc(te.reps)} · RPE ${esc(te.rpe)} · ${esc(te.tempo)} · ${te.rest}s</span>
              </li>`;
            })
            .join('')}
        </ul>
      </div>`,
    )
    .join('');

  sheet.open({
    title: program.name,
    body: `
      <button type="button" class="chip" data-pp="back" style="margin-bottom:10px">← Quay lại Kho Giáo án</button>
      <div class="prog-meta-card">
        <div class="prog-badges">
          <span class="ai-pill online">${program.daysPerWeek} buổi/tuần</span>
          <span class="ai-pill offline">${esc(program.split)}</span>
          <span class="ai-pill offline">~${program.estSetsPerWeek || 0} set/tuần</span>
        </div>
        <p class="small" style="margin:8px 0 0">${esc(program.summary)}</p>
        ${isMax ? `<div class="max-note-box" style="margin-top:8px">${esc(MAXIMALIST_NOTE)}</div>` : ''}
      </div>
      <div class="stack" style="margin-top:12px">${daysHtml}</div>
      <div class="sheet-actions" style="margin-top:14px">
        <button type="button" class="btn" data-pp="append" id="btn-prog-append">Thêm thành lịch mới</button>
        <button type="button" class="btn primary" data-pp="replace" id="btn-prog-replace">Thay thế lịch đang dùng</button>
      </div>`,
    onMount(body) {
      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-pp]');
        if (!b) return;
        const a = b.dataset.pp;
        if (a === 'back') openTemplateManager({ initialTab: 'hub', ...backState });
        else if (a === 'replace') applyWorkoutProgram(program, 'replace');
        else if (a === 'append') applyWorkoutProgram(program, 'append');
      });
    },
  });
}

function openTemplateManager({ initialTab = 'my', goalFilter = 'all', freqFilter = 'all', goalScroll = 0, freqScroll = 0 } = {}) {
  let activeTab = initialTab; // 'my' | 'hub'
  let curGoal = goalFilter;
  let curFreq = freqFilter;

  const matchFreq = (days, f) => {
    if (f === 'all') return true;
    if (f === '2-3') return days <= 3;
    return String(days) === f;
  };

  const renderMyTabHtml = () => {
    const items = state.templates
      .map(
        (t) => `<button type="button" class="list-item" data-sa="edit" data-id="${t.id}">
          <div class="nm"><strong>${esc(t.name)}</strong><small>${weekdayLabel(t.weekday)} · ${t.exercises.length} bài tập</small></div>
          ${icon('chev-right', 'sm')}
        </button>`,
      )
      .join('');
    return `
      <p class="hint" style="margin:0 0 10px">Bạn đang có <b>${state.templates.length} buổi tập</b> trong lịch hiện tại. Chạm để sửa, hoặc chuyển sang tab <b>Kho Giáo án (${WORKOUT_PROGRAM_COUNT})</b> để chọn lịch mới.</p>
      <div class="list">${items || '<div class="list-empty">Chưa có buổi tập mẫu.</div>'}</div>
      <div class="stack" style="margin-top:14px">
        <button type="button" class="btn primary block" data-sa="new" id="btn-new-template">${icon('plus')} Tạo buổi tập mới</button>
        <button type="button" class="btn block" data-sa="library" id="btn-exercise-library">${icon('list')} Thư viện bài tập HFI (${state.exercises.length} bài)</button>
      </div>`;
  };

  const renderHubListHtml = () => {
    const list = WORKOUT_PROGRAMS.filter(
      (p) => (curGoal === 'all' || p.goal === curGoal) && matchFreq(p.daysPerWeek, curFreq),
    );
    const maxBanner =
      curGoal === 'maximalist'
        ? `<div class="max-note-box" id="maximalist-note">${esc(MAXIMALIST_NOTE)}</div>`
        : '';
    return `
      ${maxBanner}
      <p class="hint" style="margin:6px 0 8px">Hiển thị <b>${list.length}</b> / ${WORKOUT_PROGRAM_COUNT} giáo án chuẩn PT · Chạm để xem chi tiết &amp; áp dụng.</p>
      <div class="stack" id="program-hub-list">
        ${
          list.length
            ? list
                .map(
                  (p) => `<button type="button" class="prog-card" data-sa="preview-prog" data-pid="${esc(p.id)}">
                    <div class="prog-card-top">
                      <strong>${esc(p.name)}</strong>
                      <span class="prog-days-pill">${p.daysPerWeek}b/tuần</span>
                    </div>
                    <div class="prog-card-sub">${esc(p.split)} · ~${p.estSetsPerWeek || 0} set/tuần</div>
                    <p class="prog-card-desc">${esc(p.summary)}</p>
                  </button>`,
                )
                .join('')
            : '<div class="list-empty">Không có giáo án nào khớp bộ lọc này.</div>'
        }
      </div>`;
  };

  sheet.open({
    title: 'Lịch tập & Kho Giáo án',
    body: `
      <div class="seg" style="margin-bottom:12px" role="tablist">
        <button type="button" data-sa="tab" data-tab="my" id="tab-tpl-my" aria-pressed="${activeTab === 'my'}">Buổi tập của tôi (${state.templates.length})</button>
        <button type="button" data-sa="tab" data-tab="hub" id="tab-tpl-hub" aria-pressed="${activeTab === 'hub'}">Kho Giáo án (${WORKOUT_PROGRAM_COUNT})</button>
      </div>

      <div id="tpl-my-panel" ${activeTab !== 'my' ? 'hidden' : ''}>
        ${renderMyTabHtml()}
      </div>

      <div id="tpl-hub-panel" ${activeTab !== 'hub' ? 'hidden' : ''}>
        <div class="cat-pills no-scrollbar" id="hub-goal-bar" style="margin-bottom:8px">
          ${TEMPLATE_GOAL_FILTERS.map((g) => `<button type="button" class="chip ${curGoal === g.id ? 'active' : ''}" data-sa="goal" data-v="${g.id}">${esc(g.label)}</button>`).join('')}
        </div>
        <div class="cat-pills no-scrollbar" id="hub-freq-bar" style="margin-bottom:10px">
          ${TEMPLATE_FREQ_FILTERS.map((f) => `<button type="button" class="chip ${curFreq === f.id ? 'active' : ''}" data-sa="freq" data-v="${f.id}">${esc(f.label)}</button>`).join('')}
        </div>
        <div id="hub-list-wrap">${renderHubListHtml()}</div>
      </div>`,
    onMount(body) {
      const myPanel = body.querySelector('#tpl-my-panel');
      const hubPanel = body.querySelector('#tpl-hub-panel');
      const goalBar = body.querySelector('#hub-goal-bar');
      const freqBar = body.querySelector('#hub-freq-bar');
      const listWrap = body.querySelector('#hub-list-wrap');

      if (goalBar && goalScroll) goalBar.scrollLeft = goalScroll;
      if (freqBar && freqScroll) freqBar.scrollLeft = freqScroll;

      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        const a = b.dataset.sa;
        if (a === 'tab') {
          activeTab = b.dataset.tab;
          body.querySelectorAll('[data-sa="tab"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          myPanel.hidden = activeTab !== 'my';
          hubPanel.hidden = activeTab !== 'hub';
        } else if (a === 'edit') {
          openTemplateEditor(clone(tplById(b.dataset.id)), false);
        } else if (a === 'new') {
          openTemplateEditor({ id: uid('tpl'), name: '', weekday: null, order: state.templates.length, exercises: [] }, true);
        } else if (a === 'library') {
          openExerciseLibrary();
        } else if (a === 'goal') {
          const prevScroll = goalBar?.scrollLeft || 0;
          curGoal = b.dataset.v;
          goalBar?.querySelectorAll('[data-sa="goal"]').forEach((x) => x.classList.toggle('active', x.dataset.v === curGoal));
          listWrap.innerHTML = renderHubListHtml();
          if (goalBar) {
            goalBar.scrollLeft = prevScroll;
            ensurePillVisible(goalBar, b);
          }
        } else if (a === 'freq') {
          const prevScroll = freqBar?.scrollLeft || 0;
          curFreq = b.dataset.v;
          freqBar?.querySelectorAll('[data-sa="freq"]').forEach((x) => x.classList.toggle('active', x.dataset.v === curFreq));
          listWrap.innerHTML = renderHubListHtml();
          if (freqBar) {
            freqBar.scrollLeft = prevScroll;
            ensurePillVisible(freqBar, b);
          }
        } else if (a === 'preview-prog') {
          const prog = WORKOUT_PROGRAMS.find((p) => p.id === b.dataset.pid);
          if (prog) {
            openProgramPreview(prog, {
              goalFilter: curGoal,
              freqFilter: curFreq,
              goalScroll: goalBar?.scrollLeft || 0,
              freqScroll: freqBar?.scrollLeft || 0,
            });
          }
        }
      });
    },
  });
}

function openTemplateEditor(draft, isNew) {
  const exRows = () => draft.exercises.length
    ? draft.exercises.map((te, i) => {
      const ex = exById(te.exerciseId);
      return `<div class="tpl-ex" data-i="${i}">
        <div class="tpl-ex-top"><strong>${i + 1}. ${esc(ex ? ex.name : '(bài tập đã xoá)')}</strong>
          <button type="button" class="icon-btn plain" data-sa="up" ${i === 0 ? 'disabled' : ''} aria-label="Lên">${icon('up', 'sm')}</button>
          <button type="button" class="icon-btn plain" data-sa="down" ${i === draft.exercises.length - 1 ? 'disabled' : ''} aria-label="Xuống">${icon('down', 'sm')}</button>
          <button type="button" class="icon-btn plain danger" data-sa="remove" aria-label="Xoá">${icon('trash', 'sm')}</button></div>
        <div class="form-grid four">
          <label class="field"><span>Sets</span><input data-k="sets" inputmode="numeric" value="${te.sets}"></label>
          <label class="field"><span>Reps</span><input data-k="reps" value="${esc(te.reps)}"></label>
          <label class="field"><span>Nghỉ (s)</span><input data-k="rest" inputmode="numeric" value="${te.rest || ''}"></label>
          <label class="field"><span>Tempo</span><input data-k="tempo" value="${esc(te.tempo || '')}" placeholder="2-0-1-0"></label>
        </div></div>`;
    }).join('')
    : '<div class="list-empty">Chưa có bài tập. Nhấn "Thêm bài tập".</div>';

  const show = () => sheet.open({
    title: isNew ? 'Buổi tập mới' : 'Sửa buổi tập',
    body: `<div class="stack">
        <label class="field"><span>Tên buổi tập</span><input id="tpl-name" value="${esc(draft.name)}" placeholder="vd: Upper A – Ngực / Lưng" autocomplete="off"></label>
        <label class="field"><span>Ngày trong tuần</span><select id="tpl-weekday">
          <option value="" ${!hasWeekday(draft) ? 'selected' : ''}>Không cố định</option>
          ${[1, 2, 3, 4, 5, 6, 0].map((d) => `<option value="${d}" ${hasWeekday(draft) && Number(draft.weekday) === d ? 'selected' : ''}>${L.WEEKDAY_LONG[d]}</option>`).join('')}
        </select></label></div>
      <h4 class="sub-title">Bài tập (${draft.exercises.length})</h4>
      <div id="tpl-ex">${exRows()}</div>
      <button type="button" class="btn ghost block" data-sa="add" style="margin-top:8px">${icon('plus')} Thêm bài tập</button>
      <div class="sheet-actions">
        ${isNew ? `<button type="button" class="btn" data-sa="cancel">Huỷ</button>` : `<button type="button" class="btn danger" data-sa="delete">${icon('trash')} Xoá</button>`}
        <button type="button" class="btn primary" data-sa="save" id="btn-save-template">Lưu</button>
      </div>`,
    onMount(body) {
      body.querySelector('#tpl-name').addEventListener('input', (e) => { draft.name = e.target.value; });
      body.querySelector('#tpl-weekday').addEventListener('change', (e) => {
        draft.weekday = e.target.value === '' ? null : Number(e.target.value);
      });
      body.addEventListener('input', (e) => {
        const inp = e.target.closest('[data-k]');
        if (!inp) return;
        const i = Number(inp.closest('.tpl-ex').dataset.i);
        const k = inp.dataset.k;
        draft.exercises[i][k] = k === 'sets' || k === 'rest' ? toInt(inp.value) : inp.value.trim();
      });
      body.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        const a = b.dataset.sa;
        const row = b.closest('.tpl-ex');
        const i = row ? Number(row.dataset.i) : -1;
        if (a === 'up' || a === 'down') {
          const j = a === 'up' ? i - 1 : i + 1;
          [draft.exercises[i], draft.exercises[j]] = [draft.exercises[j], draft.exercises[i]];
          body.querySelector('#tpl-ex').innerHTML = exRows();
        } else if (a === 'remove') {
          draft.exercises.splice(i, 1);
          body.querySelector('#tpl-ex').innerHTML = exRows();
        } else if (a === 'add') {
          openExercisePicker({
            title: 'Thêm vào buổi tập',
            onBack: show,
            onPick: (ex) => {
              draft.exercises.push({ exerciseId: ex.id, sets: 3, reps: '8-12', rest: ex.rest || 90, tempo: '' });
              show();
            },
          });
        } else if (a === 'cancel') {
          openTemplateManager();
        } else if (a === 'delete') {
          if (!confirm(`Xoá buổi tập mẫu "${draft.name}"? Lịch sử tập vẫn được giữ.`)) return;
          await db.delete('templates', draft.id);
          state.templates = state.templates.filter((t) => t.id !== draft.id);
          renderWorkout();
          openTemplateManager();
          toast('Đã xoá buổi tập mẫu');
        } else if (a === 'save') {
          draft.name = draft.name.trim();
          if (!draft.name) {
            toast('Nhập tên buổi tập', 'error');
            body.querySelector('#tpl-name').focus();
            return;
          }
          draft.exercises = draft.exercises
            .filter((x) => exById(x.exerciseId))
            .map((x) => ({ ...x, sets: L.clamp(x.sets || 3, 1, 20), reps: x.reps || '8-12' }));
          const conflict = hasWeekday(draft)
            ? state.templates.find((t) => t.id !== draft.id && hasWeekday(t) && Number(t.weekday) === Number(draft.weekday))
            : null;
          if (conflict) {
            if (!confirm(`${L.WEEKDAY_LONG[draft.weekday]} đang gán cho "${conflict.name}". Chuyển "${conflict.name}" sang "Không cố định"?`)) return;
            conflict.weekday = null;
            await db.put('templates', conflict);
          }
          await db.put('templates', draft);
          const idx = state.templates.findIndex((t) => t.id === draft.id);
          if (idx === -1) state.templates.push(draft);
          else state.templates[idx] = draft;
          sortCaches();
          renderWorkout();
          openTemplateManager();
          toast('Đã lưu buổi tập mẫu', 'success');
        }
      });
    },
  });
  show();
}

function openExerciseLibrary(initial = {}) {
  let muscle = initial.muscle || '';
  let movement = initial.movement || '';
  let query = initial.query || '';
  const muscles = [...new Set(state.exercises.map((e) => e.muscle).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
  sheet.open({
    title: `Thư viện bài tập (${state.exercises.length})`,
    tall: true,
    flexBody: true,
    body: `<div class="search">
        <button type="button" class="btn sm ghost" data-sa="back" style="margin-bottom:8px">${icon('chev-left', 'sm')} Quay lại</button>
        <div class="search-box">${icon('search')}<input class="input" type="search" id="lib-search" value="${esc(query)}" placeholder="Tìm bài tập hoặc chuyển động (vd: Abduction, Đẩy dốc)…" autocomplete="off" enterkeyhint="search"></div>
        <div class="cat-pills" id="lib-cat-pills">
          <button type="button" class="chip ${!muscle ? 'active' : ''}" data-sa="cat" data-cat="">Tất cả (${state.exercises.length})</button>
          ${muscles.map((m) => `<button type="button" class="chip ${muscle === m ? 'active' : ''}" data-sa="cat" data-cat="${esc(m)}">${esc(m)}</button>`).join('')}
        </div>
        <div id="lib-mv-wrap">${movementPillsHtml(muscle, movement)}</div>
      </div>
      <div class="list sheet-scroll-list" id="lib-list">${exerciseListHtml(query, { mode: 'library', muscleFilter: muscle, movementFilter: movement })}</div>
      <div class="sheet-flex-foot">
        <button type="button" class="btn primary block" data-sa="new" id="btn-new-exercise">${icon('plus')} Bài tập mới</button>
      </div>`,
    onMount(body) {
      const inp = body.querySelector('#lib-search');
      const listEl = body.querySelector('#lib-list');
      const catBar = body.querySelector('#lib-cat-pills');
      const mvWrap = body.querySelector('#lib-mv-wrap');

      if (catBar && initial.catScrollLeft > 0) catBar.scrollLeft = initial.catScrollLeft;
      const initMvBar = mvWrap.querySelector('#mv-pills');
      if (initMvBar && initial.mvScrollLeft > 0) initMvBar.scrollLeft = initial.mvScrollLeft;

      const refreshList = () => {
        query = inp.value;
        listEl.innerHTML = exerciseListHtml(query, { mode: 'library', muscleFilter: muscle, movementFilter: movement });
        listEl.scrollTop = 0;
      };
      inp.addEventListener('input', refreshList);
      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        if (b.dataset.sa === 'back') openTemplateManager();
        else if (b.dataset.sa === 'cat') {
          const prevCatScroll = catBar ? catBar.scrollLeft : 0;
          const nextMuscle = b.dataset.cat;
          const changedMuscle = nextMuscle !== muscle;
          muscle = nextMuscle;
          catBar?.querySelectorAll('[data-sa="cat"]').forEach((c) => c.classList.toggle('active', c === b));
          if (catBar) {
            catBar.scrollLeft = prevCatScroll;
            ensurePillVisible(catBar, b);
          }
          // Chỉ reset thanh Chuyển động về đầu khi đổi sang nhóm cơ khác
          if (changedMuscle) {
            movement = '';
            mvWrap.innerHTML = movementPillsHtml(muscle, movement);
          }
          refreshList();
        } else if (b.dataset.sa === 'mv') {
          const mvBar = mvWrap.querySelector('#mv-pills');
          const prevMvScroll = mvBar ? mvBar.scrollLeft : 0;
          movement = b.dataset.mv;
          // Chỉ cập nhật class active (không vẽ lại thanh pill) để giữ nguyên vị trí scrollLeft
          mvBar?.querySelectorAll('[data-sa="mv"]').forEach((c) => c.classList.toggle('active', c === b));
          if (mvBar) {
            mvBar.scrollLeft = prevMvScroll;
            ensurePillVisible(mvBar, b);
          }
          refreshList();
        } else if (b.dataset.sa === 'detail') {
          const ex = exById(b.dataset.id);
          const mvBar = mvWrap.querySelector('#mv-pills');
          const snap = {
            muscle,
            movement,
            query,
            catScrollLeft: catBar ? catBar.scrollLeft : 0,
            mvScrollLeft: mvBar ? mvBar.scrollLeft : 0,
          };
          if (ex) {
            openDetailForExercise(ex, {
              allowEdit: true,
              onBack: () => openExerciseLibrary(snap),
            });
          }
        } else if (b.dataset.sa === 'edit') openExerciseEditor(exById(b.dataset.id));
        else if (b.dataset.sa === 'new') openExerciseEditor(null);
      });
    },
  });
}

function openExerciseEditor(ex) {
  sheet.open({
    title: ex ? 'Sửa bài tập' : 'Bài tập mới',
    body: `${exerciseFormHtml(ex || {})}
      <div class="sheet-actions">
        ${ex ? `<button type="button" class="btn danger" data-sa="delete">${icon('trash')} Xoá</button>` : `<button type="button" class="btn" data-sa="back">Huỷ</button>`}
        <button type="button" class="btn primary" data-sa="save">Lưu</button></div>`,
    onMount(body) {
      body.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        if (b.dataset.sa === 'back') openExerciseLibrary();
        else if (b.dataset.sa === 'save') {
          const data = readExerciseForm(body);
          if (!data) return;
          const base = ex ? { ...ex, ...data } : { id: uid('ex'), ...data, custom: true };
          delete base.movements; // Tính lại chuyển động nếu đổi tên hoặc nhóm cơ
          const rec = enrichExercise(base);
          await db.put('exercises', rec);
          const i = state.exercises.findIndex((x) => x.id === rec.id);
          if (i === -1) state.exercises.push(rec);
          else state.exercises[i] = rec;
          sortCaches();
          toast('Đã lưu bài tập', 'success');
          openExerciseLibrary();
          if (state.tab === 'workout') renderWorkout();
        } else if (b.dataset.sa === 'delete') {
          const used = state.templates.filter((t) => t.exercises.some((x) => x.exerciseId === ex.id));
          const msg = used.length
            ? `"${ex.name}" đang có trong ${used.length} buổi mẫu và sẽ bị gỡ khỏi đó. Lịch sử tập vẫn giữ. Xoá?`
            : `Xoá "${ex.name}"? Lịch sử tập vẫn giữ.`;
          if (!confirm(msg)) return;
          for (const t of used) {
            t.exercises = t.exercises.filter((x) => x.exerciseId !== ex.id);
            await db.put('templates', t);
          }
          await db.delete('exercises', ex.id);
          state.exercises = state.exercises.filter((x) => x.id !== ex.id);
          toast('Đã xoá bài tập');
          openExerciseLibrary();
          if (state.tab === 'workout') renderWorkout();
        }
      });
    },
  });
}

/* ========================================================================
   TAB 2 — DINH DƯỠNG (Nhật ký · Tính HFI/Y PNT · Thực đơn quy đổi PNT)
   ======================================================================== */

function dateLabel(date) {
  if (date === state.today) return 'Hôm nay';
  if (date === L.addDays(state.today, -1)) return 'Hôm qua';
  return L.fmtDateLong(date);
}

function macroBar(label, val, target, unit, color) {
  const pct = target > 0 ? Math.min(100, (val / target) * 100) : 0;
  const over = target > 0 && val > target * 1.05 && unit !== 'g-fiber';
  const u = unit === 'g-fiber' ? 'g' : unit;
  return `<div class="bar-row">
    <div class="bar-top"><strong><i class="dot-c" style="--c:${color}"></i>${label}</strong><span><b>${fmt(val, 0)}</b> / ${fmt(target, 0)} ${u}</span></div>
    <div class="bar ${over ? 'over' : ''}" style="--c:${color}" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${Math.round(target)}" aria-valuenow="${Math.round(val)}"><i style="width:${pct.toFixed(1)}%"></i></div>
  </div>`;
}

function diversityAlertHtml(div) {
  if (!div || !div.hasWarning) return '';
  return `<section class="card diversity-card" id="diversity-alert-card" aria-label="Cảnh báo đa dạng thực đơn">
    <div class="div-head">
      <strong>Nhắc nhở đa dạng thực đơn (${div.daysTracked} ngày gần đây)</strong>
      <span class="ai-pill warn">Đổi gió nhẹ</span>
    </div>
    <div class="stack" style="gap:8px;margin-top:8px">
      ${div.alerts
        .slice(0, 2)
        .map(
          (al) => `<div class="div-item sev-${al.severity}">
            <strong>${esc(al.title)}</strong>
            <p class="muted small" style="margin:3px 0 6px">${esc(al.detail)}</p>
            <div class="div-swaps">${al.swaps.map((s) => `<span>• ${esc(s)}</span>`).join('')}</div>
          </div>`,
        )
        .join('')}
    </div>
  </section>`;
}

function micronutrientsCardHtml(micros, suppTicks) {
  if (!micros) return '';
  return `<section class="card" id="micronutrients-card" aria-labelledby="h-micros">
    <div class="micro-head">
      <div>
        <h3 class="card-title" id="h-micros" style="margin:0">Vi chất cốt lõi hôm nay</h3>
        <span class="muted small">${micros.coveredCount} / ${MICRONUTRIENTS.length} đạt chuẩn · Chạm thanh để bù khớp Macro</span>
      </div>
      <button type="button" class="btn sm" data-action="open-micro-suggest" id="btn-micro-suggest">Gợi ý bù vi chất</button>
    </div>

    <div class="supp-tick-row" aria-label="Tick nhanh viên uống bổ sung">
      <span class="muted small">Viên uống:</span>
      ${SUPPLEMENT_TICKS.map(
        (sp) => `<button type="button" class="chip ${suppTicks?.[sp.id] ? 'active supp-on' : ''}" data-action="toggle-supp" data-supp="${sp.id}" aria-pressed="${Boolean(suppTicks?.[sp.id])}">${suppTicks?.[sp.id] ? '✓ ' : '+ '}${esc(sp.label)}</button>`,
      ).join('')}
    </div>

    <div class="micro-grid">
      ${micros.items
        .map(
          (m) => `<button type="button" class="micro-item ${m.pct >= 100 ? 'done' : m.pct < 45 ? 'low' : ''}" data-action="open-micro-suggest" data-micro="${m.key}">
            <div class="micro-top">
              <strong>${esc(m.label)}</strong>
              <span>${m.pct}%</span>
            </div>
            <div class="micro-bar"><i style="width:${Math.min(100, m.pct)}%"></i></div>
            <small class="muted">${fmt(m.amount, m.unit === 'mcg' ? 1 : 0)} / ${m.rda} ${m.unit}</small>
          </button>`,
        )
        .join('')}
    </div>
  </section>`;
}

async function renderNutrition() {
  const sub = state.n.subtab || 'log';
  if (!state.calc) state.calc = { ...state.settings.profile };
  const date = state.n.date;
  let body = '';

  if (sub === 'log') {
    const cutoff7 = L.addDays(date, -6);
    const [logsRaw, dayPhotosRaw, allLogsRaw] = await Promise.all([
      db.getAllByIndex('foodLogs', 'date', date),
      db.getAllByIndex('mealPhotos', 'date', date),
      db.getAll('foodLogs'),
    ]);
    if (date !== state.n.date || state.n.subtab !== 'log') return;
    const logs = logsRaw.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    const dayPhotos = dayPhotosRaw.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    const recentLogs = allLogsRaw.filter((l) => l.date && l.date >= cutoff7 && l.date <= date);
    state.n.logs = logs;
    state.n.photos = dayPhotos;

    const tot = L.sumMacros(logs);
    const t = state.settings.targets;
    const remain = Math.round(t.kcal - tot.kcal);
    const fiberTarget = t.fiber || 28;
    const suppTicks = state.settings.dailySupps?.[date] || {};
    const micros = calculateDailyMicronutrients(logs, state.foods, suppTicks);
    const diversity = analyzeDietaryDiversity(recentLogs, t);
    state.n.micros = micros;

    const orderedMeals = [
      { id: 'breakfast', label: 'Bữa sáng' },
      { id: 'lunch', label: 'Bữa trưa' },
      { id: 'snack', label: 'Bữa phụ' },
      { id: 'dinner', label: 'Bữa tối' },
    ];

    body = `
      <div class="date-nav">
        <button type="button" class="icon-btn plain" data-action="n-day" data-delta="-1" id="btn-n-prev" aria-label="Ngày trước">${icon('chev-left')}</button>
        <span class="label" style="flex:1">${esc(dateLabel(date))}</span>
        ${date !== state.today ? `<button type="button" class="chip today-btn" data-action="n-today" id="btn-n-today">Hôm nay</button>` : ''}
        <button type="button" class="icon-btn plain" data-action="n-day" data-delta="1" id="btn-n-next" aria-label="Ngày sau" ${date >= state.today ? 'disabled style="opacity:.35"' : ''}>${icon('chev-right')}</button>
      </div>
      <section class="card" aria-label="Tổng quan dinh dưỡng trong ngày">
        <div class="kcal-ring-wrap">
          <div class="kcal-ring-box">
            ${ringChart(tot.kcal, t.kcal)}
            <div class="kcal-ring-center">
              <span class="big" id="kcal-eaten">${fmt(tot.kcal, 0)}</span>
              <span class="sub">/ ${fmt(t.kcal, 0)} kcal</span>
              <span class="rem ${remain < 0 ? 'over' : ''}">${remain >= 0 ? `Còn ${fmt(remain, 0)}` : `Vượt ${fmt(-remain, 0)}`}</span>
            </div>
          </div>
          <div class="bars">
            ${macroBar('Protein', tot.p, t.protein, 'g', 'var(--protein)')}
            ${macroBar('Carb', tot.c, t.carb, 'g', 'var(--carb)')}
            ${macroBar('Fat', tot.f, t.fat, 'g', 'var(--fat)')}
            ${macroBar('Chất xơ', tot.fiber, fiberTarget, 'g-fiber', 'var(--fiber)')}
          </div>
        </div>
        <div class="photo-cta-bar">
          <div class="photo-cal-pair">
            <button type="button" class="btn primary block" data-action="open-photo-macro" id="btn-photo-macro">${icon('camera', 'sm')} Chụp / Chọn ảnh</button>
            <button type="button" class="btn block" data-action="open-meal-calendar" id="btn-meal-calendar">${icon('calendar', 'sm')} Lịch bữa ăn</button>
          </div>
          <div class="nut-quick-grid">
            <button type="button" class="btn sm ghost" data-action="open-meal-presets" id="btn-meal-presets">${icon('list', 'sm')} Bữa ăn ruột</button>
            <button type="button" class="btn sm ghost" data-action="open-raw-cooked" id="btn-raw-cooked">${icon('swap', 'sm')} Đổi Sống–Chín</button>
            <button type="button" class="btn sm ghost" data-action="open-macro-filler" id="btn-macro-filler">${icon('target', 'sm')} Bù Macro thiếu</button>
            <button type="button" class="btn sm ghost" data-action="copy-yesterday" id="btn-copy-yesterday">${icon('copy', 'sm')} Chép hôm qua</button>
          </div>
        </div>
      </section>
      ${diversityAlertHtml(diversity)}
      ${orderedMeals.map((m) => mealCardHtml(m, logs.filter((l) => l.meal === m.id), dayPhotos.filter((p) => p.meal === m.id))).join('')}
      ${micronutrientsCardHtml(micros, suppTicks)}`;
  } else if (sub === 'calc') {
    body = renderCalculatorSubtab(state);
  } else {
    body = renderExchangeSubtab(state);
  }

  const nHeadBtns = `<button type="button" class="ai-btn-pill" data-action="open-ai-coach" id="btn-ai-coach-n" aria-label="Mở Phân tích và Lời khuyên">${icon('sparkle', 'sm')}<span>Phân tích</span></button>`;
  $('#nutrition-view').innerHTML = `
    ${pageHead(sub === 'log' ? esc(`${dateLabel(date)} · ${L.fmtDateShort(date)}`) : sub === 'calc' ? 'Công thức HFI &amp; ĐH Y khoa PNT' : '13 bước · 258 thực phẩm PNT', 'Dinh dưỡng', nHeadBtns)}
    ${underlineTabsHtml('n-subtab', [['log', 'Nhật ký'], ['calc', 'Bảng tính HFI'], ['exchange', 'Quy đổi PNT']], sub)}
    ${body}`;
}

function mealCardHtml(meal, items, photos = []) {
  const tot = L.sumMacros(items);
  const photoRow = photos.length
    ? `<div class="photo-thumb-strip">
        ${photos
          .map(
            (ph) => `<button type="button" class="photo-thumb-mini" data-action="view-meal-photo" data-pid="${esc(ph.id)}" aria-label="Xem ảnh ${esc(ph.note || meal.label)}">
              <img src="${getPhotoUrl(ph)}" alt="${esc(ph.note || meal.label)}" loading="lazy">
              ${ph.note ? `<span>${esc(ph.note)}</span>` : ''}
            </button>`,
          )
          .join('')}
      </div>`
    : '';
  return `<section class="card" aria-label="${meal.label}">
    <div class="meal-head"><h3>${meal.label}</h3><span class="kc">${fmt(tot.kcal, 0)} kcal${photos.length ? ` · ${photos.length} ảnh` : ''}</span></div>
    ${photoRow}
    ${items.length
      ? `<ul class="meal-list">${items.map((it) => `<li><button type="button" class="meal-item" data-action="edit-log" data-id="${it.id}">
          <div class="nm"><strong>${esc(it.name)}</strong><small>${fmt(it.grams, it.unit === 'serving' ? 1 : 0)} ${it.unit === 'serving' ? 'phần' : 'g'} · P ${fmt(it.p)} · C ${fmt(it.c)} · F ${fmt(it.f)}${it.fiber ? ` · Xơ ${fmt(it.fiber)}` : ''}</small></div>
          <span class="kc">${fmt(it.kcal, 0)}<small> kcal</small></span></button></li>`).join('')}</ul>`
      : photos.length
        ? ''
        : `<div class="meal-empty">Chưa có món nào.</div>`}
    <div class="meal-foot-row">
      <button type="button" class="btn ghost block meal-add" data-action="add-food" data-meal="${meal.id}" id="add-food-${meal.id}">${icon('plus', 'sm')} Thêm món</button>
      ${items.length ? `<button type="button" class="btn ghost sm meal-save-preset" data-action="save-meal-preset" data-meal="${meal.id}" aria-label="Lưu ${meal.label} thành bữa ăn ruột">Lưu bữa ruột</button>` : ''}
    </div>
  </section>`;
}

function onCalcChange(e) {
  const inp = e.target.closest('[data-calc]');
  if (inp) {
    const k = inp.dataset.calc;
    state.calc[k] = k === 'tdeeMethod' || k === 'activity' ? inp.value : L.parseNum(inp.value) ?? 0;
    if (e.type === 'change' || inp.tagName === 'SELECT') renderNutrition();
    return;
  }
  const cl = e.target.closest('[data-clin]');
  if (cl) {
    const [grp, key] = cl.dataset.clin.split('.');
    if (cl.type === 'checkbox') state.clinical[grp][key] = cl.checked;
    else if (key === 'ageGroup') state.clinical[grp][key] = cl.value;
    else state.clinical[grp][key] = L.parseNum(cl.value) ?? 0;
    if (e.type === 'change' || cl.tagName === 'SELECT' || cl.type === 'checkbox') renderNutrition();
    return;
  }
  const ex = e.target.closest('[data-exch]');
  if (ex) {
    state.settings.exchange[ex.dataset.exch] = L.parseNum(ex.value) ?? 0;
    persistSettings();
    if (e.type === 'change') renderNutrition();
    return;
  }
  const ep = e.target.closest('[data-exch-pick]');
  if (ep) {
    state.n.exchPick[ep.dataset.exchPick] = ep.value;
    renderNutrition();
  }
}

function applyCalculator() {
  const p = state.calc;
  if (!(p.age >= 10 && p.age <= 100) || !(p.height >= 100 && p.height <= 250) || !(p.weight >= 30 && p.weight <= 300)) {
    toast('Kiểm tra lại tuổi (10–100), chiều cao (100–250), cân nặng (30–300)', 'error');
    return;
  }
  const r = L.calcHFIPlan(p);
  state.settings.profile = { ...state.settings.profile, ...p };
  state.settings.targets = { kcal: r.kcal, protein: r.protein, carb: r.carb, fat: r.fat, fiber: r.fiber, auto: true };
  persistSettings();
  state.n.subtab = 'log';
  renderNutrition();
  toast(`Đã áp dụng HFI: ${fmt(r.kcal, 0)} kcal · P${r.protein} C${r.carb} F${r.fat}`, 'success');
}

function applyClinical(el) {
  const kcal = Number(el.dataset.kcal);
  const protein = Number(el.dataset.p);
  const carb = Number(el.dataset.c);
  const fat = Number(el.dataset.f);
  const fiber = Math.max(25, Math.round((kcal / 1000) * 14));
  state.settings.targets = { kcal, protein, carb, fat, fiber, auto: false };
  persistSettings();
  state.n.subtab = 'log';
  renderNutrition();
  toast(`Đã áp dụng mục tiêu PNT: ${fmt(kcal, 0)} kcal`, 'success');
}

function foodListHtml(q, cat) {
  const inCat = state.foods.filter((f) => {
    if (cat === '__mine') return !!f.custom;
    if (cat && f.cat !== cat) return false;
    return true;
  });
  const list = String(q || '').trim() ? L.searchVietnameseFoods(inCat, q) : inCat;
  if (!list.length) {
    return `<div class="list-empty">${q ? `Không có "${esc(q)}".` : 'Chưa có thực phẩm trong nhóm này.'} Hãy tạo thực phẩm mới bên dưới.</div>`;
  }
  return list
    .map((f) => `<button type="button" class="list-item" data-sa="pick" data-id="${f.id}">
      <div class="nm"><strong>${esc(f.name)}${f.custom ? '<span class="tag">Của tôi</span>' : ''}</strong><small>${f.unit === 'serving' ? '1 phần/bát' : '100 g'} · P ${fmt(f.p)} · C ${fmt(f.c)} · F ${fmt(f.f)}${f.fiber ? ` · Xơ ${fmt(f.fiber)}` : ''}</small></div>
      <span class="kc">${fmt(f.kcal, 0)} kcal</span></button>`)
    .join('');
}

function openFoodPicker(mealId = defaultMeal(), initial = {}) {
  let cat = initial.cat || '';
  let query = initial.query || '';
  const cats = ['Tinh bột', 'Giàu đạm', 'Chất béo tốt', 'Rau củ', 'Trái cây', 'Bổ sung (Supp)', 'Món ăn ngoài / Vặt'];
  sheet.open({
    title: `Thêm vào ${mealLabel(mealId).toLowerCase()}`,
    tall: true,
    flexBody: true,
    body: `<div class="search">
        <div class="search-box">${icon('search')}<input class="input" type="search" id="food-search" value="${esc(query)}" placeholder="Tìm trong ${state.foods.length} món HFI: ức gà, cơm, phở…" autocomplete="off" enterkeyhint="search"></div>
        <div class="cat-pills" id="food-cat-pills">
          <button type="button" class="chip ${!cat ? 'active' : ''}" data-sa="cat" data-cat="">Tất cả (${state.foods.length})</button>
          ${cats.map((c) => `<button type="button" class="chip ${cat === c ? 'active' : ''}" data-sa="cat" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
          <button type="button" class="chip ${cat === '__mine' ? 'active' : ''}" data-sa="cat" data-cat="__mine">Của tôi</button>
        </div>
      </div>
      <div class="list sheet-scroll-list" id="food-list">${foodListHtml(query, cat)}</div>
      <div class="sheet-flex-foot">
        <button type="button" class="btn block" data-sa="new" id="btn-new-food">${icon('plus')} Tạo thực phẩm mới</button>
      </div>`,
    onMount(body) {
      const search = body.querySelector('#food-search');
      const listEl = body.querySelector('#food-list');
      const catBar = body.querySelector('#food-cat-pills');
      if (catBar && initial.catScrollLeft > 0) catBar.scrollLeft = initial.catScrollLeft;

      const refresh = () => {
        query = search.value;
        listEl.innerHTML = foodListHtml(query, cat);
        listEl.scrollTop = 0;
      };
      search.addEventListener('input', refresh);
      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        const snap = () => ({ cat, query, catScrollLeft: catBar ? catBar.scrollLeft : 0 });
        if (b.dataset.sa === 'pick') {
          const food = state.foods.find((f) => f.id === b.dataset.id);
          if (food) openFoodAmount({ food, mealId, onBack: () => openFoodPicker(mealId, snap()) });
        } else if (b.dataset.sa === 'cat') {
          const prevScroll = catBar ? catBar.scrollLeft : 0;
          cat = b.dataset.cat;
          catBar?.querySelectorAll('[data-sa="cat"]').forEach((x) => x.classList.toggle('active', x === b));
          if (catBar) {
            catBar.scrollLeft = prevScroll;
            ensurePillVisible(catBar, b);
          }
          refresh();
        } else if (b.dataset.sa === 'new') {
          openFoodForm(null, {
            onBack: () => openFoodPicker(mealId, snap()),
            onSaved: (food) => openFoodAmount({ food, mealId, onBack: () => openFoodPicker(mealId, snap()) }),
          });
        }
      });
    },
  });
}

function openFoodAmount({ food, mealId, log = null, onBack }) {
  const isServ = food.unit === 'serving';
  const rcMeta = !log && !isServ ? getRawCookedMeta(food) : { convertible: false, baseState: 'raw', yield: 1 };
  let cookState = rcMeta.baseState || 'raw';
  let amount = log ? log.grams : food.serving?.g || (isServ ? 1 : 100);
  let meal = log ? log.meal : mealId;
  const chips = isServ
    ? [[0.5, '½ phần'], [1, '1 phần/bát'], [1.5, '1,5 phần'], [2, '2 phần']]
    : [
        ...(food.serving ? [[food.serving.g, `${food.serving.label} (${food.serving.g}g)`]] : []),
        ...[50, 100, 150, 200].filter((g) => g !== food.serving?.g).map((g) => [g, `${g}g`]),
      ];

  const calcCurrent = () => (rcMeta.convertible ? L.calcRawCookedMacros(food, amount, cookState, rcMeta) : L.calcFoodMacros(food, amount));

  const preview = () => {
    const m = calcCurrent();
    const eqNote = rcMeta.convertible
      ? `<p class="hint" style="grid-column:1/-1;text-align:center;margin:2px 0 0">${cookState === 'raw' ? `≈ ${fmt(m.cookedGrams, 0)}g khi nấu chín` : `≈ ${fmt(m.rawGrams, 0)}g trọng lượng sống`} (×${rcMeta.yield})</p>`
      : '';
    return `<div class="stat"><span class="v">${fmt(m.kcal, 0)}</span><span class="k">kcal</span></div>
      <div class="stat"><span class="v" style="color:var(--protein)">${fmt(m.p)}</span><span class="k">Đạm</span></div>
      <div class="stat"><span class="v" style="color:var(--carb)">${fmt(m.c)}</span><span class="k">Carb</span></div>
      <div class="stat"><span class="v" style="color:var(--fat)">${fmt(m.f)}</span><span class="k">Fat${m.fiber ? ` · Xơ ${fmt(m.fiber)}` : ''}</span></div>
      ${eqNote}`;
  };
  sheet.open({
    title: log ? 'Sửa món ăn' : 'Chọn khẩu phần',
    body: `<div class="amount-hero"><h3>${esc(food.name)}</h3><p class="muted small" style="margin:0">${isServ ? '1 phần/bát' : `100 g${rcMeta.convertible ? (rcMeta.baseState === 'cooked' ? ' chín' : ' sống') : ''}`}: ${fmt(food.kcal, 0)} kcal · P ${fmt(food.p)} · C ${fmt(food.c)} · F ${fmt(food.f)}${food.fiber ? ` · Xơ ${fmt(food.fiber)}` : ''}</p></div>
      ${rcMeta.convertible ? `<div class="field" style="margin-bottom:10px"><span>Trạng thái cân thực tế</span><div class="seg"><button type="button" data-sa="cook-state" data-v="raw" aria-pressed="${cookState === 'raw'}">Cân sống (Raw)</button><button type="button" data-sa="cook-state" data-v="cooked" aria-pressed="${cookState === 'cooked'}">Cân chín (Cooked)</button></div></div>` : ''}
      <div class="amount-input">
        <button type="button" class="icon-btn" data-sa="dec" aria-label="Giảm">${icon('minus')}</button>
        <input id="food-grams" inputmode="decimal" value="${inVal(amount)}" aria-label="${isServ ? 'Số phần' : 'Số gram'}" autocomplete="off"><span class="unit">${isServ ? 'phần' : 'g'}</span>
        <button type="button" class="icon-btn" data-sa="inc" aria-label="Tăng">${icon('plus')}</button>
      </div>
      <div class="chip-row" style="justify-content:center">${chips.map(([g, l]) => `<button type="button" class="chip" data-sa="g" data-g="${g}">${esc(l)}</button>`).join('')}</div>
      <div class="macro-preview" id="food-preview">${preview()}</div>
      <div class="field"><span>Bữa ăn</span><div class="seg">${MEALS.map((m) => `<button type="button" data-sa="meal" data-v="${m.id}" aria-pressed="${m.id === meal}">${m.label.replace('Bữa ', '')}</button>`).join('')}</div></div>
      <div class="sheet-actions">
        ${log ? `<button type="button" class="btn danger" data-sa="delete">${icon('trash')} Xoá</button>` : `<button type="button" class="btn" data-sa="back">Quay lại</button>`}
        <button type="button" class="btn primary" data-sa="save" id="btn-save-food-log">${log ? 'Lưu' : 'Thêm món'}</button>
      </div>
      ${!log && food.custom ? `<button type="button" class="btn ghost block sm" style="margin-top:10px" data-sa="edit-food">${icon('edit', 'sm')} Sửa thực phẩm này</button>` : ''}`,
    onMount(body) {
      const inp = body.querySelector('#food-grams');
      const upd = () => { body.querySelector('#food-preview').innerHTML = preview(); };
      inp.addEventListener('input', () => { amount = L.parseNum(inp.value) ?? 0; upd(); });
      inp.addEventListener('focus', () => setTimeout(() => inp.select(), 0));
      body.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        const a = b.dataset.sa;
        if (a === 'cook-state') {
          cookState = b.dataset.v;
          body.querySelectorAll('[data-sa="cook-state"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          upd();
        } else if (a === 'inc' || a === 'dec') {
          const step = isServ ? 0.5 : 10;
          amount = Math.max(0, L.round(amount + (a === 'inc' ? step : -step), 1));
          inp.value = inVal(amount);
          upd();
        } else if (a === 'g') {
          amount = Number(b.dataset.g);
          inp.value = inVal(amount);
          upd();
        } else if (a === 'meal') {
          meal = b.dataset.v;
          body.querySelectorAll('[data-sa="meal"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        } else if (a === 'back') {
          onBack?.();
        } else if (a === 'edit-food') {
          openFoodForm(food, { onBack: () => openFoodAmount({ food, mealId, onBack }), onSaved: (f) => openFoodAmount({ food: f, mealId, onBack }) });
        } else if (a === 'delete') {
          await db.delete('foodLogs', log.id);
          sheet.close();
          renderNutrition();
          toast('Đã xoá món ăn');
        } else if (a === 'save') {
          const maxA = isServ ? 50 : 5000;
          if (!(amount > 0 && amount <= maxA)) {
            toast(`Nhập số lượng hợp lệ (>0 và ≤ ${maxA})`, 'error');
            inp.focus();
            return;
          }
          const m = calcCurrent();
          const stateTag = rcMeta.convertible && cookState !== rcMeta.baseState
            ? ` (${cookState === 'cooked' ? 'chín' : 'sống'})`
            : '';
          const rec = {
            id: log ? log.id : uid('log'),
            date: log ? log.date : state.n.date,
            meal,
            foodId: food.id || null,
            name: `${food.name}${stateTag}`,
            unit: food.unit || '100g',
            grams: L.round(amount, 1),
            kcal: m.kcal,
            p: m.p,
            c: m.c,
            f: m.f,
            fiber: m.fiber,
            createdAt: log ? log.createdAt : Date.now(),
          };
          await db.put('foodLogs', rec);
          sheet.close();
          renderNutrition();
          toast(log ? 'Đã cập nhật' : `Đã thêm ${rec.name} (${fmt(amount, isServ ? 1 : 0)} ${isServ ? 'phần' : 'g'})`, 'success');
        }
      });
    },
  });
}

function openLogEditor(id) {
  const log = (state.n.logs || []).find((l) => l.id === id);
  if (!log) return;
  const isServ = log.unit === 'serving';
  const k = log.grams > 0 ? (isServ ? 1 / log.grams : 100 / log.grams) : 0;
  const food = {
    id: log.foodId,
    name: log.name,
    unit: log.unit || '100g',
    kcal: L.round(log.kcal * k, 1),
    p: L.round(log.p * k, 2),
    c: L.round(log.c * k, 2),
    f: L.round(log.f * k, 2),
    fiber: L.round((log.fiber || 0) * k, 2),
  };
  openFoodAmount({ food, log });
}

function openFoodForm(food, { onBack, onSaved } = {}) {
  const f = food || { name: '', cat: 'Giàu đạm', unit: '100g', kcal: '', p: '', c: '', f: '', fiber: '', serving: null };
  sheet.open({
    title: food ? 'Sửa thực phẩm' : 'Thực phẩm mới',
    body: `<div class="stack">
        <label class="field"><span>Tên thực phẩm</span><input id="ff-name" value="${esc(f.name)}" placeholder="vd: Bún bò Huế" autocomplete="off"></label>
        <div class="form-grid">
          <label class="field"><span>Nhóm</span><select id="ff-cat">${['Tinh bột', 'Giàu đạm', 'Chất béo tốt', 'Rau củ', 'Trái cây', 'Bổ sung (Supp)', 'Món ăn ngoài / Vặt'].map((c) => `<option value="${c}" ${f.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
          <label class="field"><span>Đơn vị gốc</span><select id="ff-unit"><option value="100g" ${f.unit !== 'serving' ? 'selected' : ''}>Trên 100 g</option><option value="serving" ${f.unit === 'serving' ? 'selected' : ''}>Trên 1 phần/bát</option></select></label>
        </div>
        <div class="form-grid four">
          <label class="field"><span>Kcal</span><input id="ff-kcal" inputmode="decimal" value="${inVal(f.kcal)}" placeholder="tự tính"></label>
          <label class="field"><span>Đạm</span><input id="ff-p" inputmode="decimal" value="${inVal(f.p)}" placeholder="g"></label>
          <label class="field"><span>Carb</span><input id="ff-c" inputmode="decimal" value="${inVal(f.c)}" placeholder="g"></label>
          <label class="field"><span>Fat</span><input id="ff-f" inputmode="decimal" value="${inVal(f.f)}" placeholder="g"></label>
        </div>
        <div class="form-grid three">
          <label class="field"><span>Chất xơ (g)</span><input id="ff-fiber" inputmode="decimal" value="${inVal(f.fiber)}" placeholder="0"></label>
          <label class="field"><span>Khẩu phần (g)</span><input id="ff-sg" inputmode="decimal" value="${inVal(f.serving?.g)}" placeholder="vd: 50"></label>
          <label class="field"><span>Tên khẩu phần</span><input id="ff-sl" value="${esc(f.serving?.label || '')}" placeholder="1 quả"></label>
        </div>
        <p class="hint" id="ff-hint"></p>
      </div>
      <div class="sheet-actions">
        ${food ? `<button type="button" class="btn danger" data-sa="delete">${icon('trash')} Xoá</button>` : `<button type="button" class="btn" data-sa="back">Quay lại</button>`}
        <button type="button" class="btn primary" data-sa="save" id="btn-save-food">Lưu</button>
      </div>`,
    onMount(body) {
      const v = (id) => L.parseNum(body.querySelector(id).value);
      const hint = () => {
        body.querySelector('#ff-hint').textContent = `Calo tính từ macro (4/4/9): ${fmt(L.kcalFromMacros(v('#ff-p'), v('#ff-c'), v('#ff-f')), 0)} kcal`;
      };
      hint();
      body.addEventListener('input', hint);
      body.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        if (b.dataset.sa === 'back') onBack?.();
        else if (b.dataset.sa === 'delete') {
          if (!confirm(`Xoá "${food.name}" khỏi danh sách? Nhật ký đã ghi vẫn giữ.`)) return;
          await db.delete('foods', food.id);
          state.foods = state.foods.filter((x) => x.id !== food.id);
          toast('Đã xoá thực phẩm');
          openFoodPicker();
        } else if (b.dataset.sa === 'save') {
          const name = body.querySelector('#ff-name').value.trim();
          const unit = body.querySelector('#ff-unit').value;
          const p = v('#ff-p') ?? 0;
          const c = v('#ff-c') ?? 0;
          const fat = v('#ff-f') ?? 0;
          const fiber = v('#ff-fiber') ?? 0;
          let kcal = v('#ff-kcal');
          if (!name) { toast('Nhập tên thực phẩm', 'error'); return; }
          if (unit === '100g' && [p, c, fat].some((x) => x < 0 || x > 100)) { toast('Macro trên 100 g phải trong khoảng 0–100', 'error'); return; }
          if (kcal === null) kcal = L.kcalFromMacros(p, c, fat);
          if (kcal < 0 || kcal > 3000) { toast('Kcal không hợp lệ', 'error'); return; }
          const sg = v('#ff-sg');
          const rec = {
            id: food ? food.id : uid('food'),
            name,
            cat: body.querySelector('#ff-cat').value,
            unit,
            kcal: L.round(kcal, 1),
            p: L.round(p, 1),
            c: L.round(c, 1),
            f: L.round(fat, 1),
            fiber: L.round(fiber, 1),
            serving: sg ? { g: sg, label: body.querySelector('#ff-sl').value.trim() || '1 phần' } : null,
            custom: food ? food.custom !== false : true,
          };
          await db.put('foods', rec);
          const i = state.foods.findIndex((x) => x.id === rec.id);
          if (i === -1) state.foods.push(rec);
          else state.foods[i] = rec;
          sortCaches();
          toast('Đã lưu thực phẩm', 'success');
          onSaved ? onSaved(rec) : openFoodPicker();
        }
      });
    },
  });
}

/* ========================================================================
   TAB 3 — TIẾN BỘ & NHẬT KÝ CLIENT (Sheets 12 & 13)
   ======================================================================== */

function renderProgress() {
  const today = state.today;
  const wk = L.weeklyVolume(state.sessions, 8, today);
  const cur = wk[wk.length - 1];
  const prev = wk[wk.length - 2];
  const w30 = L.weightTrend(state.weights, 30, today);
  const wr = L.weightTrend(state.weights, state.p.range, today);
  const prs = L.personalRecords(state.sessions).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  const recent = state.sessions.filter((s) => L.sessionStats(s).setsDone > 0).slice(-6).reverse();
  const wkSum = L.weeklyClientSummary(state.weights, state.sessions, 6, today).reverse();
  const existingToday = state.weights.find((w) => w.date === today) || {};

  if (!state.p.ex || !prs.some((p) => p.exerciseId === state.p.ex)) {
    state.p.ex = (prs.find((p) => p.name === 'Back Squat') || prs.find((p) => p.name === 'Barbell Bench Press') || prs[0])?.exerciseId || null;
  }
  const hist = state.p.ex ? L.exerciseHistory(state.sessions, state.p.ex) : [];
  const metric = state.p.metric;
  const bm = state.p.bodyMetric || 'kg';

  const bodyPts = wr.list
    .map((w) => {
      let y = null;
      if (bm === 'kg') y = w.kg;
      else if (bm === 'bf') y = w.bf;
      else if (bm === 'lbm') y = w.kg && w.bf ? L.round(w.kg * ((100 - w.bf) / 100), 1) : null;
      else if (bm === 'waist') y = w.waist;
      return y !== null && y !== undefined ? { x: L.parseISODate(w.date).getTime(), y, label: L.fmtDateShort(w.date) } : null;
    })
    .filter(Boolean);
  const bmUnit = bm === 'bf' ? '%' : bm === 'waist' ? 'cm' : 'kg';
  const bmColor = bm === 'lbm' ? 'var(--ok)' : bm === 'bf' ? 'var(--protein)' : bm === 'waist' ? 'var(--carb)' : 'var(--accent-bright)';

  const ma7 = L.movingAveragePoints(bodyPts, 7);
  const muscleVol = L.weeklyMuscleVolume(state.sessions, state.exercises, { mode: state.p.volMode || 'week', today });

  const volDelta = prev.volume > 0 ? Math.round(((cur.volume - prev.volume) / prev.volume) * 100) : null;
  const goal = state.settings.profile.goal;
  const wChange = w30.change;
  const wGood = wChange === null || wChange === 0 ? '' : (goal === 'bulk' ? wChange > 0 : goal === 'cut' ? wChange < 0 : Math.abs(wChange) < 0.5) ? 'good' : 'bad';

  const pHeadBtns = `<button type="button" class="ai-btn-pill" data-action="open-ai-coach" id="btn-ai-coach-p" aria-label="Mở Phân tích và Lời khuyên">${icon('sparkle', 'sm')}<span>Phân tích</span></button>`;
  const cycleP = buildCycleReview(state, []);
  const cycleCardP =
    cycleP && cycleP.sessionsCount > 0
      ? `<button type="button" class="cycle-ready-banner" data-action="open-cycle-review" id="btn-progress-cycle">
          <div>
            <strong>Tổng kết chu kỳ 7 ngày (${cycleP.sessionsCount}/${cycleP.targetSessions} buổi · ${cycleP.adherencePct}%)</strong>
            <small>Volume ${fmt(cycleP.cycleVolume, 0)} kg${cycleP.avgRpe ? ` · RPE TB ${fmt(cycleP.avgRpe)}` : ''} · Bấm xem phân tích đầy đủ</small>
          </div>
          ${icon('chev-right', 'sm')}
        </button>`
      : '';
  $('#progress-view').innerHTML = `
    ${pageHead('Nhật ký cơ thể &amp; Kỷ lục', 'Tiến bộ', pHeadBtns)}
    <div class="kpi-strip">
      <div class="kpi-cell"><span class="k">Buổi tuần này</span><span class="v">${cur.sessions}</span><span class="d">Tuần trước ${prev.sessions}</span></div>
      <div class="kpi-cell"><span class="k">Volume tuần</span><span class="v">${fmt(cur.volume / 1000, 1)}<small>tấn</small></span><span class="d ${volDelta === null ? '' : volDelta >= 0 ? 'good' : 'bad'}">${volDelta === null ? '—' : `${volDelta >= 0 ? '+' : ''}${volDelta}%`}</span></div>
      <div class="kpi-cell"><span class="k">Cân nặng</span><span class="v">${w30.latest !== null ? fmt(w30.latest) : '—'}<small>kg</small></span><span class="d ${wGood}">${wChange === null ? 'Chưa có' : `${wChange > 0 ? '+' : ''}${fmt(wChange)} kg`}</span></div>
    </div>
    ${cycleCardP}

    <section class="card" aria-labelledby="h-weight">
      <h3 class="card-title" id="h-weight">Check-in cơ thể</h3>
      <div class="checkin-grid">
        <label class="field"><span>Cân nặng (kg)</span><input id="w-kg" inputmode="decimal" value="${inVal(existingToday.kg)}" placeholder="${w30.latest !== null ? inVal(w30.latest) : '74,0'}" autocomplete="off"></label>
        <label class="field"><span>Ngày</span><input id="w-date" type="date" value="${today}" max="${today}"></label>
        <label class="field"><span>% Mỡ (%BDF)</span><input id="w-bf" inputmode="decimal" value="${inVal(existingToday.bf)}" placeholder="${inVal(state.settings.profile.bodyFat)}" autocomplete="off"></label>
        <label class="field"><span>Bước chân</span><input id="w-steps" inputmode="numeric" value="${inVal(existingToday.steps)}" placeholder="6000" autocomplete="off"></label>
      </div>
      <details style="margin-bottom:10px"><summary class="muted small" style="min-height:38px;display:flex;align-items:center;cursor:pointer">7 số đo các vòng &amp; ghi chú thể trạng ▾</summary>
        <div class="measure-grid">
          <label class="field"><span>Eo (cm)</span><input id="w-waist" inputmode="decimal" value="${inVal(existingToday.waist)}" placeholder="cm"></label>
          <label class="field"><span>Bụng 1</span><input id="w-belly1" inputmode="decimal" value="${inVal(existingToday.belly1)}" placeholder="cm"></label>
          <label class="field"><span>Bụng 2</span><input id="w-belly2" inputmode="decimal" value="${inVal(existingToday.belly2)}" placeholder="cm"></label>
          <label class="field"><span>Mông</span><input id="w-hip" inputmode="decimal" value="${inVal(existingToday.hip)}" placeholder="cm"></label>
          <label class="field"><span>Đùi</span><input id="w-thigh" inputmode="decimal" value="${inVal(existingToday.thigh)}" placeholder="cm"></label>
          <label class="field"><span>Tay duỗi</span><input id="w-arm" inputmode="decimal" value="${inVal(existingToday.arm)}" placeholder="cm"></label>
          <label class="field"><span>Ngực</span><input id="w-chest" inputmode="decimal" value="${inVal(existingToday.chest)}" placeholder="cm"></label>
          <label class="field" style="grid-column:span 2"><span>Ghi chú (ngủ, tâm lý…)</span><input id="w-note" value="${esc(existingToday.note || '')}" placeholder="Ngủ 7h, tinh thần tốt"></label>
        </div>
      </details>
      <button type="button" class="btn primary block" style="margin-bottom:14px" data-action="save-weight" id="btn-save-weight">Lưu check-in</button>

      ${segHtml('body-metric', [['kg', 'Cân'], ['lbm', 'LBM'], ['bf', '% Mỡ'], ['waist', 'Vòng eo']], bm)}
      <div style="margin-top:6px">${segHtml('w-range', [[30, '30 ngày'], [90, '90 ngày'], [0, 'Tất cả']], state.p.range)}</div>
      ${ma7.latest !== null ? `<div class="ma-legend" id="ma7-legend">
        <span><i class="ma-dot" style="background:${bmColor}"></i>Từng ngày</span>
        <span><i class="ma-line"></i>TB 7 ngày: <b>${fmt(ma7.latest)} ${bmUnit}</b>${ma7.delta7 !== null ? ` (${ma7.delta7 > 0 ? '+' : ''}${fmt(ma7.delta7)} / 7ng)` : ''}</span>
      </div>` : ''}
      ${lineChart(bodyPts, { unit: bmUnit, color: bmColor, trendPoints: bodyPts.length >= 3 ? ma7.points : null, trendColor: '#f4f4f6', emptyText: 'Chưa có số liệu cho chỉ số này', ariaLabel: 'Biểu đồ chỉ số cơ thể kèm đường trung bình 7 ngày' })}
      <details style="margin-top:8px"><summary class="muted small" style="min-height:42px;display:flex;align-items:center;cursor:pointer">Lịch sử check-in (${state.weights.length} ngày) ▾</summary>
        <ul class="rows">${[...state.weights].reverse().slice(0, 30).map((w) => {
          const extras = [
            w.bf ? `Mỡ ${fmt(w.bf)}%` : null,
            w.steps ? `${fmt(w.steps, 0)} bước` : null,
            w.waist ? `Eo ${fmt(w.waist)}cm` : null,
          ].filter(Boolean).join(' · ');
          return `<li><div class="nm"><strong>${fmt(w.kg)} kg</strong><small>${esc(L.fmtDateLong(w.date))}${extras ? ` · ${extras}` : ''}</small></div><button type="button" class="icon-btn plain danger" data-action="delete-weight" data-date="${w.date}" aria-label="Xoá ngày ${L.fmtDateShort(w.date)}">${icon('trash', 'sm')}</button></li>`;
        }).join('')}</ul>
      </details>
    </section>

    <section class="card" aria-labelledby="h-muscle-vol" id="muscle-vol-card">
      <div class="ai-head-row" style="margin-bottom:8px">
        <div>
          <h3 class="card-title" id="h-muscle-vol" style="margin:0">Bản đồ Volume nhóm cơ</h3>
          <p class="muted small" style="margin:2px 0 0">Số set hoàn thành so với vùng tăng cơ tối ưu PT (10–20 set/tuần)</p>
        </div>
      </div>
      <div style="margin-bottom:12px">${segHtml('vol-mode', [['week', 'Tuần này'], ['7d', '7 ngày qua']], state.p.volMode || 'week')}</div>
      <div class="mv-list">
        ${muscleVol.map((m) => `<div class="mv-row">
          <div class="mv-top">
            <strong>${esc(m.muscle)}</strong>
            <span class="mv-meta"><b>${m.sets}</b> / ${m.min}–${m.max} set <em class="mv-badge st-${m.status}">${esc(m.statusLabel)}</em></span>
          </div>
          <div class="mv-bar"><i class="st-${m.status}" style="width:${m.pct}%"></i><span class="mv-opt-mark" style="left:${Math.round((m.min / m.max) * 100)}%" aria-hidden="true"></span></div>
        </div>`).join('')}
      </div>
    </section>

    <section class="card" aria-labelledby="h-weekly-ov">
      <h3 class="card-title" id="h-weekly-ov">Tổng quan theo tuần</h3>
      <div class="tbl-wrap">
        <table class="wk-table">
          <thead><tr><th>Tuần</th><th>Cân TB</th><th>% Mỡ</th><th>LBM</th><th>Bước/ng</th><th>Buổi</th><th>Vol</th></tr></thead>
          <tbody>
            ${wkSum.map((r) => `<tr>
              <td>${L.fmtDateShort(r.weekStart)}</td>
              <td>${r.kg !== null ? fmt(r.kg) : '–'}</td>
              <td>${r.bf !== null ? `${fmt(r.bf)}%` : '–'}</td>
              <td>${r.lbm !== null ? fmt(r.lbm) : '–'}</td>
              <td>${r.steps !== null ? fmt(r.steps, 0) : '–'}</td>
              <td>${r.sessions}</td>
              <td>${r.volume ? `${fmt(r.volume / 1000, 1)}t` : '–'}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </section>

    <section class="card" aria-labelledby="h-volume">
      <h3 class="card-title" id="h-volume">Tổng volume theo tuần</h3>
      <p class="card-sub">Volume = kg × reps của các set đã hoàn thành (8 tuần gần nhất).</p>
      ${barChart(wk.map((w, i) => ({ label: L.fmtDateShort(w.weekStart), value: w.volume, highlight: i === wk.length - 1 })), { format: (v) => `${fmt(v / 1000, 1)}t`, emptyText: 'Chưa có buổi tập nào', ariaLabel: 'Biểu đồ volume theo tuần' })}
      <h4 class="sub-title">Buổi gần đây</h4>
      ${recent.length ? `<ul class="rows">${recent.map((s) => {
        const st = L.sessionStats(s);
        return `<li><div class="nm"><strong>${esc(s.name)}</strong><small>${esc(L.fmtDateLong(s.date))} · ${st.setsDone} set${s.finishedAt ? ` · ${L.fmtDuration(st.durationMs)}` : ''}</small></div><div class="vl">${fmt(st.volume, 0)} kg<small>volume</small></div></li>`;
      }).join('')}</ul>` : '<p class="hint">Chưa có buổi tập nào được ghi.</p>'}
    </section>

    <section class="card" aria-labelledby="h-ex">
      <h3 class="card-title" id="h-ex">Tiến trình theo bài tập</h3>
      ${prs.length ? `
        <label class="field" style="margin-bottom:10px"><span>Bài tập</span><select id="pr-ex" data-change="pr-ex">${prs.map((p) => `<option value="${p.exerciseId}" ${p.exerciseId === state.p.ex ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
        ${segHtml('pr-metric', [['top', 'Tạ cao nhất'], ['e1rm', '1RM ước tính'], ['volume', 'Volume']], metric)}
        ${lineChart(hist.map((h) => ({ x: L.parseISODate(h.date).getTime(), y: metric === 'e1rm' ? h.e1rm : metric === 'volume' ? h.volume : h.topWeight, label: L.fmtDateShort(h.date) })), { unit: 'kg', digits: metric === 'volume' ? 0 : 1, ariaLabel: 'Biểu đồ tiến trình bài tập' })}`
        : '<div class="chart-empty">Hoàn thành vài set để xem tiến trình.</div>'}
    </section>

    <section class="card" aria-labelledby="h-pr">
      <h3 class="card-title" id="h-pr">Kỷ lục cá nhân (PR)</h3>
      ${prs.length ? `<ul class="rows">${prs.map((p) => `<li><span class="pr-badge">${icon('trophy')}</span>
        <div class="nm"><strong>${esc(p.name)}</strong><small>1RM ước tính ${fmt(p.bestE1RM)} kg · ${p.totalSets} set</small></div>
        <div class="vl">${fmt(p.maxWeight, 2)} kg × ${p.maxWeightReps}<small>${L.fmtDateShort(p.maxWeightDate)}</small></div></li>`).join('')}</ul>`
        : '<p class="hint">Chưa có kỷ lục.</p>'}
    </section>`;
}

async function saveWeight() {
  const kg = L.parseNum($('#w-kg').value);
  const date = $('#w-date').value || state.today;
  if (kg === null || kg < 20 || kg > 400) {
    toast('Nhập cân nặng hợp lệ (20–400 kg)', 'error');
    $('#w-kg').focus();
    return;
  }
  if (date > state.today) {
    toast('Không thể ghi cân cho ngày tương lai', 'error');
    return;
  }
  const optNum = (id, min, max, d = 1) => {
    const v = L.parseNum($(id)?.value);
    return v !== null && v >= min && v <= max ? L.round(v, d) : null;
  };
  const rec = {
    date,
    kg: L.round(kg, 1),
    bf: optNum('#w-bf', 3, 70, 1),
    steps: optNum('#w-steps', 0, 100000, 0),
    waist: optNum('#w-waist', 30, 200, 1),
    belly1: optNum('#w-belly1', 30, 200, 1),
    belly2: optNum('#w-belly2', 30, 200, 1),
    hip: optNum('#w-hip', 30, 200, 1),
    thigh: optNum('#w-thigh', 20, 150, 1),
    arm: optNum('#w-arm', 15, 100, 1),
    chest: optNum('#w-chest', 40, 200, 1),
    note: ($('#w-note')?.value || '').trim(),
  };
  await db.put('weights', rec);
  const i = state.weights.findIndex((w) => w.date === date);
  if (i === -1) state.weights.push(rec);
  else state.weights[i] = rec;
  sortCaches();
  const latest = state.weights[state.weights.length - 1];
  if (latest.date === date) {
    state.settings.profile.weight = rec.kg;
    if (rec.bf) state.settings.profile.bodyFat = rec.bf;
    if (rec.steps) state.settings.profile.steps = rec.steps;
    state.calc = null;
    if (state.settings.targets.auto) {
      const t = L.calcHFIPlan(state.settings.profile);
      Object.assign(state.settings.targets, { kcal: t.kcal, protein: t.protein, carb: t.carb, fat: t.fat, fiber: t.fiber });
    }
    persistSettings();
  }
  renderProgress();
  toast(`Đã lưu check-in ${fmt(rec.kg)} kg (${L.fmtDateShort(date)})`, 'success');
}

/* ========================================================================
   TAB 4 — CÀI ĐẶT & BACKUP
   ======================================================================== */

function renderSettings() {
  const s = state.settings;
  const p = s.profile;
  const t = s.targets;
  const last = s.lastBackupAt ? new Date(s.lastBackupAt) : null;
  const stale = !last || Date.now() - last.getTime() > 7 * 86400000;
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  $('#settings-view').innerHTML = `
    ${pageHead('Sổ Gym HFI · v' + APP_VERSION, 'Cài đặt')}

    <section class="card" aria-labelledby="h-profile">
      <h3 class="card-title" id="h-profile">Hồ sơ cá nhân &amp; Sinh trắc</h3>
      <div class="stack">
        <div class="form-grid">
          <label class="field"><span>Tên của bạn</span><input data-set="profile.name" value="${esc(p.name || '')}" placeholder="vd: Duy Anh" autocomplete="off"></label>
          <label class="field"><span>Công việc</span><input data-set="profile.job" value="${esc(p.job || '')}" placeholder="NVVP" autocomplete="off"></label>
        </div>
        <div class="field"><span>Giới tính</span>${segHtml('set-sex', [['male', 'Nam'], ['female', 'Nữ']], p.sex)}</div>
        <div class="form-grid four">
          <label class="field"><span>Tuổi</span><input data-set="profile.age" data-type="num" data-min="10" data-max="100" inputmode="numeric" value="${inVal(p.age)}" id="set-age"></label>
          <label class="field"><span>Cao (cm)</span><input data-set="profile.height" data-type="num" data-min="100" data-max="250" inputmode="decimal" value="${inVal(p.height)}" id="set-height"></label>
          <label class="field"><span>Nặng (kg)</span><input data-set="profile.weight" data-type="num" data-min="30" data-max="300" inputmode="decimal" value="${inVal(p.weight)}" id="set-weight"></label>
          <label class="field"><span>% Mỡ</span><input data-set="profile.bodyFat" data-type="num" data-min="3" data-max="70" inputmode="decimal" value="${inVal(p.bodyFat)}" id="set-bf"></label>
        </div>
        <div class="field"><span>Mục tiêu</span>${segHtml('set-goal', [['cut', 'Giảm mỡ'], ['maintain', 'Giữ cân'], ['bulk', 'Tăng cơ']], p.goal)}</div>
        <label class="field"><span>Bệnh lý / Thuốc / Thẩm định (nếu có)</span><input data-set="profile.medicalNote" value="${esc(p.medicalNote || '')}" placeholder="Không có / Đau vai nhẹ…" autocomplete="off"></label>
        <p class="hint" id="set-calc-hint"></p>
      </div>
    </section>

    <section class="card" aria-labelledby="h-targets">
      <h3 class="card-title" id="h-targets">Mục tiêu dinh dưỡng / ngày</h3>
      <div class="switch-row"><span class="lbl">Tự động theo bảng tính HFI<small>Tính lại khi đổi cân nặng, % mỡ, mục tiêu</small></span><input type="checkbox" class="switch" data-set="targets.auto" id="set-auto" ${t.auto ? 'checked' : ''} aria-label="Tự động theo HFI"></div>
      <div class="form-grid four" style="margin-top:8px">
        <label class="field"><span>Kcal</span><input data-set="targets.kcal" data-type="num" data-min="800" data-max="8000" inputmode="numeric" value="${t.kcal}" id="set-kcal"></label>
        <label class="field"><span>Đạm (g)</span><input data-set="targets.protein" data-type="num" data-min="0" data-max="600" inputmode="numeric" value="${t.protein}" id="set-protein"></label>
        <label class="field"><span>Carb (g)</span><input data-set="targets.carb" data-type="num" data-min="0" data-max="1200" inputmode="numeric" value="${t.carb}" id="set-carb"></label>
        <label class="field"><span>Fat (g)</span><input data-set="targets.fat" data-type="num" data-min="0" data-max="400" inputmode="numeric" value="${t.fat}" id="set-fat"></label>
      </div>
      <label class="field" style="margin-top:10px"><span>Mục tiêu Chất xơ (g/ngày)</span><input data-set="targets.fiber" data-type="num" data-min="5" data-max="120" inputmode="numeric" value="${t.fiber || 28}" id="set-fiber"></label>
      <p class="hint" id="set-macro-hint" style="margin-top:8px"></p>
    </section>

    <section class="card" aria-labelledby="h-training">
      <h3 class="card-title" id="h-training">Tập luyện</h3>
      <div class="form-grid">
        <label class="field"><span>Nghỉ mặc định</span><select data-set="restDefault" data-type="num" id="set-rest">${[45, 60, 90, 120, 150, 180, 240].map((v) => `<option value="${v}" ${s.restDefault === v ? 'selected' : ''}>${v} giây</option>`).join('')}</select></label>
        <label class="field"><span>Bước tăng tạ</span><select data-set="increment" data-type="num" id="set-increment">${[1, 1.25, 2.5, 5].map((v) => `<option value="${v}" ${s.increment === v ? 'selected' : ''}>${fmt(v, 2)} kg</option>`).join('')}</select></label>
      </div>
      <div style="margin-top:6px">
        <div class="switch-row"><span class="lbl">Tự bật đồng hồ khi xong set</span><input type="checkbox" class="switch" data-set="autoRest" id="set-autorest" ${s.autoRest ? 'checked' : ''} aria-label="Tự bật đồng hồ nghỉ"></div>
        <div class="switch-row"><span class="lbl">Âm báo hết giờ<small>Web Audio · iPhone cần tắt chế độ im lặng</small></span>
          <span style="display:flex;gap:8px;align-items:center"><button type="button" class="chip" data-action="test-sound" id="btn-test-sound">Thử</button><input type="checkbox" class="switch" data-set="sound" id="set-sound" ${s.sound ? 'checked' : ''} aria-label="Âm báo"></span></div>
        <div class="switch-row"><span class="lbl">Rung khi hết giờ<small>Android; Safari iOS chưa hỗ trợ rung từ web</small></span><input type="checkbox" class="switch" data-set="vibrate" id="set-vibrate" ${s.vibrate ? 'checked' : ''} aria-label="Rung"></div>
      </div>
    </section>

    <section class="card" aria-labelledby="h-backup">
      <h3 class="card-title" id="h-backup">Sao lưu &amp; Khôi phục</h3>
      <div class="backup-grid">
        <button type="button" class="btn" data-action="export-json" id="btn-export-json">${icon('download')} Xuất dữ liệu (JSON)</button>
        <button type="button" class="btn" data-action="export-csv" id="btn-export-csv">${icon('download')} Xuất lịch sử tập (CSV)</button>
        <button type="button" class="btn" data-action="export-client-csv" id="btn-export-client-csv">${icon('download')} Xuất nhật ký cơ thể (CSV)</button>
        <button type="button" class="btn" data-action="import-json" id="btn-import-json">${icon('upload')} Nhập dữ liệu (JSON)</button>
      </div>
      <div class="stack" style="margin-top:8px">
        <button type="button" class="btn block" data-action="restore-sample" id="btn-restore-sample">${icon('refresh')} Khôi phục dữ liệu mẫu HFI</button>
        <button type="button" class="btn danger block" data-action="clear-history" id="btn-clear-history">${icon('trash')} Xoá lịch sử (giữ lịch tập &amp; kho thực phẩm)</button>
      </div>
      <div class="backup-note ${stale ? 'warn' : ''}">${icon(stale ? 'timer' : 'check')}<span>${last ? `Sao lưu gần nhất: ${last.toLocaleString('vi-VN')}.` : 'Bạn chưa sao lưu lần nào.'} ${stale ? 'Nên xuất JSON mỗi tuần và lưu vào ứng dụng Tệp / iCloud Drive.' : ''}</span></div>
    </section>

    <section class="card" aria-labelledby="h-info">
      <h3 class="card-title" id="h-info">Thông tin ứng dụng</h3>
      <dl class="kv">
        <dt>Phiên bản</dt><dd>${APP_VERSION} (HFI – Y PNT)</dd>
        <dt>Chế độ offline</dt><dd id="info-sw">Đang kiểm tra…</dd>
        <dt>Chạy dạng app</dt><dd class="${standalone ? 'ok' : ''}">${standalone ? 'Có (Màn hình chính)' : 'Không (trong trình duyệt)'}</dd>
        <dt>Kho dữ liệu</dt><dd>${state.exercises.length} bài tập · ${state.foods.length} món ăn</dd>
        <dt>Nhật ký đã ghi</dt><dd>${state.sessions.length} buổi · ${state.weights.length} check-in</dd>
        <dt>Bộ nhớ đã dùng</dt><dd id="info-storage">—</dd>
      </dl>
    </section>

    <section class="card" aria-labelledby="h-install">
      <h3 class="card-title" id="h-install">Cài lên iPhone</h3>
      <ol class="steps">
        <li><span>Mở trang web của app bằng <b>Safari</b>.</span></li>
        <li><span>Nhấn nút <b>Chia sẻ</b> ${icon('share')} ở thanh dưới.</span></li>
        <li><span>Chọn <b>"Thêm vào MH chính"</b> (Add to Home Screen) → <b>Thêm</b>.</span></li>
        <li><span>Mở app từ biểu tượng <b>Sổ Gym</b> một lần khi có mạng — sau đó dùng được cả khi bật Chế độ máy bay.</span></li>
      </ol>
    </section>
    <p class="hint" style="text-align:center">Dữ liệu chỉ lưu trên máy của bạn · không gửi đi đâu cả.</p>`;

  refreshSettingsDerived();
  fillAppInfo();
}

function refreshSettingsDerived() {
  const s = state.settings;
  const r = L.calcHFIPlan(s.profile);
  const hint = $('#set-calc-hint');
  if (hint) hint.textContent = `LBM ${r.lbm ?? '–'} kg · FFMI ${r.ffmi ?? '–'} · BMR ${fmt(r.bmr, 0)} · TDEE ${fmt(r.tdee, 0)} kcal · Gợi ý ${fmt(r.kcal, 0)} kcal`;
  for (const k of ['kcal', 'protein', 'carb', 'fat', 'fiber']) {
    const inp = $(`#set-${k}`);
    if (inp && document.activeElement !== inp) inp.value = s.targets[k] ?? 28;
  }
  const auto = $('#set-auto');
  if (auto) auto.checked = !!s.targets.auto;
  const mh = $('#set-macro-hint');
  if (mh) {
    const k = L.kcalFromMacros(s.targets.protein, s.targets.carb, s.targets.fat);
    const diff = k - s.targets.kcal;
    mh.textContent = `Calo từ macro: ${fmt(k, 0)} kcal${Math.abs(diff) > 50 ? ` (lệch ${diff > 0 ? '+' : ''}${fmt(diff, 0)} so với mục tiêu)` : ' ✓ khớp mục tiêu'}`;
  }
}

async function fillAppInfo() {
  const sw = $('#info-sw');
  if (sw) {
    if (!('serviceWorker' in navigator)) sw.textContent = 'Không hỗ trợ';
    else if (navigator.serviceWorker.controller) { sw.textContent = 'Sẵn sàng ✓'; sw.className = 'ok'; }
    else sw.textContent = 'Đang cài… (mở lại app)';
  }
  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      const el = $('#info-storage');
      if (el) el.textContent = `${fmt((est.usage || 0) / 1024 / 1024, 2)} MB`;
    }
  } catch { /* bỏ qua */ }
}

function recomputeTargetsIfAuto() {
  if (!state.settings.targets.auto) return;
  const r = L.calcHFIPlan(state.settings.profile);
  Object.assign(state.settings.targets, { kcal: r.kcal, protein: r.protein, carb: r.carb, fat: r.fat, fiber: r.fiber });
}

function onSettingChange(e) {
  const el = e.target.closest('[data-set]');
  if (!el) return;
  const path = el.dataset.set;
  let val;
  if (el.type === 'checkbox') val = el.checked;
  else if (el.dataset.type === 'num') {
    val = L.parseNum(el.value);
    const min = el.dataset.min !== undefined ? Number(el.dataset.min) : -Infinity;
    const max = el.dataset.max !== undefined ? Number(el.dataset.max) : Infinity;
    if (val === null || val < min || val > max) {
      toast(`Giá trị phải trong khoảng ${min}–${max}`, 'error');
      const cur = path.split('.').reduce((o, k) => o?.[k], state.settings);
      el.value = inVal(cur);
      return;
    }
  } else val = el.value.trim();

  const keys = path.split('.');
  let o = state.settings;
  for (const k of keys.slice(0, -1)) o = o[k];
  o[keys[keys.length - 1]] = val;

  if (path.startsWith('targets.') && path !== 'targets.auto' && path !== 'targets.fiber') state.settings.targets.auto = false;
  if (path.startsWith('profile.') || (path === 'targets.auto' && val)) recomputeTargetsIfAuto();
  if (path.startsWith('profile.')) state.calc = null;
  persistSettings();
  refreshSettingsDerived();
  toast('Đã lưu cài đặt', 'success');
}

/* ---------- Sao lưu ---------- */

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

async function saveFile(blob, filename) {
  let file = null;
  try { file = new File([blob], filename, { type: blob.type }); } catch { /* trình duyệt cũ */ }
  if (file && isIOS() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}

async function buildBackupObject() {
  saveSession.flush();
  const data = await db.exportAll();
  return L.buildBackup(data, state.settings);
}

async function exportJSON() {
  const backup = await buildBackupObject();
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const res = await saveFile(blob, `so-gym-hfi-backup-${state.today}.json`);
  if (res === 'cancelled') return;
  state.settings.lastBackupAt = Date.now();
  persistSettings();
  if (state.tab === 'settings') renderSettings();
  toast('Đã xuất bản sao lưu JSON', 'success');
}

async function exportCSV() {
  saveSession.flush();
  const csv = `\uFEFF${L.sessionsToCSV(state.sessions)}`;
  const res = await saveFile(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `so-gym-lich-su-tap-${state.today}.csv`);
  if (res !== 'cancelled') toast('Đã xuất lịch sử tập CSV', 'success');
}

async function exportClientCSV() {
  const csv = `\uFEFF${L.clientLogsToCSV(state.weights)}`;
  const res = await saveFile(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `so-gym-nhat-ky-co-the-${state.today}.csv`);
  if (res !== 'cancelled') toast('Đã xuất nhật ký cơ thể CSV', 'success');
}

async function importBackup(obj) {
  const v = L.validateBackup(obj);
  if (!v.ok) throw new Error(v.errors.join('\n'));
  const data = {};
  for (const n of STORE_NAMES) data[n] = Array.isArray(obj.data[n]) ? obj.data[n] : [];
  await db.importAll(data, { clear: true });
  if (obj.settings && typeof obj.settings === 'object') {
    state.settings = normalizeSettings(obj.settings);
    persistSettings();
  }
  state.calc = null;
  state.w.session = null;
  state.w.pick = {};
  await refreshCache();
  return v.counts;
}

async function onImportFile(e) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  let obj;
  try { obj = JSON.parse(await file.text()); } catch { toast('File không phải JSON hợp lệ', 'error'); return; }
  const v = L.validateBackup(obj);
  if (!v.ok) { alert(`Không thể nhập dữ liệu:\n• ${v.errors.join('\n• ')}`); return; }
  const when = obj.exportedAt ? new Date(obj.exportedAt).toLocaleString('vi-VN') : 'không rõ';
  const ok = confirm(`Nhập bản sao lưu (${when})?\n• ${v.counts.sessions} buổi tập\n• ${v.counts.foodLogs} món ăn đã ghi\n• ${v.counts.weights} check-in cơ thể\n\nToàn bộ dữ liệu hiện tại sẽ bị THAY THẾ.`);
  if (!ok) return;
  try {
    await importBackup(obj);
    renderTab(state.tab);
    toast('Đã nhập dữ liệu thành công', 'success');
  } catch (err) {
    alert(`Nhập dữ liệu thất bại, dữ liệu cũ được giữ nguyên.\n${err.message}`);
  }
}

async function restoreSample() {
  if (!confirm('Khôi phục dữ liệu mẫu HFI?\nToàn bộ dữ liệu và cài đặt hiện tại sẽ bị THAY THẾ.\n\nGợi ý: Xuất JSON trước để giữ bản sao lưu.')) return;
  await loadSampleData();
  renderTab(state.tab);
  toast('Đã khôi phục dữ liệu mẫu HFI', 'success');
}

async function loadSampleData() {
  await db.importAll(buildSampleData(state.today), { clear: true });
  const keepBackup = state.settings.lastBackupAt;
  state.settings = defaultSettings();
  state.settings.lastBackupAt = keepBackup;
  state.settings.duyAnhImported = DUYANH_IMPORT_VERSION;
  persistSettings();
  state.calc = null;
  state.w.pick = {};
  state.w.session = null;
  await refreshCache();
}

/** Tự động nâng cấp kho bài tập (359 bài gắn chuyển động), thực phẩm (324 món) & import an toàn lịch sử 4 tuần Gym Duy Anh mà không mất dữ liệu cũ. */
async function upgradeV1LibraryIfNeeded() {
  let changed = false;
  const allTagged = state.exercises.every((e) => Array.isArray(e.movements) && e.movements.length > 0);
  const needsLib = !(state.settings.hfiSeeded >= 4 && state.exercises.length >= 359 && state.foods.length >= 310 && allTagged);

  if (needsLib) {
    const rawEx = await db.getAll('exercises');
    const toTag = rawEx.filter((e) => !Array.isArray(e.movements) || !e.movements.length).map(enrichExercise);
    if (toTag.length) await db.bulkPut('exercises', toTag);

    const exIds = new Set(rawEx.map((e) => e.id));
    const exNames = new Set(rawEx.map((e) => e.name.toLowerCase()));
    const newEx = [...SAMPLE_EXERCISES, ...DUYANH_EXTRA_EXERCISES]
      .filter((e) => !exIds.has(e.id) && !exNames.has(e.name.toLowerCase()))
      .map(enrichExercise);
    if (newEx.length) await db.bulkPut('exercises', newEx);

    const foodNames = new Set(state.foods.map((f) => f.name.toLowerCase()));
    const newFoods = SAMPLE_FOODS.filter((f) => !foodNames.has(f.name.toLowerCase()));
    if (newFoods.length) await db.bulkPut('foods', newFoods);

    if (!Array.isArray(state.settings.mealPresets) || !state.settings.mealPresets.length) {
      state.settings.mealPresets = DEFAULT_MEAL_PRESETS.map((p) => ({ ...p, items: p.items.map((it) => ({ ...it })) }));
    }

    state.settings.hfiSeeded = 4;
    changed = true;
  }

  // Import lịch sử tập 4 tuần từ "Gym Duy Anh.xlsx" 1 lần duy nhất (bảo toàn 100% buổi tập thật người dùng đã tự ghi)
  if ((state.settings.duyAnhImported || 0) < DUYANH_IMPORT_VERSION) {
    const imported = buildDuyAnhSessions(state.today);
    const existing = await db.getAll('sessions');
    const byDate = new Map(existing.map((s) => [s.date, s]));
    const toPut = [];
    for (const ses of imported) {
      const prev = byDate.get(ses.date);
      if (prev && !String(prev.id || '').startsWith('ses_sample_') && !String(prev.id || '').startsWith('ses_duyanh_')) {
        // Giữ nguyên buổi thật người dùng đã tự ghi vào ngày này
        continue;
      }
      if (prev && String(prev.id || '').startsWith('ses_sample_')) {
        await db.delete('sessions', prev.id);
      }
      toPut.push(ses);
    }
    if (toPut.length) await db.bulkPut('sessions', toPut);
    state.settings.duyAnhImported = DUYANH_IMPORT_VERSION;
    changed = true;
  }

  if (changed) {
    persistSettings();
    await refreshCache();
  }
}

async function clearHistory() {
  if (!confirm(`Xoá toàn bộ lịch sử buổi tập, nhật ký ăn uống và check-in cơ thể?\nLịch tập mẫu, ${state.exercises.length} bài tập và ${state.foods.length} thực phẩm vẫn được giữ.\n\nKhông thể hoàn tác!`)) return;
  await db.clearStores(HISTORY_STORES);
  state.w.session = null;
  await refreshCache();
  renderTab(state.tab);
  toast('Đã xoá lịch sử — bắt đầu hành trình mới!');
}

/* ========================================================================
   Điều hướng, sự kiện, service worker
   ======================================================================== */

function renderTab(tab) {
  if (tab === 'workout') renderWorkout();
  else if (tab === 'nutrition') renderNutrition();
  else if (tab === 'progress') renderProgress();
  else if (tab === 'settings') renderSettings();
}

function route() {
  const h = location.hash.slice(1);
  const tab = TABS.includes(h) ? h : 'workout';
  if (state.tab && state.tab !== tab) state.scroll[state.tab] = window.scrollY;
  const changed = state.tab !== tab;
  state.tab = tab;
  for (const t of TABS) {
    $(`#tab-${t}`).hidden = t !== tab;
    const link = $(`#nav-${t}`);
    link.classList.toggle('active', t === tab);
    if (t === tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (sheet.isOpen) sheet.close();
  renderTab(tab);
  rest.updateVisibility();
  if (changed) window.scrollTo(0, state.scroll[tab] || 0);
}

const segHandlers = {
  'n-subtab': (v) => { state.n.subtab = v; renderNutrition(); },
  'calc-mode': (v) => { state.n.calcMode = v; renderNutrition(); },
  'calc-sex': (v) => { state.calc.sex = v; renderNutrition(); },
  'calc-goal': (v) => { state.calc.goal = v; renderNutrition(); },
  'clin-type': (v) => { state.clinical.type = v; renderNutrition(); },
  'clin-tri': (v) => { state.clinical.pregnancy.trimester = Number(v); renderNutrition(); },
  'clin-lac': (v) => { state.clinical.lactation.status = v; renderNutrition(); },
  'clin-sex': (v) => { state.clinical.disease.sex = v; renderNutrition(); },
  'set-sex': (v) => { state.settings.profile.sex = v; afterProfileSeg(); },
  'set-goal': (v) => { state.settings.profile.goal = v; afterProfileSeg(); },
  'body-metric': (v) => { state.p.bodyMetric = v; renderProgress(); },
  'w-range': (v) => { state.p.range = Number(v); renderProgress(); },
  'vol-mode': (v) => { state.p.volMode = v; renderProgress(); },
  'pr-metric': (v) => { state.p.metric = v; renderProgress(); },
};
function afterProfileSeg() {
  recomputeTargetsIfAuto();
  state.calc = null;
  persistSettings();
  refreshSettingsDerived();
  toast('Đã lưu cài đặt', 'success');
}

const actions = {
  // Tập luyện
  'pick-date': (el) => { state.w.date = el.dataset.date; state.w.expanded.clear(); renderWorkout(); },
  'week-shift': (el) => { state.w.date = L.addDays(state.w.date, Number(el.dataset.delta)); state.w.expanded.clear(); renderWorkout(); },
  'go-today': () => { state.w.date = state.today; renderWorkout(); },
  'open-workout-calendar': () =>
    openWorkoutCalendarSheet({
      sheet,
      state,
      onPickDate: (pickedDate) => {
        state.w.date = pickedDate;
        state.w.expanded.clear();
        renderWorkout();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    }),
  'start-session': startSession,
  'toggle-done': toggleDone,
  'set-feel': setFeel,
  'toggle-set-detail': (el) => {
    const ctx = setFromEl(el);
    if (!ctx) return;
    const key = `${ctx.ei}:${ctx.si}`;
    const open = !state.w.expanded.has(key);
    if (open) state.w.expanded.add(key);
    else state.w.expanded.delete(key);
    ctx.row.classList.toggle('open', open);
    el.setAttribute('aria-expanded', String(open));
  },
  'add-set': addSet,
  'delete-set': deleteSet,
  'apply-suggest': applySuggest,
  'swap-exercise': (el) => openQuickSwapForEntry(Number(el.dataset.ei)),
  'view-exercise-detail': (el) => {
    const ex = exById(el.dataset.id);
    if (ex) openDetailForExercise(ex);
  },
  'exercise-menu': openExerciseMenu,
  'session-menu': openSessionMenu,
  'add-exercise': openAddExercise,
  'finish-session': finishSession,
  'manage-templates': openTemplateManager,
  'open-rpe-calc': () => openRpeRmSheet({ sheet, state }),
  // Đồng hồ nghỉ
  'rest-start': (el) => rest.start(Number(el.dataset.sec)),
  'rest-adjust': (el) => rest.adjust(Number(el.dataset.delta)),
  'rest-stop': () => rest.stop(),
  // Dinh dưỡng
  'n-day': (el) => {
    const d = L.addDays(state.n.date, Number(el.dataset.delta));
    if (d > state.today) return;
    state.n.date = d;
    renderNutrition();
  },
  'n-today': () => { state.n.date = state.today; renderNutrition(); },
  'add-food': (el) => openFoodPicker(el.dataset.meal),
  'edit-log': (el) => openLogEditor(el.dataset.id),
  'open-meal-presets': () =>
    openMealPresetsSheet({
      sheet, state, db, uid, persistSettings,
      defaultMealId: defaultMeal(),
      toast,
      onSaved: () => { if (state.tab === 'nutrition') renderNutrition(); },
    }),
  'open-raw-cooked': () =>
    openRawCookedSwapSheet({
      sheet, state, db, uid,
      defaultMealId: defaultMeal(),
      toast,
      onSaved: () => { if (state.tab === 'nutrition') renderNutrition(); },
    }),
  'open-macro-filler': () => {
    const logs = state.n.logs || [];
    openMacroFillerSheet({
      sheet, state, db, uid,
      tot: L.sumMacros(logs),
      targets: state.settings.targets,
      defaultMealId: defaultMeal(),
      toast,
      onSaved: () => { if (state.tab === 'nutrition') renderNutrition(); },
    });
  },
  'copy-yesterday': async () => {
    const yDate = L.addDays(state.n.date, -1);
    const yLogs = (await db.getAllByIndex('foodLogs', 'date', yDate)).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    if (!yLogs.length) {
      toast(`Ngày ${L.fmtDateShort(yDate)} chưa có món nào để sao chép`, 'error');
      return;
    }
    const existing = state.n.logs || [];
    if (existing.length && !confirm(`Sao chép thêm ${yLogs.length} món từ ngày ${L.fmtDateShort(yDate)} vào ${dateLabel(state.n.date)}?`)) return;
    const now = Date.now();
    for (let i = 0; i < yLogs.length; i++) {
      const it = yLogs[i];
      await db.put('foodLogs', {
        ...it,
        id: uid('log'),
        date: state.n.date,
        createdAt: now + i,
      });
    }
    renderNutrition();
    toast(`Đã sao chép ${yLogs.length} món từ ${L.fmtDateShort(yDate)}`, 'success');
  },
  'save-meal-preset': (el) => {
    const mId = el.dataset.meal;
    const items = (state.n.logs || []).filter((l) => l.meal === mId);
    if (!items.length) return;
    const suggested = `${mealLabel(mId)} (${items.map((x) => x.name.split('(')[0].trim()).slice(0, 2).join(' + ')})`;
    const name = prompt('Đặt tên cho Bữa ăn ruột này:', suggested);
    if (!name || !name.trim()) return;
    const rec = {
      id: uid('mp'),
      name: name.trim().slice(0, 80),
      tag: mealLabel(mId),
      defaultMeal: mId,
      items: items.map((it) => ({
        foodId: it.foodId || null,
        name: it.name,
        grams: it.grams,
        unit: it.unit || '100g',
      })),
    };
    state.settings.mealPresets = [rec, ...(state.settings.mealPresets || [])];
    persistSettings();
    toast(`Đã lưu "${rec.name}" vào Bữa ăn ruột`, 'success');
  },
  'pick-tdee-method': (el) => { state.calc.tdeeMethod = el.dataset.method; renderNutrition(); },
  'calc-apply': applyCalculator,
  'apply-clinical': applyClinical,
  // Tiến bộ
  'save-weight': saveWeight,
  'delete-weight': async (el) => {
    const d = el.dataset.date;
    if (!confirm(`Xoá check-in ngày ${L.fmtDateShort(d)}?`)) return;
    await db.delete('weights', d);
    state.weights = state.weights.filter((w) => w.date !== d);
    renderProgress();
  },
  // Cài đặt
  'export-json': () => exportJSON().catch((err) => toast(`Xuất thất bại: ${err.message}`, 'error')),
  'export-csv': () => exportCSV().catch((err) => toast(`Xuất thất bại: ${err.message}`, 'error')),
  'export-client-csv': () => exportClientCSV().catch((err) => toast(`Xuất thất bại: ${err.message}`, 'error')),
  'import-json': () => $('#import-file').click(),
  'restore-sample': restoreSample,
  'clear-history': clearHistory,
  'test-sound': () => { audio.unlock(); setTimeout(() => audio.done(), 60); },
  // Phân tích & Lời khuyên 100% Offline, Ảnh bữa ăn (IndexedDB), Lịch bữa ăn & Vi chất
  'open-ai-coach': () =>
    openOfflineAdvisorSheet({
      sheet,
      state,
      db,
      toast,
      initialTab: 'today',
    }),
  'open-cycle-review': () =>
    openOfflineAdvisorSheet({
      sheet,
      state,
      db,
      toast,
      initialTab: 'cycle',
    }),
  'open-photo-macro': () =>
    openMealPhotoSheet({
      sheet,
      state,
      db,
      uid,
      defaultDate: state.n.date,
      toast,
      onSaved: (savedDate) => {
        if (savedDate) state.n.date = savedDate;
        if (state.tab === 'nutrition') renderNutrition();
      },
    }),
  'open-meal-calendar': () =>
    openMealCalendarSheet({
      sheet,
      state,
      db,
      uid,
      initialDate: state.n.date,
      toast,
      onChanged: () => {
        if (state.tab === 'nutrition') renderNutrition();
      },
    }),
  'view-meal-photo': (el) => {
    const ph = (state.n.photos || []).find((x) => x.id === el.dataset.pid);
    if (!ph) return;
    openPhotoViewerSheet({
      sheet,
      photo: ph,
      db,
      toast,
      onChanged: () => {
        if (state.tab === 'nutrition') renderNutrition();
      },
    });
  },
  'toggle-supp': (el) => {
    const id = el.dataset.supp;
    const date = state.n.date;
    if (!state.settings.dailySupps || typeof state.settings.dailySupps !== 'object') state.settings.dailySupps = {};
    const cur = { ...(state.settings.dailySupps[date] || {}) };
    cur[id] = !cur[id];
    state.settings.dailySupps[date] = cur;
    // Giữ gọn tối đa 30 ngày gần nhất trong localStorage
    const keys = Object.keys(state.settings.dailySupps).sort();
    while (keys.length > 30) delete state.settings.dailySupps[keys.shift()];
    persistSettings();
    renderNutrition();
  },
  'open-micro-suggest': (el) => {
    const logs = state.n.logs || [];
    const tot = L.sumMacros(logs);
    const t = state.settings.targets;
    const rem = {
      kcal: Math.max(0, t.kcal - tot.kcal),
      p: Math.max(0, t.protein - tot.p),
      c: Math.max(0, t.carb - tot.c),
      f: Math.max(0, t.fat - tot.f),
    };
    openMicronutrientSuggestSheet({
      sheet,
      microKey: el.dataset.micro || null,
      microItems: state.n.micros?.items || [],
      remainingMacros: rem,
      allFoods: state.foods,
      defaultMealId: defaultMeal(),
      date: state.n.date,
      db,
      uid,
      toast,
      onAdded: () => {
        if (state.tab === 'nutrition') renderNutrition();
      },
    });
  },
  // Chung
  'close-sheet': () => sheet.close(),
  seg: (el) => {
    const group = el.closest('[data-seg]');
    group.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
    segHandlers[group.dataset.seg]?.(el.dataset.value);
  },
};

function lockMobileZoom() {
  // Chặn cử chỉ pinch-zoom 2 ngón trên Safari iOS (double-tap zoom đã được chặn chuẩn bằng CSS touch-action: manipulation
  // và viewport maximum-scale=1, không chặn touchend để giữ thao tác nhập/dán API key mượt tuyệt đối)
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
    document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  }
  document.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false });
}

function bindEvents() {
  lockMobileZoom();
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.action];
    if (fn) fn(el, e);
  });

  const unlock = () => { if (!audio.ctx || audio.ctx.state !== 'running') audio.unlock(); };
  document.addEventListener('touchend', unlock, { passive: true });
  document.addEventListener('click', unlock, { passive: true });

  const wv = $('#workout-view');
  wv.addEventListener('input', onSetInput);
  wv.addEventListener('change', (e) => {
    if (e.target.dataset.change === 'pick-template') {
      state.w.pick[state.w.date] = e.target.value;
      renderWorkout();
      return;
    }
    onSetChange(e);
  });
  wv.addEventListener('focusin', (e) => {
    const inp = e.target.closest('.set-main input');
    if (inp) setTimeout(() => inp.select(), 0);
  });
  wv.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const inp = e.target.closest('.set input');
    if (!inp) return;
    e.preventDefault();
    const all = [...wv.querySelectorAll('.set-main input')];
    const i = all.indexOf(inp);
    if (i >= 0 && all[i + 1]) all[i + 1].focus();
    else inp.blur();
  });

  const nv = $('#nutrition-view');
  nv.addEventListener('input', onCalcChange);
  nv.addEventListener('change', onCalcChange);

  $('#progress-view').addEventListener('change', (e) => {
    if (e.target.dataset.change === 'pr-ex') {
      state.p.ex = e.target.value;
      renderProgress();
    }
  });
  $('#progress-view').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'w-kg') { e.preventDefault(); saveWeight(); }
  });

  $('#settings-view').addEventListener('change', onSettingChange);
  $('#import-file').addEventListener('change', onImportFile);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sheet.isOpen) sheet.close();
  });

  window.addEventListener('hashchange', route);

  let savedScrollY = 0;
  let resumeTimer = null;
  let lastSwCheckAt = 0;

  const onAppResume = () => {
    if (document.hidden) return;
    // Tắt tạm transition/animation trong 120ms lúc quay lại từ nền iOS để không nháy / giật 1 nhịp
    document.documentElement.classList.add('is-resuming');
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => document.documentElement.classList.remove('is-resuming'), 120);

    // Đồng bộ lại đồng hồ nghỉ từ endTimestamp tuyệt đối (không bao giờ đóng băng / lệch giờ)
    rest.sync();

    // Chỉ re-render nếu thực sự qua ngày mới; giữ nguyên cây DOM & biểu đồ SVG nếu cùng ngày
    const nowDay = L.toISODate();
    if (nowDay !== state.today) {
      const old = state.today;
      state.today = nowDay;
      if (state.w.date === old) state.w.date = nowDay;
      if (state.n.date === old) state.n.date = nowDay;
      renderTab(state.tab);
    } else if (!sheet.isOpen && savedScrollY > 20 && window.scrollY === 0) {
      // Khôi phục vị trí cuộn nếu WebKit tự reset khi khôi phục từ background
      window.scrollTo(0, savedScrollY);
    }

    // Kiểm tra cập nhật SW có giãn cách (tối đa 1 lần / 60s) để tránh giật khi chuyển app liên tục
    const now = Date.now();
    if (now - lastSwCheckAt > 60000) {
      lastSwCheckAt = now;
      state.swReg?.update().catch(() => {});
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      savedScrollY = window.scrollY;
      rest.pauseInterval();
      saveSession.flush();
      return;
    }
    onAppResume();
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) onAppResume();
    else rest.sync();
  });
  window.addEventListener('focus', () => rest.sync());
  window.addEventListener('pagehide', () => {
    savedScrollY = window.scrollY;
    rest.pauseInterval();
    saveSession.flush();
  });

  setInterval(() => {
    if (document.hidden) return;
    const s = state.w.session;
    const el = $('#session-time');
    if (state.tab === 'workout' && s && !s.finishedAt && el) el.innerHTML = durationHtml(Date.now() - s.startedAt);
  }, 15000);
}

function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
      state.swReg = reg;
      if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdate(nw);
          if (nw.state === 'activated' && state.tab === 'settings') fillAppInfo();
        });
      });
    })
    .catch((err) => console.warn('[sw] Đăng ký thất bại:', err));

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (state.updateRequested) location.reload();
    else if (state.tab === 'settings') fillAppInfo();
  });
}

function showUpdate(worker) {
  const banner = $('#update-banner');
  banner.hidden = false;
  $('#update-btn').onclick = () => {
    state.updateRequested = true;
    saveSession.flush();
    worker.postMessage({ type: 'SKIP_WAITING' });
    banner.hidden = true;
  };
}

function showFatal(err) {
  $('#main').innerHTML = `<div class="card fatal"><h2>Không khởi động được</h2><p class="muted">${esc(err?.message || err)}</p>
    <p class="hint">Hãy tắt chế độ Duyệt web riêng tư hoặc cho phép lưu trữ dữ liệu trang web, rồi mở lại.</p></div>`;
}

async function init() {
  // Dọn sạch cấu hình AI online cũ (v2.6.0 hoạt động 100% offline, không lưu API key)
  try {
    localStorage.removeItem('soGym.ai.config.v1');
    localStorage.removeItem('soGym.geminiApiKey.v1');
  } catch { /* ignore */ }
  try {
    await db.open();
    const counts = await Promise.all(STORE_NAMES.map((n) => db.count(n)));
    if (counts.every((c) => c === 0)) await loadSampleData();
    else {
      await refreshCache();
      await upgradeV1LibraryIfNeeded();
    }
  } catch (err) {
    console.error(err);
    showFatal(err);
    return;
  }
  bindEvents();
  route();
  rest.init();
  registerSW();
  navigator.storage?.persist?.().catch(() => {});
  document.documentElement.dataset.ready = '1';
}

window.SoGym = { state, db, L, rest, buildBackupObject, importBackup, version: APP_VERSION };

init();
