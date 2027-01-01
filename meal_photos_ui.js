// meal_photos_ui.js — Chụp / Chọn ảnh bữa ăn 100% Offline (nén JPEG lưu IndexedDB)
// và Mục Lịch bữa ăn theo tháng (Meal Calendar) chia rõ 4 bữa: Sáng / Trưa / Phụ / Tối.

import * as L from './logic.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const fmt = (n, d = 1) => L.fmtNum(n, d);
const inVal = (v) => (v === null || v === undefined || v === '' ? '' : String(v).replace('.', ','));

export const MEAL_SLOTS = [
  { id: 'breakfast', label: 'Bữa sáng', short: 'Sáng' },
  { id: 'lunch', label: 'Bữa trưa', short: 'Trưa' },
  { id: 'snack', label: 'Bữa phụ', short: 'Phụ' },
  { id: 'dinner', label: 'Bữa tối', short: 'Tối' },
];

export function suggestMealByHour(hour = new Date().getHours()) {
  if (hour >= 5 && hour <= 10) return 'breakfast';
  if (hour >= 11 && hour <= 14) return 'lunch';
  if (hour >= 15 && hour <= 17) return 'snack';
  return 'dinner';
}

/* ========================================================================
   1. Quản lý ObjectURL an toàn cho ảnh Blob lưu trong IndexedDB
   ======================================================================== */

const urlCache = new Map(); // photoId -> objectUrl

export function getPhotoUrl(rec) {
  if (!rec) return '';
  if (rec.blob instanceof Blob) {
    if (urlCache.has(rec.id)) return urlCache.get(rec.id);
    const u = URL.createObjectURL(rec.blob);
    urlCache.set(rec.id, u);
    return u;
  }
  return rec.dataUrl || '';
}

export function revokePhotoUrl(id) {
  const u = urlCache.get(id);
  if (u) {
    try {
      URL.revokeObjectURL(u);
    } catch { /* ignore */ }
    urlCache.delete(id);
  }
}

export function revokeAllPhotoUrls() {
  for (const u of urlCache.values()) {
    try {
      URL.revokeObjectURL(u);
    } catch { /* ignore */ }
  }
  urlCache.clear();
}

/* ========================================================================
   2. Nén ảnh phía client (maxWidth: 1024px, JPEG 0.72) -> Blob lưu IndexedDB
   ======================================================================== */

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không đọc được tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Tệp không phải ảnh hợp lệ.'));
    img.src = src;
  });
}

