// nutrition_tools.js — Giao diện Obsidian Pro cho 3 tiện ích dinh dưỡng 1 chạm:
// 1. Thư viện Bữa ăn ruột (Meal Presets) — lưu bữa hôm nay thành bữa ruột, tạo mới, thêm 1 chạm
// 2. Quy đổi thực phẩm Sống ↔ Chín 1 chạm (vd 100g thịt lợn chín/sống → ức gà/đùi gà sống/chín)
// 3. Gợi ý món & combo bù Macro còn thiếu cuối ngày

import * as L from './logic.js';
import { getRawCookedMeta } from './data_extended.js';
import { rankByQuery } from './exercise_ui.js';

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

function findFood(foods, idOrName) {
  return (
    foods.find((f) => f.id === idOrName) ||
    foods.find((f) => norm(f.name) === norm(idOrName)) ||
    foods.find((f) => norm(f.name).includes(norm(idOrName))) ||
    null
  );
}

/* ========================================================================
   1. THƯ VIỆN BỮA ĂN RUỘT (MEAL PRESETS)
   ======================================================================== */

export function openMealPresetsSheet({ sheet, state, db, uid, persistSettings, defaultMealId = 'lunch', toast, onSaved }) {
  let meal = defaultMealId;
  let creating = false;
  let draftName = '';
  let draftItems = [];
  let foodSearch = '';

  const presets = () => (Array.isArray(state.settings.mealPresets) ? state.settings.mealPresets : []);

  const calcPresetSummary = (p) => {
    const resolved = (p.items || [])
      .map((it) => {
        const f = findFood(state.foods, it.foodId || it.name);
        if (!f) return null;
        return { ...it, food: f, macros: L.calcFoodMacros(f, it.grams) };
      })
      .filter(Boolean);
    const tot = L.sumMacros(resolved.map((x) => x.macros));
    return { resolved, tot };
  };

  const renderList = () => {
    const list = presets();
    return `
      <div class="field" style="margin-bottom:12px">
        <span>Thêm vào bữa</span>
        <div class="seg">${MEALS.map((m) => `<button type="button" data-sa="meal" data-v="${m.id}" aria-pressed="${m.id === meal}">${m.label}</button>`).join('')}</div>
      </div>
      <div class="stack">
        ${list.length
          ? list.map((p) => {
              const { resolved, tot } = calcPresetSummary(p);
              const desc = resolved.map((x) => `${fmt(x.grams, x.food.unit === 'serving' ? 1 : 0)}${x.food.unit === 'serving' ? ' phần' : 'g'} ${x.food.name}`).join(' + ');
              return `<article class="preset-card">
                <div class="preset-top">
                  <div>
                    <strong class="preset-name">${esc(p.name)}</strong>
                    ${p.tag ? `<span class="pb-tag" style="margin-left:6px">${esc(p.tag)}</span>` : ''}
                  </div>
                  <button type="button" class="icon-btn plain danger" data-sa="del-preset" data-id="${esc(p.id)}" aria-label="Xoá bữa ruột">${icon('trash', 'sm')}</button>
                </div>
                <p class="preset-items">${esc(desc || 'Chưa có món')}</p>
                <div class="preset-foot">
                  <span class="preset-macro"><b>${fmt(tot.kcal, 0)} kcal</b> · P ${fmt(tot.p, 0)} · C ${fmt(tot.c, 0)} · F ${fmt(tot.f, 0)}</span>
                  <button type="button" class="btn sm primary" data-sa="apply-preset" data-id="${esc(p.id)}">${icon('plus', 'sm')} Thêm</button>
                </div>
              </article>`;
            }).join('')
          : `<div class="list-empty">Chưa có bữa ăn ruột nào. Bấm nút bên dưới để tạo hoặc lưu từ bữa ăn hôm nay.</div>`}
      </div>
      <button type="button" class="btn block" style="margin-top:14px" data-sa="open-create" id="btn-new-preset">${icon('plus', 'sm')} Tạo bữa ăn ruột mới</button>`;
  };

  const renderCreateFoodItems = (q) => {
    const filtered = (q.trim() ? rankByQuery(state.foods, q, (f) => f.name, (f) => f.cat || '') : state.foods).slice(0, 24);
    if (!filtered.length) return `<div class="list-empty">Không tìm thấy món phù hợp.</div>`;
    return filtered.map((f) => `<button type="button" class="list-item" data-sa="add-draft" data-fid="${esc(f.id)}">
      <div class="nm"><strong>${esc(f.name)}</strong><small>${f.unit === 'serving' ? '1 phần' : '100g'} · P ${fmt(f.p)} · C ${fmt(f.c)} · F ${fmt(f.f)}</small></div>
      <span class="kc">+ Thêm</span></button>`).join('');
  };

  const renderCreate = () => {
    const draftTot = L.sumMacros(draftItems.map((it) => L.calcFoodMacros(it.food, it.grams)));

    return `
      <div class="stack">
        <label class="field">
          <span>Tên bữa ăn ruột</span>
          <input id="mp-name" value="${esc(draftName)}" placeholder="vd: Trưa Cut ức gà + khoai" autocomplete="off">
        </label>
        <div class="preset-draft-box">
          <div class="preset-top">
            <strong style="font-size:13.5px">Món trong bữa (${draftItems.length})</strong>
            <span class="muted small"><b>${fmt(draftTot.kcal, 0)} kcal</b> · P ${fmt(draftTot.p, 0)} · C ${fmt(draftTot.c, 0)} · F ${fmt(draftTot.f, 0)}</span>
          </div>
          ${draftItems.length
            ? `<ul class="rows" style="margin-top:8px">${draftItems.map((it, idx) => `<li>
                <div class="nm"><strong>${esc(it.food.name)}</strong><small>${fmt(it.grams, it.food.unit === 'serving' ? 1 : 0)} ${it.food.unit === 'serving' ? 'phần' : 'g'}</small></div>
                <input class="preset-g-inp" data-draft-g="${idx}" inputmode="decimal" value="${inVal(it.grams)}" aria-label="Số lượng">
                <button type="button" class="icon-btn plain danger" data-sa="rm-draft" data-idx="${idx}" aria-label="Bỏ món">${icon('trash', 'sm')}</button>
              </li>`).join('')}</ul>`
            : `<p class="muted small" style="margin:6px 0 0">Chọn các món bên dưới để ghép thành bữa ruột.</p>`}
        </div>
        <div class="search-box">${icon('search')}<input class="input" type="search" id="mp-food-search" value="${esc(foodSearch)}" placeholder="Tìm trong ${state.foods.length} món để thêm vào combo…" autocomplete="off" enterkeyhint="search"></div>
        <div class="list sheet-scroll-list" id="mp-food-list" style="min-height:180px;max-height:220px">${renderCreateFoodItems(foodSearch)}</div>
        <div class="sheet-actions">
          <button type="button" class="btn" data-sa="cancel-create">Quay lại</button>
          <button type="button" class="btn primary" data-sa="save-preset" id="btn-save-preset">Lưu bữa ruột</button>
        </div>
      </div>`;
  };

  sheet.open({
    title: 'Thư viện bữa ăn ruột',
    tall: true,
    body: renderList(),
    onMount(body) {
      const rerender = () => {
        body.innerHTML = creating ? renderCreate() : renderList();
        if (creating) {
          body.querySelector('#mp-name')?.addEventListener('input', (e) => { draftName = e.target.value; });
          const sInp = body.querySelector('#mp-food-search');
          const listEl = body.querySelector('#mp-food-list');
          sInp?.addEventListener('input', (e) => {
            foodSearch = e.target.value;
            if (listEl) {
              listEl.innerHTML = renderCreateFoodItems(foodSearch);
              listEl.scrollTop = 0;
            }
          });
          body.querySelectorAll('[data-draft-g]').forEach((inp) => {
            inp.addEventListener('change', () => {
              const i = Number(inp.dataset.draftG);
              const v = L.parseNum(inp.value);
              if (v > 0 && draftItems[i]) { draftItems[i].grams = v; rerender(); }
            });
          });
        }
      };

      body.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        const a = b.dataset.sa;

        if (a === 'meal') {
          meal = b.dataset.v;
          body.querySelectorAll('[data-sa="meal"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        } else if (a === 'apply-preset') {
          const p = presets().find((x) => x.id === b.dataset.id);
          if (!p) return;
          const { resolved, tot } = calcPresetSummary(p);
          if (!resolved.length) { toast('Bữa ăn ruột không còn món hợp lệ', 'error'); return; }
          const now = Date.now();
          for (let i = 0; i < resolved.length; i++) {
            const r = resolved[i];
            await db.put('foodLogs', {
              id: uid('log'),
              date: state.n.date,
              meal,
              foodId: r.food.id,
              name: r.food.name,
              unit: r.food.unit || '100g',
              grams: L.round(r.grams, 1),
              ...r.macros,
              createdAt: now + i,
            });
          }
          sheet.close();
          onSaved?.();
          toast(`Đã thêm "${p.name}" (+${fmt(tot.kcal, 0)} kcal)`, 'success');
        } else if (a === 'del-preset') {
          if (!confirm('Xoá bữa ăn ruột này?')) return;
          state.settings.mealPresets = presets().filter((x) => x.id !== b.dataset.id);
          persistSettings();
          rerender();
          toast('Đã xoá bữa ăn ruột');
        } else if (a === 'open-create') {
          creating = true;
          draftName = '';
          draftItems = [];
          foodSearch = '';
          rerender();
        } else if (a === 'cancel-create') {
          creating = false;
          rerender();
        } else if (a === 'add-draft') {
          const f = findFood(state.foods, b.dataset.fid);
          if (!f) return;
          const defG = f.serving?.g || (f.unit === 'serving' ? 1 : 100);
          draftItems.push({ food: f, grams: defG });
          rerender();
        } else if (a === 'rm-draft') {
          draftItems.splice(Number(b.dataset.idx), 1);
          rerender();
        } else if (a === 'save-preset') {
          const nm = draftName.trim();
          if (!nm) { toast('Nhập tên bữa ăn ruột', 'error'); body.querySelector('#mp-name')?.focus(); return; }
          if (!draftItems.length) { toast('Thêm ít nhất 1 món vào bữa ruột', 'error'); return; }
          const rec = {
            id: uid('mp'),
            name: nm,
            tag: 'Của tôi',
            defaultMeal: meal,
            items: draftItems.map((it) => ({
              foodId: it.food.id,
              name: it.food.name,
              grams: L.round(it.grams, 1),
              unit: it.food.unit || '100g',
            })),
          };
          state.settings.mealPresets = [rec, ...presets()];
          persistSettings();
          creating = false;
          rerender();
          toast(`Đã lưu bữa ruột "${nm}"`, 'success');
        }
      });
    },
  });
}

