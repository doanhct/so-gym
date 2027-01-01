// exercise_ui.js — Màn hình Chi tiết bài tập (Hướng dẫn cách tập · Chuyển động · Bài tương đồng)
// và Đổi bài tập nhanh trong buổi (Quick Swap Exercise) gợi ý bài cùng chuyển động kèm mức tạ/rep gần nhất.

import * as L from './logic.js';
import { MOVEMENTS_BY_MUSCLE, enrichExercise, getExerciseGuide, findSimilarExercises } from './movements_data.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const fmt = (n, d = 1) => L.fmtNum(n, d);
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

/**
 * Chỉ dịch nhẹ thanh cuộn ngang nếu pill đang chọn bị khuất một phần ở mép trái/phải.
 * Tuyệt đối không nhảy scrollLeft về 0 khi pill đã nằm gọn trong khung nhìn.
 */
export function ensurePillVisible(container, pill, pad = 12) {
  if (!container || !pill) return;
  const cRect = container.getBoundingClientRect();
  const pRect = pill.getBoundingClientRect();
  if (!cRect.width || !pRect.width) return;
  if (pRect.left < cRect.left + pad) {
    container.scrollLeft = Math.max(0, container.scrollLeft - (cRect.left + pad - pRect.left));
  } else if (pRect.right > cRect.right - pad) {
    container.scrollLeft += pRect.right - (cRect.right - pad);
  }
}

