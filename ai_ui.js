// ai_ui.js — Giao diện Obsidian Pro cho:
// 1. Cài đặt Gemini API Key (Ẩn/Hiện, Lưu, Xóa, chọn Model, chỉ lưu cục bộ)
// 2. AI Coach Lai Online/Offline (Tự gom log tập + macro, gọi Gemini hoặc Offline Playbook 96 kịch bản + Copy Prompt)
// 3. Chụp ảnh đoán Macro (Camera sau iPhone, nén 1024px/0.75, form chỉnh nhanh theo ghi chú/gram + Fallback Offline)

import * as L from './logic.js';
import {
  AI_MODELS,
  getApiKey, setApiKey, clearApiKey, hasApiKey,
  getAiModel, setAiModel, isOnline, maskApiKey,
  compressImageFile, analyzeFoodImage,
  scaleMacroByRatio, scaleMacroByGrams, applyQuickNoteAdjustment,
} from './ai_service.js';
import {
  COACH_QUICK_FLAGS, OFFLINE_PLAYBOOK, PLAYBOOK_TAGS,
  buildCoachContext, evaluateOfflinePlaybook, buildCopyPrompt, runAiCoach,
} from './ai_coach.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const fmt = (n, d = 1) => L.fmtNum(n, d);
const inVal = (v) => (v === null || v === undefined || v === '' ? '' : String(v).replace('.', ','));
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

const MEALS = [
  { id: 'breakfast', label: 'Sáng' },
  { id: 'lunch', label: 'Trưa' },
  { id: 'dinner', label: 'Tối' },
  { id: 'snack', label: 'Phụ' },
];

async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fallback */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/* ========================================================================
   1. CARD CÀI ĐẶT GEMINI API KEY (Tab Cài đặt)
   ======================================================================== */