/* ========================================================================
   2. QUY ĐỔI THỰC PHẨM SỐNG ↔ CHÍN 1 CHẠM
   ======================================================================== */

const QUICK_SWAP_FOODS = [
  { label: 'Thăn lợn', q: 'Thăn lợn nạc' },
  { label: 'Ba chỉ', q: 'Ba chỉ' },
  { label: 'Ức gà', q: 'Ức gà thịt' },
  { label: 'Đùi gà', q: 'Đùi gà thịt' },
  { label: 'Thăn bò', q: 'Thịt thăn bò(nạc)' },
  { label: 'Cá hồi', q: 'Cá hồi file' },
  { label: 'Cá rô phi', q: 'Cá rô phi' },
  { label: 'Tôm sú', q: 'Tôm sú bóc vỏ' },
  { label: 'Trứng luộc', q: 'Trứng gà luộc' },
  { label: 'Đậu phụ', q: 'Đậu phụ trắng' },
  { label: 'Cơm trắng', q: 'Cơm trắng' },
  { label: 'Khoai lang', q: 'Khoai lang' },
  { label: 'Yến mạch', q: 'Yến mạch' },
];

export function openRawCookedSwapSheet({ sheet, state, db, uid, defaultMealId = 'lunch', toast, onSaved }) {
  const gramFoods = state.foods.filter((f) => f.unit !== 'serving');
  let srcFood = findFood(gramFoods, 'Thăn lợn nạc') || gramFoods[0];
  let tgtFood = findFood(gramFoods, 'Ức gà thịt') || gramFoods[1] || gramFoods[0];
  let srcState = 'cooked'; // Cho thấy ngay ví dụ: 100g thịt lợn chín → ức gà sống/chín
  let tgtState = 'raw';
  let srcGrams = 100;
  let matchBy = 'protein'; // 'protein' | 'kcal' | 'carb'
  let meal = defaultMealId;
  let pickingFor = null; // null | 'src' | 'tgt'
  let pickerSearch = '';

  const renderPickerItems = (q) => {
    const list = (q.trim() ? rankByQuery(gramFoods, q, (f) => f.name, (f) => f.cat || '') : gramFoods).slice(0, 45);
    if (!list.length) return `<div class="list-empty">Không tìm thấy thực phẩm phù hợp.</div>`;
    return list.map((f) => {
      const meta = getRawCookedMeta(f);
      return `<button type="button" class="list-item" data-sa="pick-food" data-fid="${esc(f.id)}">
        <div class="nm"><strong>${esc(f.name)}</strong><small>${esc(f.cat)} · ${meta.baseState === 'cooked' ? 'Chuẩn chín' : 'Chuẩn sống'} (×${meta.yield}) · P ${fmt(f.p)} · C ${fmt(f.c)} · F ${fmt(f.f)}</small></div>
        <span class="kc">${fmt(f.kcal, 0)} kcal</span></button>`;
    }).join('');
  };

  const renderPicker = () => `
      <div class="search-box" style="margin-bottom:10px">${icon('search')}<input class="input" type="search" id="rc-search" value="${esc(pickerSearch)}" placeholder="Tìm trong ${gramFoods.length} thực phẩm (thịt lợn, gà, bò, cá, cơm…)" autocomplete="off" enterkeyhint="search"></div>
      <div class="chip-row" style="margin-bottom:12px">
        ${QUICK_SWAP_FOODS.map((qf) => `<button type="button" class="chip" data-sa="pick-quick" data-q="${esc(qf.q)}">${esc(qf.label)}</button>`).join('')}
      </div>
      <div class="list sheet-scroll-list" id="rc-pick-list" style="min-height:240px;max-height:360px">${renderPickerItems(pickerSearch)}</div>
      <button type="button" class="btn block" style="margin-top:12px" data-sa="close-pick">Quay lại bảng quy đổi</button>`;

  const renderConverter = () => {
    const srcMeta = getRawCookedMeta(srcFood);
    const tgtMeta = getRawCookedMeta(tgtFood);
    const res = L.convertFoodRawCooked({
      sourceFood: srcFood,
      sourceGrams: srcGrams,
      sourceState: srcState,
      targetFood: tgtFood,
      targetState: tgtState,
      matchBy,
      sourceMeta: srcMeta,
      targetMeta: tgtMeta,
    });

    const tgtLabelState = tgtState === 'raw' ? 'Sống' : 'Chín';
    const altLabelState = tgtState === 'raw' ? 'Chín' : 'Sống';
    const altGrams = res.ok ? (tgtState === 'raw' ? res.target.cookedGrams : res.target.rawGrams) : 0;

    return `
      <div class="stack">
        <!-- MÓN NGUỒN -->
        <div class="rc-box">
          <div class="rc-box-head">
            <span class="rc-step">1. Món muốn đổi (Nguồn)</span>
            <div class="seg sm" role="group">
              <button type="button" data-sa="src-state" data-v="raw" aria-pressed="${srcState === 'raw'}">Sống</button>
              <button type="button" data-sa="src-state" data-v="cooked" aria-pressed="${srcState === 'cooked'}">Chín</button>
            </div>
          </div>
          <button type="button" class="rc-food-btn" data-sa="open-pick" data-which="src" id="rc-src-btn">
            <div><strong>${esc(srcFood.name)}</strong><small>${esc(srcMeta.note || srcFood.cat)}</small></div>
            <span>Đổi món ▾</span>
          </button>
          <div class="rc-grams-row">
            <label class="field" style="flex:1"><span>Khối lượng (${srcState === 'raw' ? 'Sống' : 'Chín'} · g)</span><input id="rc-grams" inputmode="decimal" value="${inVal(srcGrams)}" autocomplete="off"></label>
            <div class="chip-row" style="align-self:end">
              ${[100, 150, 200].map((g) => `<button type="button" class="chip" data-sa="src-g" data-g="${g}">${g}g</button>`).join('')}
            </div>
          </div>
          ${res.ok ? `<p class="hint" style="margin:6px 0 0">Tương đương: <b>${fmt(res.source.rawGrams, 0)}g sống</b> ≈ <b>${fmt(res.source.cookedGrams, 0)}g chín</b> · ${fmt(res.source.kcal, 0)} kcal (P ${fmt(res.source.p)} · C ${fmt(res.source.c)} · F ${fmt(res.source.f)})</p>` : ''}
        </div>

        <!-- TIÊU CHÍ + ĐẢO CHIỀU -->
        <div class="rc-mid-row">
          <div class="seg" style="flex:1" role="group">
            <button type="button" data-sa="match-by" data-v="protein" aria-pressed="${matchBy === 'protein'}">Theo Đạm</button>
            <button type="button" data-sa="match-by" data-v="kcal" aria-pressed="${matchBy === 'kcal'}">Theo Calo</button>
            <button type="button" data-sa="match-by" data-v="carb" aria-pressed="${matchBy === 'carb'}">Theo Carb</button>
          </div>
          <button type="button" class="icon-btn" data-sa="swap-pair" aria-label="Đảo chiều nguồn và đích">${icon('swap')}</button>
        </div>

        <!-- MÓN ĐÍCH -->
        <div class="rc-box">
          <div class="rc-box-head">
            <span class="rc-step">2. Đổi sang món (Đích)</span>
            <div class="seg sm" role="group">
              <button type="button" data-sa="tgt-state" data-v="raw" aria-pressed="${tgtState === 'raw'}">Sống</button>
              <button type="button" data-sa="tgt-state" data-v="cooked" aria-pressed="${tgtState === 'cooked'}">Chín</button>
            </div>
          </div>
          <button type="button" class="rc-food-btn" data-sa="open-pick" data-which="tgt" id="rc-tgt-btn">
            <div><strong>${esc(tgtFood.name)}</strong><small>${esc(tgtMeta.note || tgtFood.cat)}</small></div>
            <span>Đổi món ▾</span>
          </button>
          <div class="chip-row" style="margin-top:8px">
            ${QUICK_SWAP_FOODS.slice(0, 7).map((qf) => `<button type="button" class="chip" data-sa="quick-tgt" data-q="${esc(qf.q)}">${esc(qf.label)}</button>`).join('')}
          </div>
        </div>

        <!-- KẾT QUẢ QUY ĐỔI -->
        ${res.ok
          ? `<div class="rc-result-card" id="rc-result">
              <p class="eyebrow" style="margin-bottom:4px">KẾT QUẢ QUY ĐỔI (${matchBy === 'protein' ? 'BẰNG ĐẠM' : matchBy === 'carb' ? 'BẰNG CARB' : 'BẰNG CALO'})</p>
              <div class="rc-result-main">
                <div>
                  <span class="rc-big" id="rc-target-grams">${fmt(res.target.grams, 0)}<small>g</small></span>
                  <span class="rc-sub">${esc(tgtFood.name)} (${tgtLabelState})</span>
                </div>
                <div class="rc-alt-box">
                  <span>Nếu cân ở dạng ${altLabelState}</span>
                  <strong>≈ ${fmt(altGrams, 0)} g ${altLabelState.toLowerCase()}</strong>
                </div>
              </div>
              <div class="rc-macro-cmp">
                <span><b>${fmt(res.target.kcal, 0)}</b> kcal (${res.deltaKcal >= 0 ? '+' : ''}${fmt(res.deltaKcal, 0)})</span>
                <span>P <b>${fmt(res.target.p)}g</b></span>
                <span>C <b>${fmt(res.target.c)}g</b></span>
                <span>F <b>${fmt(res.target.f)}g</b></span>
              </div>
              <div class="field" style="margin-top:10px">
                <span>Ghi nhanh món đích vào bữa</span>
                <div class="seg">${MEALS.map((m) => `<button type="button" data-sa="meal" data-v="${m.id}" aria-pressed="${m.id === meal}">${m.label}</button>`).join('')}</div>
              </div>
              <button type="button" class="btn primary block" style="margin-top:10px" data-sa="log-target" id="btn-rc-log">
                ${icon('plus', 'sm')} Thêm ${fmt(res.target.grams, 0)}g ${esc(tgtFood.name)} (${tgtLabelState}) vào Nhật ký
              </button>
            </div>`
          : `<div class="ai-status-bar warn"><span class="ai-dot"></span><span>${esc(res.error)}</span></div>`}
      </div>`;
  };

  sheet.open({
    title: 'Quy đổi Sống – Chín 1 chạm',
    tall: true,
    body: renderConverter(),
    onMount(body) {
      const rerender = () => {
        body.innerHTML = pickingFor ? renderPicker() : renderConverter();
        if (pickingFor) {
          const sInp = body.querySelector('#rc-search');
          const listEl = body.querySelector('#rc-pick-list');
          sInp?.addEventListener('input', (e) => {
            pickerSearch = e.target.value;
            if (listEl) {
              listEl.innerHTML = renderPickerItems(pickerSearch);
              listEl.scrollTop = 0;
            }
          });
        } else {
          const gInp = body.querySelector('#rc-grams');
          gInp?.addEventListener('change', () => {
            const v = L.parseNum(gInp.value);
            if (v > 0) { srcGrams = Math.min(5000, v); rerender(); }
          });
        }
      };

      body.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        const a = b.dataset.sa;

        if (a === 'src-state') { srcState = b.dataset.v; rerender(); }
        else if (a === 'tgt-state') { tgtState = b.dataset.v; rerender(); }
        else if (a === 'match-by') { matchBy = b.dataset.v; rerender(); }
        else if (a === 'src-g') { srcGrams = Number(b.dataset.g); rerender(); }
        else if (a === 'swap-pair') {
          [srcFood, tgtFood] = [tgtFood, srcFood];
          [srcState, tgtState] = [tgtState, srcState];
          rerender();
        } else if (a === 'open-pick') {
          pickingFor = b.dataset.which;
          pickerSearch = '';
          rerender();
        } else if (a === 'close-pick') {
          pickingFor = null;
          rerender();
        } else if (a === 'pick-food' || a === 'pick-quick') {
          const f = a === 'pick-food' ? findFood(gramFoods, b.dataset.fid) : findFood(gramFoods, b.dataset.q);
          if (f) {
            if (pickingFor === 'src') {
              srcFood = f;
              if (f.cat === 'Tinh bột') matchBy = 'carb';
              else if (f.cat === 'Giàu đạm') matchBy = 'protein';
            } else {
              tgtFood = f;
            }
          }
          pickingFor = null;
          rerender();
        } else if (a === 'quick-tgt') {
          const f = findFood(gramFoods, b.dataset.q);
          if (f) { tgtFood = f; rerender(); }
        } else if (a === 'meal') {
          meal = b.dataset.v;
          body.querySelectorAll('[data-sa="meal"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        } else if (a === 'log-target') {
          const res = L.convertFoodRawCooked({
            sourceFood: srcFood, sourceGrams: srcGrams, sourceState: srcState,
            targetFood: tgtFood, targetState: tgtState, matchBy,
            sourceMeta: getRawCookedMeta(srcFood), targetMeta: getRawCookedMeta(tgtFood),
          });
          if (!res.ok) return;
          const stLbl = tgtState === 'raw' ? 'sống' : 'chín';
          await db.put('foodLogs', {
            id: uid('log'),
            date: state.n.date,
            meal,
            foodId: tgtFood.id,
            name: `${tgtFood.name} (${stLbl})`,
            unit: '100g',
            grams: Math.round(res.target.grams),
            kcal: res.target.kcal,
            p: res.target.p,
            c: res.target.c,
            f: res.target.f,
            fiber: res.target.fiber,
            createdAt: Date.now(),
          });
          sheet.close();
          onSaved?.();
          toast(`Đã thêm ${Math.round(res.target.grams)}g ${tgtFood.name} (${stLbl})`, 'success');
        }
      });
    },
  });
}