export async function compressPhotoToBlob(file, { maxWidth = 1024, quality = 0.72 } = {}) {
  if (!file) throw new Error('Chưa chọn tệp ảnh.');
  const origBytes = file.size || 0;
  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(dataUrl);
  const srcW = img.naturalWidth || img.width || 1;
  const srcH = img.naturalHeight || img.height || 1;
  const ratio = srcW > maxWidth ? maxWidth / srcW : 1;
  const width = Math.max(1, Math.round(srcW * ratio));
  const height = Math.max(1, Math.round(srcH * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise((resolve) => {
    if (canvas.toBlob) {
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality);
    } else {
      resolve(null);
    }
  });

  if (blob) {
    return {
      blob,
      mimeType: 'image/jpeg',
      width,
      height,
      origBytes,
      compBytes: blob.size,
      previewUrl: URL.createObjectURL(blob),
    };
  }

  // Fallback nếu canvas.toBlob trả null
  const outUrl = canvas.toDataURL('image/jpeg', quality);
  const bin = atob(outUrl.split(',')[1] || '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const fbBlob = new Blob([bytes], { type: 'image/jpeg' });
  return {
    blob: fbBlob,
    mimeType: 'image/jpeg',
    width,
    height,
    origBytes,
    compBytes: fbBlob.size,
    previewUrl: URL.createObjectURL(fbBlob),
  };
}

/* ========================================================================
   3. SHEET CHỤP / CHỌN ẢNH BỮA ĂN (2 CHẾ ĐỘ: CHỈ LƯU ẢNH / LƯU ẢNH + MACRO)
   ======================================================================== */

export function openMealPhotoSheet({
  sheet,
  state,
  db,
  uid,
  defaultMealId = null,
  defaultDate = null,
  toast,
  onSaved,
}) {
  let meal = defaultMealId || suggestMealByHour();
  let date = defaultDate || state.n?.date || state.today || L.toISODate();
  let saveMode = 'photo_only'; // 'photo_only' | 'with_macro'
  let picked = null; // { blob, width, height, origBytes, compBytes, previewUrl }
  let note = '';
  let manualName = '';
  let manualKcal = '';
  let manualP = '';
  let manualC = '';
  let manualF = '';
  let foodQuery = '';
  let pickedFoods = []; // [{ food, grams, macros }]

  const cleanupPreview = () => {
    if (picked?.previewUrl) {
      try {
        URL.revokeObjectURL(picked.previewUrl);
      } catch { /* ignore */ }
    }
  };

  const sumPickedFoods = () =>
    pickedFoods.reduce(
      (a, x) => ({
        kcal: a.kcal + x.macros.kcal,
        p: a.p + x.macros.p,
        c: a.c + x.macros.c,
        f: a.f + x.macros.f,
        fiber: a.fiber + x.macros.fiber,
      }),
      { kcal: 0, p: 0, c: 0, f: 0, fiber: 0 },
    );

  const renderFoodSearchResults = () => {
    const q = foodQuery.trim();
    const list = q ? L.searchVietnameseFoods(state.foods || [], q).slice(0, 8) : [];
    if (!q) return '';
    if (!list.length) return `<div class="hint" style="margin:6px 0">Không tìm thấy món "${esc(q)}".</div>`;
    return `<div class="photo-food-results">
      ${list
        .map(
          (f) => `<button type="button" class="photo-food-item" data-mp="add-food" data-fid="${esc(f.id)}">
            <span><strong>${esc(f.name)}</strong><small>${f.unit === 'serving' ? '1 phần' : '100g'} · ${fmt(f.kcal, 0)} kcal · P${fmt(f.p, 0)} C${fmt(f.c, 0)} F${fmt(f.f, 0)}</small></span>
            <span class="chip active">+ Chọn</span>
          </button>`,
        )
        .join('')}
    </div>`;
  };

  const renderPickedFoodsHtml = () => {
    if (!pickedFoods.length) return '';
    const sum = sumPickedFoods();
    return `<div class="card inset" style="padding:10px;margin-top:8px">
      <div class="row-between" style="margin-bottom:6px">
        <strong class="small">Món đã chọn từ thư viện (${pickedFoods.length})</strong>
        <span class="small" style="color:var(--accent-soft)"><b>${fmt(sum.kcal, 0)}</b> kcal · P${fmt(sum.p, 0)} C${fmt(sum.c, 0)} F${fmt(sum.f, 0)}</span>
      </div>
      <div class="stack" style="gap:6px">
        ${pickedFoods
          .map(
            (x, idx) => `<div class="photo-picked-row">
              <span class="photo-picked-name">${esc(x.food.name)}</span>
              <input class="input photo-picked-g" data-mp-g="${idx}" inputmode="decimal" value="${inVal(x.grams)}" aria-label="Khối lượng">
              <span class="muted small">${x.food.unit === 'serving' ? 'phần' : 'g'}</span>
              <button type="button" class="icon-btn" data-mp="rm-food" data-idx="${idx}" aria-label="Xóa món">${icon('close', 'sm')}</button>
            </div>`,
          )
          .join('')}
      </div>
    </div>`;
  };

  const renderBody = () => {
    if (!picked) {
      return `
        <input type="file" id="mp-input-camera" accept="image/*" capture="environment" hidden>
        <input type="file" id="mp-input-gallery" accept="image/*" hidden>
        <div class="ai-status-bar offline">
          <span class="ai-dot"></span>
          <span>100% Offline · Ảnh tự nén (tối đa 1024px · JPEG 72%) và lưu an toàn trong <b>IndexedDB</b> (không tốn bộ nhớ localStorage).</span>
        </div>
        <div class="photo-pick-grid">
          <button type="button" class="btn primary lg block" data-mp="pick-camera" id="btn-mp-camera">${icon('camera')} Chụp ảnh bữa ăn</button>
          <button type="button" class="btn block" data-mp="pick-gallery" id="btn-mp-gallery">${icon('image')} Chọn từ thư viện ảnh</button>
        </div>
        <p class="hint" style="margin-top:10px;text-align:center">
          Bạn có thể <b>chỉ lưu ảnh để nhớ</b> hoặc nhìn ảnh để <b>tự nhập Macro / chọn nhanh từ ${state.foods?.length || 324} món</b>.
        </p>`;
    }

    return `
      <input type="file" id="mp-input-camera" accept="image/*" capture="environment" hidden>
      <input type="file" id="mp-input-gallery" accept="image/*" hidden>
      <div class="photo-preview-card">
        <img src="${picked.previewUrl}" alt="Ảnh bữa ăn đã nén">
        <div class="photo-meta">
          <span>${picked.width}×${picked.height}px · Đã nén ${Math.max(1, Math.round(picked.compBytes / 1024))} KB</span>
          <div style="display:flex;gap:6px">
            <button type="button" class="chip" data-mp="pick-camera">Chụp lại</button>
            <button type="button" class="chip" data-mp="pick-gallery">Đổi ảnh</button>
          </div>
        </div>
      </div>

      <div class="stack" style="margin-top:12px">
        <div class="form-grid">
          <label class="field">
            <span>Ngày bữa ăn</span>
            <input type="date" id="mp-date" value="${esc(date)}">
          </label>
          <label class="field">
            <span>Ghi chú món (tùy chọn)</span>
            <input id="mp-note" value="${esc(note)}" placeholder="vd: cơm gà ít da, phở tái…" autocomplete="off">
          </label>
        </div>

        <div class="field">
          <span>Chọn bữa ăn (tự gợi ý theo giờ)</span>
          <div class="seg seg-4">${MEAL_SLOTS.map((m) => `<button type="button" data-mp="meal" data-v="${m.id}" aria-pressed="${m.id === meal}">${m.short}</button>`).join('')}</div>
        </div>

        <div class="field">
          <span>Cách lưu bữa ăn này</span>
          <div class="seg">
            <button type="button" data-mp="mode" data-v="photo_only" aria-pressed="${saveMode === 'photo_only'}">Chỉ lưu ảnh để nhớ</button>
            <button type="button" data-mp="mode" data-v="with_macro" aria-pressed="${saveMode === 'with_macro'}">Lưu ảnh + Macro</button>
          </div>
        </div>

        <div id="mp-macro-panel" ${saveMode !== 'with_macro' ? 'hidden' : ''}>
          <div class="stack" style="gap:10px;margin-top:4px">
            <div class="field">
              <span>Chọn nhanh từ thư viện ${state.foods?.length || 324} món (cộng dồn)</span>
              <div class="search-box">${icon('search')}<input class="input" type="search" id="mp-food-search" value="${esc(foodQuery)}" placeholder="Tìm: ức gà, cơm trắng, trứng, phở…" autocomplete="off"></div>
              <div id="mp-food-results">${renderFoodSearchResults()}</div>
              <div id="mp-picked-foods">${renderPickedFoodsHtml()}</div>
            </div>

            <div class="divider-label"><span>Hoặc tự nhập nhanh Macro theo ảnh</span></div>
            <div class="form-grid">
              <label class="field"><span>Tên món</span><input id="mp-mname" value="${esc(manualName)}" placeholder="vd: Cơm tấm sườn trứng" autocomplete="off"></label>
              <label class="field"><span>Calo (kcal)</span><input id="mp-mkcal" inputmode="numeric" value="${esc(manualKcal)}" placeholder="0" autocomplete="off"></label>
            </div>
            <div class="form-grid three">
              <label class="field"><span>Đạm (g)</span><input id="mp-mp" inputmode="decimal" value="${esc(manualP)}" placeholder="0" autocomplete="off"></label>
              <label class="field"><span>Carb (g)</span><input id="mp-mc" inputmode="decimal" value="${esc(manualC)}" placeholder="0" autocomplete="off"></label>
              <label class="field"><span>Fat (g)</span><input id="mp-mf" inputmode="decimal" value="${esc(manualF)}" placeholder="0" autocomplete="off"></label>
            </div>
          </div>
        </div>

        <div class="sheet-actions" style="margin-top:6px">
          <button type="button" class="btn" data-mp="cancel">Huỷ</button>
          <button type="button" class="btn primary" data-mp="save" id="btn-mp-save">
            ${saveMode === 'photo_only' ? 'Lưu ảnh vào nhật ký' : 'Lưu ảnh & Macro'}
          </button>
        </div>
      </div>`;
  };

  sheet.open({
    title: 'Chụp / Chọn ảnh bữa ăn',
    body: renderBody(),
    onMount(body) {
      const readFields = () => {
        const dEl = body.querySelector('#mp-date');
        const nEl = body.querySelector('#mp-note');
        if (dEl?.value) date = dEl.value;
        if (nEl) note = nEl.value;
        const mn = body.querySelector('#mp-mname');
        const mk = body.querySelector('#mp-mkcal');
        const mp = body.querySelector('#mp-mp');
        const mc = body.querySelector('#mp-mc');
        const mf = body.querySelector('#mp-mf');
        if (mn) manualName = mn.value;
        if (mk) manualKcal = mk.value;
        if (mp) manualP = mp.value;
        if (mc) manualC = mc.value;
        if (mf) manualF = mf.value;
      };

      const onFile = async (file) => {
        if (!file) return;
        try {
          const next = await compressPhotoToBlob(file, { maxWidth: 1024, quality: 0.72 });
          cleanupPreview();
          picked = next;
          rerender();
        } catch (err) {
          toast(err?.message || 'Không đọc được ảnh đã chọn', 'error');
        }
      };

      const bindInputs = () => {
        body.querySelector('#mp-input-camera')?.addEventListener('change', (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          onFile(f);
        });
        body.querySelector('#mp-input-gallery')?.addEventListener('change', (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          onFile(f);
        });
        body.querySelector('#mp-food-search')?.addEventListener('input', (e) => {
          foodQuery = e.target.value;
          const box = body.querySelector('#mp-food-results');
          if (box) box.innerHTML = renderFoodSearchResults();
        });
        for (const id of ['#mp-mp', '#mp-mc', '#mp-mf']) {
          body.querySelector(id)?.addEventListener('input', () => {
            const p = L.num(body.querySelector('#mp-mp')?.value);
            const c = L.num(body.querySelector('#mp-mc')?.value);
            const f = L.num(body.querySelector('#mp-mf')?.value);
            const kEl = body.querySelector('#mp-mkcal');
            if (kEl && (p || c || f)) kEl.value = String(L.kcalFromMacros(p, c, f));
          });
        }
        body.querySelectorAll('[data-mp-g]').forEach((inp) => {
          inp.addEventListener('change', () => {
            const idx = Number(inp.dataset.mpG);
            const g = L.parseNum(inp.value);
            if (pickedFoods[idx] && g && g > 0) {
              pickedFoods[idx].grams = g;
              pickedFoods[idx].macros = L.calcFoodMacros(pickedFoods[idx].food, g);
              const box = body.querySelector('#mp-picked-foods');
              if (box) {
                box.innerHTML = renderPickedFoodsHtml();
                bindInputs();
              }
            }
          });
        });
      };

      const rerender = () => {
        body.innerHTML = renderBody();
        bindInputs();
      };

      bindInputs();

      body.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-mp]');
        if (!b) return;
        const a = b.dataset.mp;
        readFields();

        if (a === 'pick-camera') {
          body.querySelector('#mp-input-camera')?.click();
        } else if (a === 'pick-gallery') {
          body.querySelector('#mp-input-gallery')?.click();
        } else if (a === 'meal') {
          meal = b.dataset.v;
          body.querySelectorAll('[data-mp="meal"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        } else if (a === 'mode') {
          saveMode = b.dataset.v;
          body.querySelectorAll('[data-mp="mode"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          const panel = body.querySelector('#mp-macro-panel');
          if (panel) panel.hidden = saveMode !== 'with_macro';
          const saveBtn = body.querySelector('#btn-mp-save');
          if (saveBtn) saveBtn.textContent = saveMode === 'photo_only' ? 'Lưu ảnh vào nhật ký' : 'Lưu ảnh & Macro';
        } else if (a === 'add-food') {
          const food = (state.foods || []).find((f) => f.id === b.dataset.fid);
          if (!food) return;
          const defG = food.unit === 'serving' ? 1 : food.serving?.g || 100;
          pickedFoods.push({ food, grams: defG, macros: L.calcFoodMacros(food, defG) });
          foodQuery = '';
          const sInp = body.querySelector('#mp-food-search');
          if (sInp) sInp.value = '';
          const resBox = body.querySelector('#mp-food-results');
          if (resBox) resBox.innerHTML = '';
          const pkBox = body.querySelector('#mp-picked-foods');
          if (pkBox) pkBox.innerHTML = renderPickedFoodsHtml();
          bindInputs();
        } else if (a === 'rm-food') {
          pickedFoods.splice(Number(b.dataset.idx), 1);
          const pkBox = body.querySelector('#mp-picked-foods');
          if (pkBox) pkBox.innerHTML = renderPickedFoodsHtml();
          bindInputs();
        } else if (a === 'cancel') {
          cleanupPreview();
          sheet.close();
        } else if (a === 'save') {
          if (!picked?.blob) {
            toast('Hãy chụp hoặc chọn một ảnh trước', 'error');
            return;
          }
          const linkedLogIds = [];
          let totalMacro = { kcal: 0, p: 0, c: 0, f: 0 };

          if (saveMode === 'with_macro') {
            for (const item of pickedFoods) {
              const logId = uid('fl');
              linkedLogIds.push(logId);
              totalMacro.kcal += item.macros.kcal;
              totalMacro.p += item.macros.p;
              totalMacro.c += item.macros.c;
              totalMacro.f += item.macros.f;
              await db.put('foodLogs', {
                id: logId,
                date,
                meal,
                foodId: item.food.id,
                name: item.food.name,
                grams: item.grams,
                unit: item.food.unit || '100g',
                ...item.macros,
                createdAt: Date.now(),
              });
            }
            const mk = L.num(manualKcal);
            const mp = L.num(manualP);
            const mc = L.num(manualC);
            const mf = L.num(manualF);
            const kcalFinal = mk > 0 ? Math.round(mk) : L.kcalFromMacros(mp, mc, mf);
            if (kcalFinal > 0 || mp > 0 || mc > 0 || mf > 0) {
              const logId = uid('fl');
              linkedLogIds.push(logId);
              totalMacro.kcal += kcalFinal;
              totalMacro.p += mp;
              totalMacro.c += mc;
              totalMacro.f += mf;
              await db.put('foodLogs', {
                id: logId,
                date,
                meal,
                foodId: null,
                name: manualName.trim() || note.trim() || 'Món ăn theo ảnh',
                grams: 1,
                unit: 'serving',
                kcal: kcalFinal,
                p: L.round(mp, 1),
                c: L.round(mc, 1),
                f: L.round(mf, 1),
                fiber: 0,
                createdAt: Date.now(),
              });
            }
          }

          const photoRec = {
            id: uid('ph'),
            date,
            meal,
            note: note.trim(),
            blob: picked.blob,
            mimeType: picked.mimeType,
            width: picked.width,
            height: picked.height,
            sizeBytes: picked.compBytes,
            macro:
              totalMacro.kcal > 0
                ? {
                    kcal: Math.round(totalMacro.kcal),
                    p: L.round(totalMacro.p, 1),
                    c: L.round(totalMacro.c, 1),
                    f: L.round(totalMacro.f, 1),
                  }
                : null,
            linkedLogIds,
            createdAt: Date.now(),
          };
          await db.put('mealPhotos', photoRec);
          cleanupPreview();
          sheet.close();
          toast(
            saveMode === 'with_macro' && linkedLogIds.length
              ? 'Đã lưu ảnh bữa ăn & ghi Macro vào nhật ký'
              : 'Đã lưu ảnh bữa ăn vào nhật ký (IndexedDB)',
            'success',
          );
          onSaved?.(date);
        }
      });
    },
  });
}

/* ========================================================================
   4. XEM PHÓNG TO / CHỈNH SỬA / XÓA ẢNH BỮA ĂN (Photo Viewer Sheet)
   ======================================================================== */

export function openPhotoViewerSheet({ sheet, photo, db, toast, onChanged, onBack }) {
  if (!photo) return;
  let meal = photo.meal || 'lunch';
  let date = photo.date || L.toISODate();
  let note = photo.note || '';
  let kcal = photo.macro?.kcal ?? '';
  let p = photo.macro?.p ?? '';
  let c = photo.macro?.c ?? '';
  let f = photo.macro?.f ?? '';

  const imgUrl = getPhotoUrl(photo);
  const mealLabel = MEAL_SLOTS.find((m) => m.id === meal)?.label || 'Bữa ăn';

  sheet.open({
    title: `${mealLabel} · ${L.fmtDateShort(date)}`,
    body: `
      ${onBack ? `<button type="button" class="chip" data-pv="back" style="margin-bottom:10px">← Quay lại Lịch bữa ăn</button>` : ''}
      <div class="photo-lightbox-wrap">
        <img src="${imgUrl}" alt="${esc(note || mealLabel)}" class="photo-lightbox-img">
      </div>
      <div class="photo-meta" style="margin:8px 0 12px">
        <span>${photo.width || '?'}×${photo.height || '?'}px · ${Math.max(1, Math.round((photo.sizeBytes || photo.blob?.size || 0) / 1024))} KB</span>
        ${photo.macro ? `<span class="ai-pill online">${fmt(photo.macro.kcal, 0)} kcal · P${fmt(photo.macro.p, 0)} C${fmt(photo.macro.c, 0)} F${fmt(photo.macro.f, 0)}</span>` : '<span class="ai-pill offline">Ảnh lưu kỷ niệm</span>'}
      </div>

      <div class="stack">
        <div class="form-grid">
          <label class="field"><span>Ngày</span><input type="date" id="pv-date" value="${esc(date)}"></label>
          <label class="field"><span>Ghi chú món ăn</span><input id="pv-note" value="${esc(note)}" placeholder="Thêm ghi chú…" autocomplete="off"></label>
        </div>
        <div class="field">
          <span>Bữa ăn</span>
          <div class="seg seg-4">${MEAL_SLOTS.map((m) => `<button type="button" data-pv="meal" data-v="${m.id}" aria-pressed="${m.id === meal}">${m.short}</button>`).join('')}</div>
        </div>
        <div class="form-grid" style="grid-template-columns:repeat(4,1fr)">
          <label class="field"><span>Kcal</span><input id="pv-kcal" inputmode="numeric" value="${inVal(kcal)}" placeholder="–" autocomplete="off"></label>
          <label class="field"><span>Đạm</span><input id="pv-p" inputmode="decimal" value="${inVal(p)}" placeholder="–" autocomplete="off"></label>
          <label class="field"><span>Carb</span><input id="pv-c" inputmode="decimal" value="${inVal(c)}" placeholder="–" autocomplete="off"></label>
          <label class="field"><span>Fat</span><input id="pv-f" inputmode="decimal" value="${inVal(f)}" placeholder="–" autocomplete="off"></label>
        </div>
        <div class="sheet-actions" style="margin-top:6px">
          <button type="button" class="btn danger" data-pv="delete" id="btn-pv-delete">Xóa ảnh</button>
          <button type="button" class="btn primary" data-pv="save" id="btn-pv-save">Lưu chỉnh sửa</button>
        </div>
      </div>`,
    onMount(body) {
      body.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-pv]');
        if (!b) return;
        const a = b.dataset.pv;
        if (a === 'back') {
          onBack?.();
        } else if (a === 'meal') {
          meal = b.dataset.v;
          body.querySelectorAll('[data-pv="meal"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        } else if (a === 'save') {
          const nextDate = body.querySelector('#pv-date')?.value || date;
          const nextNote = (body.querySelector('#pv-note')?.value || '').trim();
          const nk = L.parseNum(body.querySelector('#pv-kcal')?.value);
          const np = L.parseNum(body.querySelector('#pv-p')?.value);
          const nc = L.parseNum(body.querySelector('#pv-c')?.value);
          const nf = L.parseNum(body.querySelector('#pv-f')?.value);
          const hasMacro = (nk && nk > 0) || (np && np > 0) || (nc && nc > 0) || (nf && nf > 0);
          const updated = {
            ...photo,
            date: nextDate,
            meal,
            note: nextNote,
            macro: hasMacro
              ? {
                  kcal: Math.round(nk || L.kcalFromMacros(np || 0, nc || 0, nf || 0)),
                  p: L.round(np || 0, 1),
                  c: L.round(nc || 0, 1),
                  f: L.round(nf || 0, 1),
                }
              : null,
          };
          await db.put('mealPhotos', updated);
          toast('Đã cập nhật thông tin ảnh bữa ăn', 'success');
          onChanged?.(nextDate);
          if (onBack) onBack(nextDate);
          else sheet.close();
        } else if (a === 'delete') {
          await db.delete('mealPhotos', photo.id);
          revokePhotoUrl(photo.id);
          toast('Đã xóa ảnh bữa ăn');
          onChanged?.(date);
          if (onBack) onBack(date);
          else sheet.close();
        }
      });
    },
  });
}