export function rankByQuery(items, q, getText, getSub = () => '') {
  const nq = norm(q).trim();
  if (!nq) return [...items];
  const scored = [];
  for (const item of items) {
    const t = norm(getText(item));
    const sub = norm(getSub(item));
    let score = 0;
    if (t === nq) score = 100;
    else if (t.startsWith(nq)) score = 85;
    else if (new RegExp(`(?:^|[\\s\\-/(])${nq.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t)) score = 68;
    else if (t.includes(nq)) score = 48;
    else if (sub.includes(nq)) score = 25;
    if (score > 0) scored.push({ item, score, len: t.length, text: t });
  }
  scored.sort((a, b) => b.score - a.score || a.len - b.len || a.text.localeCompare(b.text, 'vi'));
  return scored.map((s) => s.item);
}

function bestSetSummary(sets) {
  const done = (sets || []).filter((x) => x.done && L.num(x.reps) > 0);
  if (!done.length) return '';
  const best = done.reduce((a, b) => (L.num(b.weight) > L.num(a.weight) || (L.num(b.weight) === L.num(a.weight) && L.num(b.reps) > L.num(a.reps)) ? b : a), done[0]);
  return `${fmt(best.weight, 2)}kg × ${best.reps}`;
}

/* ========================================================================
   1. MÀN HÌNH CHI TIẾT BÀI TẬP (EXERCISE DETAIL SHEET)
   ======================================================================== */

export function openExerciseDetailSheet({ sheet, exercise, allExercises, sessions, onBack, onEdit }) {
  if (!exercise) return;
  const ex = enrichExercise(exercise);
  const guide = getExerciseGuide(ex);
  const similar = findSimilarExercises(ex, allExercises, { limit: 24 });
  const last = L.lastPerformance(sessions || [], ex.id);

  sheet.open({
    title: 'Chi tiết bài tập',
    tall: true,
    body: `
      <div class="ex-detail-head-actions">
        ${onBack ? `<button type="button" class="btn sm ghost" data-sa="back">${icon('chev-left', 'sm')} Quay lại</button>` : '<span></span>'}
        ${onEdit ? `<button type="button" class="btn sm ghost" data-sa="edit">${icon('edit', 'sm')} Sửa</button>` : ''}
      </div>

      <div class="ex-detail-hero">
        <h3>${esc(ex.name)}</h3>
        <div class="ex-detail-meta">
          <span><b>Nhóm cơ chính:</b> ${esc(guide.primary)}</span>
          <span><b>Cơ phụ:</b> ${esc(guide.secondary)}</span>
          <span><b>Thiết bị:</b> ${esc(guide.equip)} · Nghỉ ${ex.rest || 90}s</span>
          ${last ? `<span><b>Gần nhất (${L.fmtDateShort(last.date)}):</b> ${esc(bestSetSummary(last.sets))}</span>` : ''}
        </div>
      </div>

      <section class="ex-detail-sec">
        <h4>Chuyển động giải phẫu (${guide.movements.length})</h4>
        <div class="mv-tags">
          ${guide.movements.map((mv) => `<span class="mv-tag">${esc(mv)}</span>`).join('')}
        </div>
      </section>

      <section class="ex-detail-sec">
        <h4>Hướng dẫn kỹ thuật</h4>
        <ol class="guide-steps">
          <li><strong>Chuẩn bị (Setup):</strong> ${esc(guide.setup)}</li>
          <li><strong>Quỹ đạo (Thực hiện):</strong> ${esc(guide.execution)}</li>
          <li><strong>Lưu ý form:</strong> ${esc(guide.cue)}</li>
        </ol>
      </section>

      <section class="ex-detail-sec">
        <h4>Bài tập tương đồng (${similar.length} bài cùng chuyển động)</h4>
        ${similar.length
          ? `<div class="list" id="similar-ex-list">${similar.map((s) => {
              const sLast = L.lastPerformance(sessions || [], s.exercise.id);
              const sBest = sLast ? bestSetSummary(sLast.sets) : '';
              return `<button type="button" class="list-item" data-sa="open-sim" data-id="${esc(s.exercise.id)}">
                <div class="nm">
                  <strong>${esc(s.exercise.name)}</strong>
                  <small>${esc(s.exercise.muscle)} · ${esc(s.shared[0])}${sBest ? ` · Lần trước: ${esc(sBest)}` : ''}</small>
                </div>
                <span class="sim-badge">Trùng ${s.sharedCount}</span>
              </button>`;
            }).join('')}</div>`
          : `<p class="hint">Chưa có bài tương đồng cùng chuyển động.</p>`}
      </section>`,
    onMount(body) {
      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        const a = b.dataset.sa;
        if (a === 'back') onBack?.();
        else if (a === 'edit') onEdit?.(ex);
        else if (a === 'open-sim') {
          const next = allExercises.find((x) => x.id === b.dataset.id);
          if (next) {
            openExerciseDetailSheet({
              sheet,
              exercise: next,
              allExercises,
              sessions,
              onBack: () => openExerciseDetailSheet({ sheet, exercise: ex, allExercises, sessions, onBack, onEdit }),
              onEdit,
            });
          }
        }
      });
    },
  });
}

/* ========================================================================
   2. ĐỔI BÀI TẬP NHANH TRONG BUỔI (QUICK SWAP EXERCISE)
   ======================================================================== */

export function openQuickSwapSheet({ sheet, entry, entryIndex, session, allExercises, sessions, onSwap, onViewDetail, initialState = {} }) {
  const curEx = enrichExercise(
    allExercises.find((x) => x.id === entry.exerciseId) || { id: entry.exerciseId, name: entry.name, muscle: '' },
  );
  const similar = findSimilarExercises(curEx, allExercises, { limit: 80 });
  const simMap = new Map(similar.map((s) => [s.exercise.id, s]));
  const lastMap = new Map();
  const getLast = (exId) => {
    if (!lastMap.has(exId)) {
      const lp = L.lastPerformance(sessions || [], exId, session.date, session.id);
      lastMap.set(exId, lp);
    }
    return lastMap.get(exId);
  };

  // Danh sách chuyển động để lọc nhanh ngay trong Quick Swap (ưu tiên chuyển động của bài hiện tại, kèm chuyển động cùng nhóm cơ)
  const othersEnriched = allExercises.filter((x) => x.id !== curEx.id).map(enrichExercise);
  const muscleMovements = MOVEMENTS_BY_MUSCLE[curEx.muscle] || [];
  const swapMovements = [...new Set([...(curEx.movements || []), ...muscleMovements])].filter((mv) =>
    othersEnriched.some((x) => (x.movements || []).includes(mv)),
  );

  let activeMv = initialState.activeMv || '';
  let searchQuery = initialState.searchQuery || '';

  const renderRows = (q, mvFilter) => {
    const nq = norm(q).trim();
    let list;
    if (mvFilter) {
      const byMv = othersEnriched.filter((x) => (x.movements || []).includes(mvFilter));
      byMv.sort((a, b) => {
        const aSame = a.muscle === curEx.muscle ? 1 : 0;
        const bSame = b.muscle === curEx.muscle ? 1 : 0;
        const aSim = simMap.get(a.id)?.sharedCount || 0;
        const bSim = simMap.get(b.id)?.sharedCount || 0;
        return bSame - aSame || bSim - aSim || a.name.localeCompare(b.name, 'vi');
      });
      list = nq
        ? rankByQuery(byMv, nq, (x) => x.name, (x) => `${x.muscle} ${(x.movements || []).join(' ')}`)
        : byMv;
    } else if (!nq) {
      const sameMuscleRest = othersEnriched.filter((x) => x.muscle === curEx.muscle && !simMap.has(x.id));
      list = [...similar.map((s) => s.exercise), ...sameMuscleRest];
    } else {
      list = rankByQuery(
        othersEnriched,
        nq,
        (x) => x.name,
        (x) => `${x.muscle} ${(x.movements || []).join(' ')}`,
      );
    }

    if (!list.length) {
      return `<div class="list-empty">Không tìm thấy bài tập thay thế phù hợp${q ? ` với "${esc(q)}"` : ''}.</div>`;
    }

    return list.slice(0, 60).map((cand) => {
      const sim = simMap.get(cand.id);
      const lp = getLast(cand.id);
      const lastTxt = lp ? `Lần trước ${L.fmtDateShort(lp.date)}: ${bestSetSummary(lp.sets)}` : 'Chưa có lịch sử';
      const mvTxt = mvFilter || (sim ? sim.shared[0] : (cand.movements?.[0] || cand.muscle));
      return `<div class="swap-row">
        <button type="button" class="swap-pick" data-sa="pick-swap" data-id="${esc(cand.id)}">
          <div class="nm">
            <strong>${esc(cand.name)}</strong>
            <small>${esc(mvTxt)}</small>
            <small class="swap-hist">${esc(lastTxt)}</small>
          </div>
          ${sim ? `<span class="sim-badge ${sim.sameMuscle ? 'match' : ''}">Trùng ${sim.sharedCount}</span>` : `<span class="sim-badge">${esc(cand.muscle)}</span>`}
        </button>
        <button type="button" class="icon-btn plain" data-sa="detail" data-id="${esc(cand.id)}" aria-label="Xem chi tiết ${esc(cand.name)}">${icon('list', 'sm')}</button>
      </div>`;
    }).join('');
  };

  sheet.open({
    title: 'Đổi bài tập nhanh',
    tall: true,
    flexBody: true,
    body: `
      <div class="search">
        <div class="swap-cur-box">
          <span class="eyebrow" style="margin-bottom:2px">ĐANG TẬP · BÀI #${entryIndex + 1}</span>
          <strong>${esc(curEx.name)}</strong>
          <div class="mv-tags compact">
            ${(curEx.movements || []).map((mv) => `<span class="mv-tag">${esc(mv)}</span>`).join('')}
          </div>
        </div>
        <div class="search-box" style="margin-top:10px">${icon('search')}<input class="input" type="search" id="swap-search" value="${esc(searchQuery)}" placeholder="Tìm nhanh bài thay thế (cùng chuyển động hoặc bất kỳ)…" autocomplete="off" enterkeyhint="search"></div>
        ${swapMovements.length
          ? `<div class="mv-pills" id="swap-mv-pills">
              <button type="button" class="chip ${!activeMv ? 'active' : ''}" data-sa="swap-mv" data-mv="">Gợi ý cùng chuyển động</button>
              ${swapMovements.map((mv) => `<button type="button" class="chip ${activeMv === mv ? 'active' : ''}" data-sa="swap-mv" data-mv="${esc(mv)}">${esc(mv)}</button>`).join('')}
            </div>`
          : ''}
      </div>
      <div class="list sheet-scroll-list" id="swap-list">${renderRows(searchQuery, activeMv)}</div>`,
    onMount(body) {
      const inp = body.querySelector('#swap-search');
      const listEl = body.querySelector('#swap-list');
      const mvBar = body.querySelector('#swap-mv-pills');
      if (mvBar && initialState.mvScrollLeft > 0) {
        mvBar.scrollLeft = initialState.mvScrollLeft;
      }

      const updateList = () => {
        listEl.innerHTML = renderRows(searchQuery, activeMv);
        listEl.scrollTop = 0;
      };

      inp.addEventListener('input', () => {
        searchQuery = inp.value;
        updateList();
      });
      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        const a = b.dataset.sa;
        if (a === 'swap-mv') {
          const prevScroll = mvBar ? mvBar.scrollLeft : 0;
          activeMv = b.dataset.mv;
          // Chỉ cập nhật class active (không vẽ lại thanh pill) và giữ nguyên scrollLeft
          mvBar?.querySelectorAll('[data-sa="swap-mv"]').forEach((c) => c.classList.toggle('active', c === b));
          if (mvBar) {
            mvBar.scrollLeft = prevScroll;
            ensurePillVisible(mvBar, b);
          }
          updateList();
          return;
        }
        const picked = allExercises.find((x) => x.id === b.dataset.id);
        if (!picked) return;
        if (a === 'pick-swap') {
          onSwap?.(enrichExercise(picked));
        } else if (a === 'detail') {
          const snap = { activeMv, searchQuery, mvScrollLeft: mvBar ? mvBar.scrollLeft : 0 };
          onViewDetail?.(enrichExercise(picked), () =>
            openQuickSwapSheet({ sheet, entry, entryIndex, session, allExercises, sessions, onSwap, onViewDetail, initialState: snap }),
          );
        }
      });
    },
  });
}