/* ========================================================================
   3. GỢI Ý MÓN & COMBO BÙ MACRO CÒN THIẾU CUỐI NGÀY
   ======================================================================== */

export function openMacroFillerSheet({ sheet, state, db, uid, tot, targets, defaultMealId = 'snack', toast, onSaved }) {
  let meal = defaultMealId;
  const remaining = {
    kcal: Math.max(0, Math.round(targets.kcal - tot.kcal)),
    protein: Math.max(0, L.round(targets.protein - tot.p, 1)),
    carb: Math.max(0, L.round(targets.carb - tot.c, 1)),
    fat: Math.max(0, L.round(targets.fat - tot.f, 1)),
  };
  const combos = L.suggestMacroFillers(state.foods, remaining, { maxResults: 6 });

  sheet.open({
    title: 'Gợi ý món bù Macro còn thiếu',
    body: `
      <div class="ai-ctx-strip" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:12px">
        <div><span>Thiếu Kcal</span><strong>${fmt(remaining.kcal, 0)}</strong></div>
        <div><span>Thiếu Đạm</span><strong style="color:var(--protein)">${fmt(remaining.protein, 0)}g</strong></div>
        <div><span>Thiếu Carb</span><strong style="color:var(--carb)">${fmt(remaining.carb, 0)}g</strong></div>
        <div><span>Thiếu Fat</span><strong style="color:var(--fat)">${fmt(remaining.fat, 0)}g</strong></div>
      </div>
      <div class="field" style="margin-bottom:12px">
        <span>Thêm nhanh vào bữa</span>
        <div class="seg">${MEALS.map((m) => `<button type="button" data-sa="meal" data-v="${m.id}" aria-pressed="${m.id === meal}">${m.label}</button>`).join('')}</div>
      </div>
      ${combos.length
        ? `<div class="stack" id="macro-filler-list">${combos.map((c, idx) => `<article class="preset-card">
            <div class="preset-top">
              <strong class="preset-name">${esc(c.title)}</strong>
              <span class="ai-pill online">Khớp ${c.matchScore}%</span>
            </div>
            <p class="preset-items">${esc(c.badge)}</p>
            <div class="preset-foot">
              <span class="preset-macro"><b>+${fmt(c.total.kcal, 0)} kcal</b> · P ${fmt(c.total.p, 0)} · C ${fmt(c.total.c, 0)} · F ${fmt(c.total.f, 0)}</span>
              <button type="button" class="btn sm primary" data-sa="add-combo" data-idx="${idx}">${icon('plus', 'sm')} Thêm</button>
            </div>
          </article>`).join('')}</div>`
        : `<div class="ai-status-bar online"><span class="ai-dot"></span><span>Bạn đã đạt gần đủ toàn bộ mục tiêu Calo &amp; Macro hôm nay rồi! Không cần nạp thêm.</span></div>`}`,
    onMount(body) {
      body.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        const a = b.dataset.sa;
        if (a === 'meal') {
          meal = b.dataset.v;
          body.querySelectorAll('[data-sa="meal"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        } else if (a === 'add-combo') {
          const combo = combos[Number(b.dataset.idx)];
          if (!combo) return;
          const now = Date.now();
          for (let i = 0; i < combo.items.length; i++) {
            const it = combo.items[i];
            await db.put('foodLogs', {
              id: uid('log'),
              date: state.n.date,
              meal,
              foodId: it.food.id,
              name: it.food.name,
              unit: it.food.unit || '100g',
              grams: it.grams,
              kcal: it.kcal,
              p: it.p,
              c: it.c,
              f: it.f,
              fiber: it.fiber,
              createdAt: now + i,
            });
          }
          sheet.close();
          onSaved?.();
          toast(`Đã thêm combo (+${fmt(combo.total.kcal, 0)} kcal · +${fmt(combo.total.p, 0)}g Đạm)`, 'success');
        }
      });
    },
  });
}