export function renderAiSettingsCard() {
  const key = getApiKey();
  const saved = hasApiKey();
  const model = getAiModel();
  const online = isOnline();

  return `
    <section class="card" aria-labelledby="h-ai-settings">
      <div class="ai-head-row">
        <h3 class="card-title" id="h-ai-settings" style="margin:0">AI Coach &amp; Quét ảnh (Gemini)</h3>
        <span class="ai-pill ${saved ? (online ? 'online' : 'warn') : 'offline'}" id="ai-key-status">
          ${saved ? (online ? 'Sẵn sàng Online' : 'Đã lưu · Offline') : 'Offline Playbook'}
        </span>
      </div>
      <p class="muted small" style="margin:8px 0 12px">
        Nhập Gemini API key cá nhân để bật phân tích trực tuyến và đoán macro từ ảnh món ăn. Khi không có key hoặc mất mạng, app tự chuyển sang bộ <b>${OFFLINE_PLAYBOOK.length} kịch bản Offline</b>.
      </p>
      <div class="stack">
        <label class="field">
          <span>Gemini API Key</span>
          <div class="key-input-wrap">
            <input type="password" id="ai-api-key-input" value="${esc(key)}" placeholder="AIzaSy…" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
            <button type="button" class="icon-btn" id="btn-toggle-key" data-action="toggle-api-key" aria-label="Hiện hoặc ẩn API key" aria-pressed="false">${icon('eye')}</button>
          </div>
        </label>
        <div class="btn-row">
          <button type="button" class="btn primary" id="btn-save-api-key" data-action="save-api-key">Lưu key</button>
          <button type="button" class="btn danger" id="btn-clear-api-key" data-action="clear-api-key" ${key ? '' : 'disabled'}>Xóa key</button>
        </div>
        <label class="field">
          <span>Model Gemini</span>
          <select id="ai-model-select" data-change="ai-model">
            ${AI_MODELS.map((m) => `<option value="${esc(m.id)}" ${m.id === model ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
          </select>
        </label>
        <p class="hint" id="ai-key-hint">
          ${saved ? `Đang lưu cục bộ: <code>${esc(maskApiKey(key))}</code>. ` : ''}Key chỉ lưu trên thiết bị (localStorage), gọi thẳng tới Google Gemini và <b>không</b> xuất vào file sao lưu JSON.
        </p>
      </div>
    </section>`;
}

export function handleAiSettingsAction(action, { toast, renderSettings }) {
  if (action === 'toggle-api-key') {
    const inp = document.querySelector('#ai-api-key-input');
    const btn = document.querySelector('#btn-toggle-key');
    if (!inp || !btn) return true;
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(show));
    btn.innerHTML = icon(show ? 'eye-off' : 'eye');
    return true;
  }
  if (action === 'save-api-key') {
    const inp = document.querySelector('#ai-api-key-input');
    const val = (inp?.value || '').trim();
    if (!val) {
      toast('Nhập Gemini API key trước khi lưu', 'error');
      inp?.focus();
      return true;
    }
    if (val.length < 10) {
      toast('API key quá ngắn, vui lòng kiểm tra lại', 'error');
      inp?.focus();
      return true;
    }
    setApiKey(val);
    renderSettings();
    toast('Đã lưu Gemini API key cục bộ', 'success');
    return true;
  }
  if (action === 'clear-api-key') {
    if (!getApiKey()) return true;
    clearApiKey();
    renderSettings();
    toast('Đã xóa API key khỏi thiết bị');
    return true;
  }
  return false;
}

export function handleAiModelChange(val, toast) {
  setAiModel(val);
  toast(`Đã chọn model ${val}`, 'success');
}

/* ========================================================================
   2. AI COACH BOTTOM SHEET (CHẾ ĐỘ LAI ONLINE / OFFLINE + COPY PROMPT)
   ======================================================================== */

function formatAiLines(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 9);
  return `<ul class="ai-lines">${lines
    .map((line) => {
      const clean = line.replace(/^[-•*]\s*/, '').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
      return `<li>${clean}</li>`;
    })
    .join('')}</ul>`;
}

function playbookCardHtml(rule, showTag = true) {
  const tagObj = PLAYBOOK_TAGS.find((t) => t.id === rule.tag);
  return `<article class="pb-card sev-${rule.severity || 'info'}">
    <div class="pb-top">
      <strong class="pb-title">${esc(rule.title)}</strong>
      ${showTag && tagObj ? `<span class="pb-tag">${esc(tagObj.label)}</span>` : ''}
    </div>
    <p class="pb-diag">${esc(rule.diagnosis)}</p>
    <ul class="pb-steps">${rule.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
  </article>`;
}

export async function openAiCoachSheet({ sheet, state, db, toast, onGoSettings }) {
  const todayLogs = (await db.getAllByIndex('foodLogs', 'date', state.today)).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  const selectedFlags = new Set();
  let customNote = '';
  let activeTab = 'coach'; // 'coach' | 'playbook'
  let pbTag = 'all';
  let pbSearch = '';
  let lastResult = null;
  let loading = false;

  const initialCtx = buildCoachContext(state, todayLogs);
  const canOnline = isOnline() && hasApiKey();

  const renderContextStrip = (ctx) => {
    const wTxt = ctx.workout.hasRecent
      ? `${ctx.workout.setsDone} set${ctx.workout.avgRpe ? ` · RPE ${ctx.workout.avgRpe}` : ''}`
      : 'Chưa tập';
    const nTxt = ctx.nut.logged
      ? `${fmt(ctx.nut.tot.kcal, 0)} / ${fmt(ctx.nut.targets.kcal, 0)}`
      : 'Chưa ghi món';
    const bTxt = ctx.body.latestKg !== null
      ? `${fmt(ctx.body.latestKg)} kg${ctx.body.shortDeltaKg ? ` (${ctx.body.shortDeltaKg > 0 ? '+' : ''}${fmt(ctx.body.shortDeltaKg)})` : ''}`
      : 'Chưa cân';
    return `<div class="ai-ctx-strip">
      <div><span>Tập gần nhất</span><strong>${esc(wTxt)}</strong></div>
      <div><span>Ăn hôm nay</span><strong>${esc(nTxt)}</strong></div>
      <div><span>Cân nặng</span><strong>${esc(bTxt)}</strong></div>
    </div>`;
  };

  const renderCoachResult = () => {
    if (loading) {
      return `<div class="ai-loading" id="ai-coach-loading">
        <span class="ai-spinner" aria-hidden="true"></span>
        <div><strong>Đang phân tích dữ liệu với Gemini…</strong><small>Đọc log tập, macro hôm nay và biến động cân nặng</small></div>
      </div>`;
    }
    const res = lastResult;
    if (!res) return '';

    const isOnlineRes = res.mode === 'online' && res.aiText;
    const isErrFallback = res.mode === 'offline_fallback';

    return `
      <div class="ai-status-bar ${isOnlineRes ? 'online' : isErrFallback ? 'warn' : 'offline'}" id="ai-coach-mode">
        <span class="ai-dot"></span>
        <span>${esc(res.reasonText)}</span>
      </div>
      ${isOnlineRes
        ? `<div class="ai-online-card" id="ai-online-answer">
            <div class="ai-online-head"><span>${icon('sparkle', 'sm')} Phân tích Gemini (${esc(res.model)})</span></div>
            ${formatAiLines(res.aiText)}
          </div>
          <details class="ai-pb-details">
            <summary>Xem thêm ${res.playbookMatches.length} kịch bản Offline khớp dữ liệu ▾</summary>
            <div class="stack" style="margin-top:10px">${res.playbookMatches.map((r) => playbookCardHtml(r)).join('')}</div>
          </details>`
        : `<div class="stack" id="ai-offline-results">
            ${res.playbookMatches.map((r) => playbookCardHtml(r)).join('')}
          </div>`}
      ${!hasApiKey()
        ? `<div class="ai-key-cta">
            <span>Muốn AI phân tích trực tiếp bằng Gemini?</span>
            <button type="button" class="chip" data-sa="go-settings">Nhập API key</button>
          </div>`
        : ''}`;
  };

  const renderPlaybookBrowser = () => {
    const q = norm(pbSearch);
    const list = OFFLINE_PLAYBOOK.filter((r) => {
      if (pbTag !== 'all' && r.tag !== pbTag && !r.tags.includes(pbTag)) return false;
      if (!q) return true;
      return norm(`${r.title} ${r.when} ${r.diagnosis} ${r.steps.join(' ')}`).includes(q);
    });
    return `
      <div class="search-box" style="margin-bottom:10px">${icon('search')}<input class="input" type="search" id="pb-search" value="${esc(pbSearch)}" placeholder="Tìm trong ${OFFLINE_PLAYBOOK.length} kịch bản: xả bữa, tụt rep, RPE, nước…" autocomplete="off"></div>
      <div class="cat-pills" style="margin-bottom:12px">
        ${PLAYBOOK_TAGS.map((t) => `<button type="button" class="chip ${pbTag === t.id ? 'active' : ''}" data-sa="pb-tag" data-tag="${t.id}">${esc(t.label)}</button>`).join('')}
      </div>
      <p class="hint" style="margin:0 0 10px">Hiển thị <b>${list.length}</b> / ${OFFLINE_PLAYBOOK.length} kịch bản tư vấn offline.</p>
      <div class="stack">${list.length ? list.map((r) => playbookCardHtml(r)).join('') : '<div class="list-empty">Không tìm thấy kịch bản phù hợp.</div>'}</div>`;
  };

  // Khởi tạo ngay kết quả Offline Playbook để người dùng có lời khuyên tức thì (0ms)
  lastResult = {
    mode: 'offline',
    reason: canOnline ? 'ready_online' : !isOnline() ? 'offline' : 'no_key',
    reasonText: canOnline
      ? `Sẵn sàng Online (${getAiModel()}) · Đang hiển thị gợi ý nhanh Offline bên dưới — bấm "Phân tích AI" để hỏi Gemini.`
      : !isOnline()
        ? `Đang Offline — tự động chạy Offline Advice Playbook (${OFFLINE_PLAYBOOK.length} kịch bản).`
        : `Chưa có Gemini API key — tự động chạy Offline Advice Playbook (${OFFLINE_PLAYBOOK.length} kịch bản).`,
    aiText: null,
    model: null,
    ctx: initialCtx,
    playbookMatches: evaluateOfflinePlaybook(initialCtx, { limit: 4 }),
    copyPrompt: buildCopyPrompt(initialCtx),
  };

  sheet.open({
    title: 'AI Coach',
    body: `
      <div class="seg" style="margin-bottom:12px" role="tablist">
        <button type="button" data-sa="tab" data-tab="coach" aria-pressed="true">Phân tích hôm nay</button>
        <button type="button" data-sa="tab" data-tab="playbook" aria-pressed="false">Playbook (${OFFLINE_PLAYBOOK.length})</button>
      </div>
      <div id="ai-coach-panel">
        ${renderContextStrip(initialCtx)}
        <div class="field" style="margin-top:12px">
          <span>Bối cảnh thêm (chạm nhanh nếu có)</span>
          <div class="chip-row" id="ai-flag-chips">
            ${COACH_QUICK_FLAGS.map((f) => `<button type="button" class="chip" data-sa="flag" data-flag="${f.id}" aria-pressed="false">${esc(f.label)}</button>`).join('')}
          </div>
        </div>
        <label class="field" style="margin-top:10px">
          <span>Ghi chú ngắn (tùy chọn)</span>
          <input id="ai-coach-note" placeholder="vd: hôm qua ngủ 5h, trưa ăn lẩu, vai hơi cấn…" autocomplete="off">
        </label>
        <div class="btn-row" style="margin:12px 0 14px">
          <button type="button" class="btn primary" data-sa="analyze" id="btn-ai-analyze">
            ${icon('sparkle', 'sm')} ${canOnline ? 'Phân tích AI (Gemini)' : 'Cập nhật gợi ý Offline'}
          </button>
          <button type="button" class="btn" data-sa="copy-prompt" id="btn-copy-prompt">
            ${icon('copy', 'sm')} Copy Prompt
          </button>
        </div>
        <div id="ai-coach-output">${renderCoachResult()}</div>
      </div>
      <div id="ai-playbook-panel" hidden></div>`,
    onMount(body) {
      const coachPanel = body.querySelector('#ai-coach-panel');
      const pbPanel = body.querySelector('#ai-playbook-panel');
      const outEl = body.querySelector('#ai-coach-output');
      const noteInp = body.querySelector('#ai-coach-note');

      const refreshOfflinePreview = () => {
        const ctx = buildCoachContext(state, todayLogs, { flags: [...selectedFlags], note: customNote });
        lastResult = {
          mode: 'offline',
          reason: isOnline() && hasApiKey() ? 'ready_online' : !isOnline() ? 'offline' : 'no_key',
          reasonText: isOnline() && hasApiKey()
            ? `Sẵn sàng Online (${getAiModel()}) · Bấm "Phân tích AI" để hỏi Gemini.`
            : !isOnline()
              ? `Đang Offline — Offline Advice Playbook (${OFFLINE_PLAYBOOK.length} kịch bản).`
              : `Chưa có API key — Offline Advice Playbook (${OFFLINE_PLAYBOOK.length} kịch bản).`,
          aiText: null,
          model: null,
          ctx,
          playbookMatches: evaluateOfflinePlaybook(ctx, { limit: 4 }),
          copyPrompt: buildCopyPrompt(ctx),
        };
        outEl.innerHTML = renderCoachResult();
      };

      const renderPb = () => {
        pbPanel.innerHTML = renderPlaybookBrowser();
        const sInp = pbPanel.querySelector('#pb-search');
        sInp?.addEventListener('input', () => {
          pbSearch = sInp.value;
          const pos = sInp.selectionStart;
          renderPb();
          const reInp = pbPanel.querySelector('#pb-search');
          if (reInp) { reInp.focus(); try { reInp.setSelectionRange(pos, pos); } catch { /* ignore */ } }
        });
      };

      noteInp.addEventListener('input', () => {
        customNote = noteInp.value;
      });

      body.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        const a = b.dataset.sa;

        if (a === 'tab') {
          activeTab = b.dataset.tab;
          body.querySelectorAll('[data-sa="tab"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          coachPanel.hidden = activeTab !== 'coach';
          pbPanel.hidden = activeTab !== 'playbook';
          if (activeTab === 'playbook') renderPb();
        } else if (a === 'flag') {
          const f = b.dataset.flag;
          if (selectedFlags.has(f)) selectedFlags.delete(f);
          else selectedFlags.add(f);
          b.setAttribute('aria-pressed', String(selectedFlags.has(f)));
          b.classList.toggle('active', selectedFlags.has(f));
          refreshOfflinePreview();
        } else if (a === 'analyze') {
          if (loading) return;
          customNote = noteInp.value.trim();
          loading = true;
          outEl.innerHTML = renderCoachResult();
          try {
            lastResult = await runAiCoach({
              state,
              todayFoodLogs: todayLogs,
              flags: [...selectedFlags],
              note: customNote,
            });
          } finally {
            loading = false;
            outEl.innerHTML = renderCoachResult();
          }
          if (lastResult.mode === 'online') toast('Đã phân tích xong với Gemini', 'success');
          else if (lastResult.mode === 'offline_fallback') toast('API lỗi — đã chuyển Offline Playbook', 'error');
          else toast('Đã cập nhật gợi ý Offline', 'success');
        } else if (a === 'copy-prompt') {
          customNote = noteInp.value.trim();
          const ctx = buildCoachContext(state, todayLogs, { flags: [...selectedFlags], note: customNote });
          const promptText = buildCopyPrompt(ctx);
          const ok = await copyText(promptText);
          toast(ok ? 'Đã copy Prompt — dán vào Gemini / Antigravity' : 'Không copy được tự động', ok ? 'success' : 'error');
        } else if (a === 'pb-tag') {
          pbTag = b.dataset.tag;
          renderPb();
        } else if (a === 'go-settings') {
          sheet.close();
          onGoSettings?.();
        }
      });
    },
  });
}

/* ========================================================================
   3. CHỤP ẢNH ĐOÁN MACRO + CHỈNH NHANH + FALLBACK OFFLINE (Tab Dinh dưỡng)
   ======================================================================== */

const CONF_LABEL = {
  cao: { text: 'Độ tin cậy: Cao', cls: 'online' },
  trung_binh: { text: 'Độ tin cậy: Trung bình', cls: 'warn' },
  thap: { text: 'Độ tin cậy: Thấp (nên chỉnh tay)', cls: 'danger' },
};

export function openFoodPhotoSheet({ sheet, state, db, uid, mealId = 'lunch', toast, onSaved, onOpenLocalPicker, onGoSettings }) {
  let meal = mealId;
  let photo = null; // { dataUrl, base64, mimeType, width, height, origBytes, compBytes }
  let baseMacro = null; // Kết quả gốc từ AI (để scale theo gram / tỷ lệ)
  let form = {
    ten_mon: '',
    khoi_luong_g: 250,
    kcal: 0,
    protein_g: 0,
    carb_g: 0,
    fat_g: 0,
    do_tin_cay: null,
    ghi_chu_sai_so: '',
    note: '',
  };
  let statusBanner = null; // { cls: 'online'|'warn'|'offline'|'danger', text }
  let stage = 'pick'; // 'pick' | 'loading' | 'edit'

  const renderBody = () => {
    const canOnline = isOnline() && hasApiKey();
    const previewHtml = photo
      ? `<div class="photo-preview-card">
          <img src="${photo.dataUrl}" alt="Ảnh món ăn đã nén">
          <div class="photo-meta">
            <span>${photo.width}×${photo.height}px · Đã nén ${Math.max(1, Math.round(photo.compBytes / 1024))} KB${photo.origBytes ? ` (gốc ${Math.max(1, Math.round(photo.origBytes / 1024))} KB)` : ''}</span>
            <button type="button" class="chip" data-sa="pick-camera">Chụp lại</button>
          </div>
        </div>`
      : '';

    const bannerHtml = statusBanner
      ? `<div class="ai-status-bar ${statusBanner.cls}" id="photo-status-banner"><span class="ai-dot"></span><span>${esc(statusBanner.text)}</span></div>`
      : '';

    if (stage === 'pick') {
      return `
        <input type="file" id="ai-photo-camera" accept="image/*" capture="environment" hidden>
        <input type="file" id="ai-photo-gallery" accept="image/*" hidden>
        <div class="ai-status-bar ${canOnline ? 'online' : 'offline'}" id="photo-mode-hint">
          <span class="ai-dot"></span>
          <span>${canOnline
            ? `Sẵn sàng quét ảnh bằng ${esc(getAiModel())} (tự nén tối đa 1024px · JPEG 75%).`
            : !isOnline()
              ? 'Đang Offline — bạn vẫn có thể chụp ảnh làm đối chiếu rồi nhập tay hoặc chọn 189 món HFI.'
              : 'Chưa có Gemini API key — chụp ảnh đối chiếu + nhập tay, hoặc thêm key trong Cài đặt.'}</span>
        </div>
        <div class="photo-pick-grid">
          <button type="button" class="btn primary lg block" data-sa="pick-camera" id="btn-photo-camera">${icon('camera')} Chụp ảnh món ăn</button>
          <button type="button" class="btn block" data-sa="pick-gallery" id="btn-photo-gallery">${icon('image')} Chọn ảnh từ thư viện</button>
        </div>
        <div class="photo-fallback-bar">
          <button type="button" class="btn ghost block" data-sa="manual-entry" id="btn-photo-manual">${icon('edit', 'sm')} Nhập macro thủ công</button>
          <button type="button" class="btn ghost block" data-sa="local-picker" id="btn-photo-local">${icon('search', 'sm')} Chọn nhanh từ ${state.foods.length} món HFI</button>
        </div>
        ${!hasApiKey() ? `<div class="ai-key-cta"><span>Cần key để AI tự đoán món từ ảnh?</span><button type="button" class="chip" data-sa="go-settings">Cài đặt key</button></div>` : ''}`;
    }

    if (stage === 'loading') {
      return `
        <input type="file" id="ai-photo-camera" accept="image/*" capture="environment" hidden>
        <input type="file" id="ai-photo-gallery" accept="image/*" hidden>
        ${previewHtml}
        <div class="ai-loading" id="photo-loading">
          <span class="ai-spinner" aria-hidden="true"></span>
          <div><strong>Đang phân tích món ăn bằng Gemini…</strong><small>Ước lượng khối lượng, Calo, Đạm, Carb, Fat và độ tin cậy</small></div>
        </div>`;
    }

    // stage === 'edit'
    const conf = form.do_tin_cay ? CONF_LABEL[form.do_tin_cay] || CONF_LABEL.trung_binh : null;
    return `
      <input type="file" id="ai-photo-camera" accept="image/*" capture="environment" hidden>
      <input type="file" id="ai-photo-gallery" accept="image/*" hidden>
      ${previewHtml}
      ${bannerHtml}
      ${conf ? `<div class="photo-conf-row">
        <span class="ai-pill ${conf.cls}" id="photo-confidence">${esc(conf.text)}</span>
      </div>` : ''}
      ${form.ghi_chu_sai_so ? `<p class="photo-error-note" id="photo-uncertainty">${esc(form.ghi_chu_sai_so)}</p>` : ''}

      <div class="stack" style="margin-top:10px">
        <label class="field">
          <span>Tên món ăn</span>
          <input id="pm-name" value="${esc(form.ten_mon)}" placeholder="vd: Cơm tấm sườn trứng" autocomplete="off">
        </label>

        <div class="field">
          <span>Quy đổi nhanh khẩu phần / ghi chú</span>
          <div class="chip-row">
            <button type="button" class="chip" data-sa="ratio" data-r="0.5">½ phần</button>
            <button type="button" class="chip" data-sa="ratio" data-r="0.75">¾ phần</button>
            <button type="button" class="chip" data-sa="ratio" data-r="1">100%</button>
            <button type="button" class="chip" data-sa="ratio" data-r="1.5">1,5×</button>
            <button type="button" class="chip" data-sa="quick-mod" data-mod="ít dầu">Ít dầu</button>
            <button type="button" class="chip" data-sa="quick-mod" data-mod="bỏ da">Bỏ da</button>
            <button type="button" class="chip" data-sa="quick-mod" data-mod="ít cơm">Ít cơm</button>
          </div>
        </div>

        <div class="note-apply-row">
          <input class="input" id="pm-note" value="${esc(form.note)}" placeholder="Ghi chú: ít dầu, nửa chén, không sốt…" autocomplete="off">
          <button type="button" class="btn sm" data-sa="apply-note" id="btn-apply-note">Quy đổi</button>
        </div>
        ${photo && canOnline ? `<button type="button" class="btn ghost sm block" data-sa="reanalyze" id="btn-reanalyze">${icon('sparkle', 'sm')} Gửi lại ảnh + ghi chú cho AI tính lại</button>` : ''}

        <div class="form-grid">
          <label class="field"><span>Khối lượng (g)</span><input id="pm-grams" inputmode="decimal" value="${inVal(form.khoi_luong_g)}" autocomplete="off"></label>
          <label class="field"><span>Calo (kcal)</span><input id="pm-kcal" inputmode="numeric" value="${inVal(form.kcal)}" autocomplete="off"></label>
        </div>
        <div class="form-grid three">
          <label class="field"><span>Đạm (g)</span><input id="pm-p" inputmode="decimal" value="${inVal(form.protein_g)}" autocomplete="off"></label>
          <label class="field"><span>Carb (g)</span><input id="pm-c" inputmode="decimal" value="${inVal(form.carb_g)}" autocomplete="off"></label>
          <label class="field"><span>Fat (g)</span><input id="pm-f" inputmode="decimal" value="${inVal(form.fat_g)}" autocomplete="off"></label>
        </div>

        <div class="field">
          <span>Bữa ăn</span>
          <div class="seg">${MEALS.map((m) => `<button type="button" data-sa="meal" data-v="${m.id}" aria-pressed="${m.id === meal}">${m.label}</button>`).join('')}</div>
        </div>

        <label class="switch-row" style="padding:4px 0">
          <span class="lbl">Lưu món này vào mục "Của tôi"<small>Tái sử dụng nhanh cho các lần sau không cần chụp lại</small></span>
          <input type="checkbox" class="switch" id="pm-save-custom">
        </label>

        <div class="sheet-actions">
          <button type="button" class="btn" data-sa="local-picker">Chọn 189 món HFI</button>
          <button type="button" class="btn primary" data-sa="save" id="btn-save-photo-log">Lưu vào nhật ký</button>
        </div>
      </div>`;
  };

  sheet.open({
    title: 'Chụp ảnh đoán Macro',
    body: renderBody(),
    onMount(body) {
      const rerender = () => {
        body.innerHTML = renderBody();
        bindFileInputs();
        bindFormInputs();
      };

      const readForm = () => {
        const g = L.parseNum(body.querySelector('#pm-grams')?.value);
        const kcal = L.parseNum(body.querySelector('#pm-kcal')?.value);
        const p = L.parseNum(body.querySelector('#pm-p')?.value);
        const c = L.parseNum(body.querySelector('#pm-c')?.value);
        const f = L.parseNum(body.querySelector('#pm-f')?.value);
        form.ten_mon = (body.querySelector('#pm-name')?.value || '').trim();
        form.note = (body.querySelector('#pm-note')?.value || '').trim();
        if (g !== null) form.khoi_luong_g = g;
        if (kcal !== null) form.kcal = Math.round(kcal);
        if (p !== null) form.protein_g = L.round(p, 1);
        if (c !== null) form.carb_g = L.round(c, 1);
        if (f !== null) form.fat_g = L.round(f, 1);
      };

      const syncNumberInputs = () => {
        const set = (id, v) => { const el = body.querySelector(id); if (el) el.value = inVal(v); };
        set('#pm-grams', form.khoi_luong_g);
        set('#pm-kcal', form.kcal);
        set('#pm-p', form.protein_g);
        set('#pm-c', form.carb_g);
        set('#pm-f', form.fat_g);
      };

      const runVision = async (extraNote = '') => {
        if (!photo) return;
        if (!isOnline() || !hasApiKey()) {
          stage = 'edit';
          statusBanner = {
            cls: 'offline',
            text: !isOnline()
              ? 'Đang ngoại tuyến — không thể gửi ảnh lên AI. Hãy nhập nhanh bên dưới hoặc chọn từ 189 món HFI.'
              : 'Chưa có Gemini API key — hãy nhập tay bên dưới, chọn từ 189 món HFI, hoặc nhập key ở Cài đặt.',
          };
          if (!form.ten_mon) form.ten_mon = '';
          rerender();
          return;
        }

        stage = 'loading';
        statusBanner = null;
        rerender();
        try {
          const res = await analyzeFoodImage({
            base64: photo.base64,
            mimeType: photo.mimeType,
            note: extraNote,
          });
          baseMacro = { ...res };
          form = {
            ...form,
            ten_mon: res.ten_mon,
            khoi_luong_g: res.khoi_luong_g,
            kcal: res.kcal,
            protein_g: res.protein_g,
            carb_g: res.carb_g,
            fat_g: res.fat_g,
            do_tin_cay: res.do_tin_cay,
            ghi_chu_sai_so: res.ghi_chu_sai_so,
          };
          stage = 'edit';
          statusBanner = { cls: 'online', text: `Đã ước lượng bằng ${res.model}. Kiểm tra và chỉnh lại trước khi lưu.` };
          rerender();
        } catch (err) {
          stage = 'edit';
          statusBanner = {
            cls: 'danger',
            text: `${err?.message || 'Không phân tích được ảnh'} — Đã mở sẵn form nhập tay (hoặc bấm "Chọn 189 món HFI").`,
          };
          rerender();
        }
      };

      const onFileSelected = async (file) => {
        if (!file) return;
        try {
          photo = await compressImageFile(file, { maxWidth: 1024, quality: 0.75 });
        } catch (err) {
          toast(err?.message || 'Không đọc được ảnh đã chọn', 'error');
          return;
        }
        await runVision(form.note);
      };

      const bindFileInputs = () => {
        body.querySelector('#ai-photo-camera')?.addEventListener('change', (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          onFileSelected(f);
        });
        body.querySelector('#ai-photo-gallery')?.addEventListener('change', (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          onFileSelected(f);
        });
      };

      const bindFormInputs = () => {
        const gInp = body.querySelector('#pm-grams');
        if (gInp) {
          gInp.addEventListener('change', () => {
            const g = L.parseNum(gInp.value);
            if (g && g > 0 && baseMacro && baseMacro.khoi_luong_g > 0) {
              const scaled = scaleMacroByGrams(baseMacro, g);
              form.khoi_luong_g = scaled.khoi_luong_g;
              form.kcal = scaled.kcal;
              form.protein_g = scaled.protein_g;
              form.carb_g = scaled.carb_g;
              form.fat_g = scaled.fat_g;
              syncNumberInputs();
              toast(`Đã quy đổi theo ${scaled.khoi_luong_g}g`, 'success');
            }
          });
        }
        for (const id of ['#pm-p', '#pm-c', '#pm-f']) {
          body.querySelector(id)?.addEventListener('input', () => {
            const p = L.num(body.querySelector('#pm-p')?.value);
            const c = L.num(body.querySelector('#pm-c')?.value);
            const f = L.num(body.querySelector('#pm-f')?.value);
            const k = L.kcalFromMacros(p, c, f);
            const kEl = body.querySelector('#pm-kcal');
            if (kEl) kEl.value = inVal(k);
          });
        }
      };

      bindFileInputs();
      bindFormInputs();

      body.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        const a = b.dataset.sa;

        if (a === 'pick-camera') {
          body.querySelector('#ai-photo-camera')?.click();
        } else if (a === 'pick-gallery') {
          body.querySelector('#ai-photo-gallery')?.click();
        } else if (a === 'manual-entry') {
          stage = 'edit';
          statusBanner = { cls: 'offline', text: 'Nhập nhanh thông số món ăn hoặc đổi bữa trước khi lưu.' };
          rerender();
        } else if (a === 'local-picker') {
          onOpenLocalPicker?.(meal);
        } else if (a === 'go-settings') {
          sheet.close();
          onGoSettings?.();
        } else if (a === 'meal') {
          meal = b.dataset.v;
          body.querySelectorAll('[data-sa="meal"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        } else if (a === 'ratio') {
          readForm();
          const src = baseMacro || { ...form };
          if (!baseMacro) baseMacro = { ...form };
          const r = Number(b.dataset.r);
          const scaled = scaleMacroByRatio(src, r);
          Object.assign(form, {
            khoi_luong_g: scaled.khoi_luong_g,
            kcal: scaled.kcal,
            protein_g: scaled.protein_g,
            carb_g: scaled.carb_g,
            fat_g: scaled.fat_g,
          });
          syncNumberInputs();
          toast(`Đã quy đổi ${Math.round(r * 100)}% khẩu phần`, 'success');
        } else if (a === 'quick-mod') {
          readForm();
          const mod = b.dataset.mod;
          const noteEl = body.querySelector('#pm-note');
          const cur = (noteEl?.value || '').trim();
          const next = cur ? (cur.toLowerCase().includes(mod) ? cur : `${cur}, ${mod}`) : mod;
          if (noteEl) noteEl.value = next;
          form.note = next;
          const src = baseMacro || { ...form };
          if (!baseMacro) baseMacro = { ...form };
          const adj = applyQuickNoteAdjustment(src, next);
          Object.assign(form, {
            khoi_luong_g: adj.khoi_luong_g,
            kcal: adj.kcal,
            protein_g: adj.protein_g,
            carb_g: adj.carb_g,
            fat_g: adj.fat_g,
          });
          syncNumberInputs();
          if (adj.appliedNotes.length) toast(adj.appliedNotes.join(' · '), 'success');
        } else if (a === 'apply-note') {
          readForm();
          const src = baseMacro || { ...form };
          if (!baseMacro) baseMacro = { ...form };
          const adj = applyQuickNoteAdjustment(src, form.note);
          if (!adj.appliedNotes.length) {
            toast('Thử ghi rõ hơn (vd: ít dầu, nửa chén, bỏ da, 75%, ít cơm)', 'error');
            return;
          }
          Object.assign(form, {
            khoi_luong_g: adj.khoi_luong_g,
            kcal: adj.kcal,
            protein_g: adj.protein_g,
            carb_g: adj.carb_g,
            fat_g: adj.fat_g,
          });
          syncNumberInputs();
          toast(`Đã quy đổi: ${adj.appliedNotes.join(' · ')}`, 'success');
        } else if (a === 'reanalyze') {
          readForm();
          await runVision(form.note);
        } else if (a === 'save') {
          readForm();
          if (!form.ten_mon) {
            toast('Nhập tên món ăn trước khi lưu', 'error');
            body.querySelector('#pm-name')?.focus();
            return;
          }
          if (!(form.khoi_luong_g > 0 && form.khoi_luong_g <= 5000)) {
            toast('Khối lượng phải lớn hơn 0 và ≤ 5000 g', 'error');
            body.querySelector('#pm-grams')?.focus();
            return;
          }
          const kcal = form.kcal > 0 ? Math.round(form.kcal) : L.kcalFromMacros(form.protein_g, form.carb_g, form.fat_g);
          let customFoodId = null;
          const saveCustom = body.querySelector('#pm-save-custom')?.checked;
          if (saveCustom) {
            const k100 = 100 / form.khoi_luong_g;
            const foodRec = {
              id: uid('fd'),
              name: form.ten_mon,
              cat: 'Món ăn ngoài / Vặt',
              unit: '100g',
              kcal: Math.round(kcal * k100),
              p: L.round(form.protein_g * k100, 1),
              c: L.round(form.carb_g * k100, 1),
              f: L.round(form.fat_g * k100, 1),
              fiber: 0,
              custom: true,
            };
            await db.put('foods', foodRec);
            state.foods.push(foodRec);
            state.foods.sort((x, y) => x.name.localeCompare(y.name, 'vi'));
            customFoodId = foodRec.id;
          }
          const displayName = form.note ? `${form.ten_mon} (${form.note})` : form.ten_mon;
          const logRec = {
            id: uid('log'),
            date: state.n.date,
            meal,
            foodId: customFoodId,
            name: displayName.slice(0, 90),
            unit: '100g',
            grams: Math.round(form.khoi_luong_g),
            kcal,
            p: L.round(form.protein_g, 1),
            c: L.round(form.carb_g, 1),
            f: L.round(form.fat_g, 1),
            fiber: 0,
            createdAt: Date.now(),
          };
          await db.put('foodLogs', logRec);
          sheet.close();
          onSaved?.();
          toast(`Đã lưu ${form.ten_mon} (${fmt(kcal, 0)} kcal)`, 'success');
        }
      });
    },
  });
}