/* ========================================================================
   5. MỤC LỊCH BỮA ĂN THEO THÁNG (MEAL CALENDAR — 4 KHU VỰC BỮA ĂN)
   ======================================================================== */

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function isoOf(year, month0, day) {
  return `${year}-${pad2(month0 + 1)}-${pad2(day)}`;
}

export async function openMealCalendarSheet({ sheet, state, db, uid, initialDate = null, toast, onChanged }) {
  const today = state.today || L.toISODate();
  let selectedDate = initialDate || state.n?.date || today;
  const initD = L.parseISODate(selectedDate);
  let viewYear = initD.getFullYear();
  let viewMonth = initD.getMonth(); // 0..11

  let allPhotos = [];
  let allLogs = [];

  const reloadData = async () => {
    const [ph, fl] = await Promise.all([db.getAll('mealPhotos'), db.getAll('foodLogs')]);
    allPhotos = ph.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    allLogs = fl.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  };

  await reloadData();

  const buildCalendarHtml = () => {
    const photoDates = new Set(allPhotos.map((p) => p.date));
    const logDates = new Set(allLogs.map((l) => l.date));
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7; // T2 = 0 .. CN = 6

    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push('<span class="cal-cell empty"></span>');
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = isoOf(viewYear, viewMonth, d);
      const hasPhoto = photoDates.has(iso);
      const hasLog = logDates.has(iso);
      const cls = [
        'cal-cell',
        iso === selectedDate ? 'selected' : '',
        iso === today ? 'today' : '',
        hasPhoto ? 'has-photo' : '',
        hasLog ? 'has-log' : '',
      ]
        .filter(Boolean)
        .join(' ');
      cells.push(`<button type="button" class="${cls}" data-mc="pick-day" data-date="${iso}">
        <span>${d}</span>
        <span class="cal-dots">
          ${hasPhoto ? '<i class="cal-dot photo" title="Có ảnh bữa ăn"></i>' : ''}
          ${hasLog ? '<i class="cal-dot log" title="Có nhật ký macro"></i>' : ''}
        </span>
      </button>`);
    }

    return `
      <div class="cal-card">
        <div class="cal-nav">
          <button type="button" class="icon-btn" data-mc="prev-month" aria-label="Tháng trước">${icon('chev-left')}</button>
          <strong>Tháng ${viewMonth + 1} / ${viewYear}</strong>
          <div style="display:flex;gap:6px;align-items:center">
            <button type="button" class="chip" data-mc="goto-today" id="btn-cal-today">Hôm nay</button>
            <button type="button" class="icon-btn" data-mc="next-month" aria-label="Tháng sau">${icon('chev-right')}</button>
          </div>
        </div>
        <div class="cal-weekdays">${WEEKDAYS.map((w) => `<span>${w}</span>`).join('')}</div>
        <div class="cal-grid" id="meal-cal-grid">${cells.join('')}</div>
        <div class="cal-legend">
          <span><i class="cal-dot photo"></i> Có ảnh món ăn</span>
          <span><i class="cal-dot log"></i> Có nhật ký chữ / macro</span>
        </div>
      </div>`;
  };

  const buildDayDetailHtml = () => {
    const dayPhotos = allPhotos.filter((p) => p.date === selectedDate);
    const dayLogs = allLogs.filter((l) => l.date === selectedDate);
    const tot = L.sumMacros(dayLogs);
    const hasLogMacro = dayLogs.length > 0 && tot.kcal > 0;

    return `
      <div class="cal-day-head">
        <div>
          <div class="review-kicker">Nhật ký ${L.fmtDateLong(selectedDate)}</div>
          ${
            hasLogMacro
              ? `<div class="cal-day-macros"><b>${fmt(tot.kcal, 0)} kcal</b> · P ${fmt(tot.p, 0)}g · C ${fmt(tot.c, 0)}g · F ${fmt(tot.f, 0)}g</div>`
              : `<div class="cal-day-macros muted">${dayPhotos.length ? `${dayPhotos.length} ảnh bữa ăn đã lưu` : 'Chưa có ảnh hoặc món ăn trong ngày này'}</div>`
          }
        </div>
        <button type="button" class="btn primary sm" data-mc="add-photo-day" id="btn-cal-add-photo">${icon('camera', 'sm')} Thêm ảnh</button>
      </div>

      <div class="stack" id="cal-meals-wrap">
        ${MEAL_SLOTS.map((slot) => {
          const mPhotos = dayPhotos.filter((p) => p.meal === slot.id);
          const mLogs = dayLogs.filter((l) => l.meal === slot.id);
          const mTot = L.sumMacros(mLogs);
          return `<section class="cal-meal-sec" data-meal="${slot.id}">
            <div class="cal-meal-head">
              <strong>${slot.label}</strong>
              <span class="muted small">
                ${mLogs.length ? `${fmt(mTot.kcal, 0)} kcal` : ''}${mLogs.length && mPhotos.length ? ' · ' : ''}${mPhotos.length ? `${mPhotos.length} ảnh` : !mLogs.length ? 'Trống' : ''}
              </span>
            </div>
            ${
              mPhotos.length
                ? `<div class="photo-thumb-grid">
                    ${mPhotos
                      .map(
                        (ph) => `<button type="button" class="photo-thumb-card" data-mc="view-photo" data-pid="${esc(ph.id)}">
                          <img src="${getPhotoUrl(ph)}" alt="${esc(ph.note || slot.label)}" loading="lazy">
                          ${ph.note ? `<span class="photo-thumb-cap">${esc(ph.note)}</span>` : ''}
                        </button>`,
                      )
                      .join('')}
                  </div>`
                : ''
            }
            ${
              mLogs.length
                ? `<div class="cal-log-list">
                    ${mLogs
                      .map(
                        (l) => `<div class="cal-log-row">
                          <span>${esc(l.name)} <small class="muted">${fmt(l.grams, l.unit === 'serving' ? 1 : 0)}${l.unit === 'serving' ? ' phần' : 'g'}</small></span>
                          <b>${fmt(l.kcal, 0)} kcal</b>
                        </div>`,
                      )
                      .join('')}
                  </div>`
                : ''
            }
          </section>`;
        }).join('')}
      </div>`;
  };

  const openThisCalendar = () => {
    sheet.open({
      title: 'Lịch bữa ăn & Ảnh',
      body: `<div id="meal-cal-wrap">${buildCalendarHtml()}${buildDayDetailHtml()}</div>`,
      onMount(body) {
        const wrap = body.querySelector('#meal-cal-wrap');
        const rerender = () => {
          wrap.innerHTML = `${buildCalendarHtml()}${buildDayDetailHtml()}`;
        };

        body.addEventListener('click', (e) => {
          const b = e.target.closest('[data-mc]');
          if (!b) return;
          const a = b.dataset.mc;

          if (a === 'prev-month') {
            viewMonth--;
            if (viewMonth < 0) {
              viewMonth = 11;
              viewYear--;
            }
            rerender();
          } else if (a === 'next-month') {
            viewMonth++;
            if (viewMonth > 11) {
              viewMonth = 0;
              viewYear++;
            }
            rerender();
          } else if (a === 'goto-today') {
            selectedDate = today;
            const d = L.parseISODate(today);
            viewYear = d.getFullYear();
            viewMonth = d.getMonth();
            rerender();
          } else if (a === 'pick-day') {
            selectedDate = b.dataset.date;
            rerender();
          } else if (a === 'add-photo-day') {
            openMealPhotoSheet({
              sheet,
              state,
              db,
              uid,
              defaultDate: selectedDate,
              toast,
              onSaved: async (savedDate) => {
                selectedDate = savedDate || selectedDate;
                await reloadData();
                onChanged?.(selectedDate);
                openThisCalendar();
              },
            });
          } else if (a === 'view-photo') {
            const ph = allPhotos.find((x) => x.id === b.dataset.pid);
            if (!ph) return;
            openPhotoViewerSheet({
              sheet,
              photo: ph,
              db,
              toast,
              onChanged: (d) => onChanged?.(d),
              onBack: async (d) => {
                if (d) selectedDate = d;
                await reloadData();
                openThisCalendar();
              },
            });
          }
        });
      },
    });
  };

  openThisCalendar();
}
