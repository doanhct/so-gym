// ai_ui.js — Giao diện Obsidian Pro 100% Offline cho:
// 1. "Phân tích & Lời khuyên" (4 tab: Hôm nay · Buổi tập · Chu kỳ · Playbook 192 kịch bản)
// 2. Thẻ Nhận xét tự động Cuối buổi tập (nhúng vào popup Hoàn thành buổi tập)
// 3. Sheet Gợi ý thực phẩm bù Vi chất tương thích Macro còn lại (+ Thêm 1 chạm)

import * as L from './logic.js';
import {
  COACH_QUICK_FLAGS,
  OFFLINE_PLAYBOOK,
  PLAYBOOK_TAGS,
  buildPostWorkoutReview,
  buildCycleReview,
  runOfflineAdvisor,
} from './ai_coach.js';
import { MICRONUTRIENTS, suggestFoodsForMicronutrient } from './micronutrientMapper.js';
import { ensurePillVisible } from './exercise_ui.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const fmt = (n, d = 1) => L.fmtNum(n, d);
const norm = (s) => L.stripDiacritics(s);

const MEALS = [
  { id: 'breakfast', label: 'Sáng' },
  { id: 'lunch', label: 'Trưa' },
  { id: 'snack', label: 'Phụ' },
  { id: 'dinner', label: 'Tối' },
];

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

/* ========================================================================
   1. HTML NHẬN XÉT TỰ ĐỘNG CUỐI BUỔI TẬP (Post-Workout Review)
   ======================================================================== */

export function renderPostWorkoutReviewHtml(review) {
  if (!review) {
    return `<div class="list-empty">Chưa có buổi tập nào hoàn thành để đánh giá. Hãy ghi ít nhất 1 set rồi quay lại nhé.</div>`;
  }

  const volDeltaBadge =
    review.volDiffPct !== null
      ? `<span class="rev-delta ${review.volDiffPct > 0 ? 'up' : review.volDiffPct < 0 ? 'down' : 'flat'}">${review.volDiffPct > 0 ? '+' : ''}${fmt(review.volDiffPct)}% (${review.volDiffKg >= 0 ? '+' : ''}${fmt(review.volDiffKg, 0)} kg)</span>`
      : '<span class="rev-delta flat">Buổi mốc đầu tiên</span>';

  const prBlock = review.prs.length
    ? `<div class="rev-pr-box">
        <div class="rev-pr-title">${icon('trophy', 'sm')} Kỷ lục cá nhân mới (${review.prs.length} PR)</div>
        <div class="stack" style="gap:4px">
          ${review.prs
            .map(
              (p) =>
                `<div class="rev-pr-item"><span>${esc(p.name)}</span><strong>${esc(p.best)} <small>(e1RM ${fmt(p.e1rm)} · +${fmt(p.delta)})</small></strong></div>`,
            )
            .join('')}
        </div>
      </div>`
    : '';

  const exRows = review.highlights.length
    ? `<div class="rev-ex-list">
        ${review.highlights
          .map(
            (h) => `<div class="rev-ex-row">
              <span class="rev-dot ${h.status}"></span>
              <span class="rev-ex-name">${esc(h.name)}</span>
              <span class="rev-ex-val">${esc(h.curText)} <small class="muted">vs ${esc(h.prevText)}</small></span>
            </div>`,
          )
          .join('')}
      </div>`
    : '';

  return `<div class="review-box tone-${review.verdictTone}" id="post-workout-review">
    <div class="review-head">
      <div>
        <div class="review-kicker">${esc(review.sessionName)} · ${L.fmtDateShort(review.sessionDate)}${review.prevDate ? ` vs ${L.fmtDateShort(review.prevDate)}` : ''}</div>
        <strong class="review-verdict">${esc(review.verdictTitle)}</strong>
      </div>
    </div>

    <div class="review-kpi-grid">
      <div><span>Tổng Volume</span><strong>${fmt(review.volume, 0)} kg</strong>${volDeltaBadge}</div>
      <div><span>RPE / RIR TB</span><strong>${review.avgRpe !== null ? `${fmt(review.avgRpe)} / ${fmt(review.avgRir)}` : '–'}</strong><small class="muted">${review.setsDone} set xong</small></div>
      <div><span>Tiến bộ bài</span><strong><span class="c-ok">${review.progressed}↑</span> · ${review.maintained}= · <span class="c-warn">${review.regressed}↓</span></strong><small class="muted">Cảm giác: ${review.feels.light} nhẹ / ${review.feels.ok} vừa / ${review.feels.heavy} nặng</small></div>
    </div>

    ${prBlock}
    ${exRows}

    ${review.notes.length ? `<ul class="pb-steps" style="margin-top:10px">${review.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    ${
      review.nextActions.length
        ? `<div class="rev-next">
            <strong>Hướng xử lý buổi tới</strong>
            <ul class="pb-steps">${review.nextActions.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
          </div>`
        : ''
    }
  </div>`;
}

/* ========================================================================
   2. HTML TỔNG KẾT CHU KỲ / HẾT 1 VÒNG LỊCH TẬP (End-of-Cycle Review)
   ======================================================================== */

export function renderCycleReviewHtml(cr) {
  if (!cr) return '<div class="list-empty">Chưa đủ dữ liệu chu kỳ.</div>';

  const volStr =
    cr.volDeltaPct !== null
      ? `${cr.volDeltaPct > 0 ? '+' : ''}${fmt(cr.volDeltaPct)}% vs tuần trước`
      : 'Tuần mốc đầu tiên';

  const ma7Str =
    cr.ma7Current !== null
      ? `${fmt(cr.ma7Current)} kg${cr.ma7Delta !== null ? ` (${cr.ma7Delta > 0 ? '+' : ''}${fmt(cr.ma7Delta, 2)})` : ''}`
      : 'Chưa đủ log cân';

  return `<div class="stack" id="cycle-review-panel">
    <div class="review-box tone-${cr.completedFullRotation ? 'ok' : 'info'}">
      <div class="review-kicker">Tổng kết chu kỳ · ${esc(cr.periodLabel)}</div>
      <strong class="review-verdict">
        ${cr.completedFullRotation ? 'Đã hoàn thành trọn vẹn 1 vòng lịch tập!' : `Tiến độ 7 ngày gần nhất (${cr.sessionsCount}/${cr.targetSessions} buổi)`}
      </strong>
      <div class="review-kpi-grid">
        <div><span>Bám lịch</span><strong>${cr.adherencePct}%</strong><small class="muted">${cr.sessionsCount}/${cr.targetSessions} buổi</small></div>
        <div><span>Volume chu kỳ</span><strong>${fmt(cr.cycleVolume, 0)} kg</strong><small class="muted">${esc(volStr)}</small></div>
        <div><span>RPE TB · MA7</span><strong>${cr.avgRpe !== null ? fmt(cr.avgRpe) : '–'}</strong><small class="muted">${esc(ma7Str)}</small></div>
      </div>
    </div>

    ${
      cr.muscleBalance.length
        ? `<div class="card inset">
            <div class="row-between" style="margin-bottom:8px">
              <strong class="small">Phân bổ Volume nhóm cơ (7 ngày)</strong>
              <span class="hint" style="margin:0">Ngưỡng tối ưu 6–20 set</span>
            </div>
            <div class="muscle-bal-grid">
              ${cr.muscleBalance
                .map(
                  (m) => `<div class="muscle-bal-item st-${m.status}">
                    <span>${esc(m.muscle)}</span>
                    <b>${m.sets} set</b>
                    <small>${esc(m.label)}</small>
                  </div>`,
                )
                .join('')}
            </div>
          </div>`
        : ''
    }

    ${
      cr.progressingExercises.length || cr.plateauExercises.length
        ? `<div class="card inset">
            <strong class="small" style="display:block;margin-bottom:8px">Xu hướng sức mạnh (28 ngày)</strong>
            ${
              cr.progressingExercises.length
                ? `<div class="cycle-list"><span class="cycle-lbl ok">Đang lên đều:</span> ${cr.progressingExercises
                    .map((x) => `<b>${esc(x.name)}</b> (+${fmt(x.diff)}kg)`)
                    .join(' · ')}</div>`
                : ''
            }
            ${
              cr.plateauExercises.length
                ? `<div class="cycle-list" style="margin-top:6px"><span class="cycle-lbl warn">Có dấu hiệu chững:</span> ${cr.plateauExercises
                    .map((x) => `<b>${esc(x.name)}</b>`)
                    .join(' · ')}</div>`
                : ''
            }
          </div>`
        : ''
    }

    ${
      cr.avgNut
        ? `<div class="card inset">
            <strong class="small" style="display:block;margin-bottom:8px">Dinh dưỡng trung bình (${cr.avgNut.days} ngày ghi nhận)</strong>
            <div class="review-kpi-grid">
              <div><span>Calo TB</span><strong>${fmt(cr.avgNut.kcal, 0)}</strong><small class="muted">${cr.avgNut.kcalAdhPct}% mục tiêu</small></div>
              <div><span>Đạm TB</span><strong>${cr.avgNut.p}g</strong><small class="muted">${cr.avgNut.protAdhPct}% (${cr.targets.protein}g)</small></div>
              <div><span>C / F / Xơ</span><strong>${cr.avgNut.c}/${cr.avgNut.f}/${cr.avgNut.fiber}g</strong><small class="muted">${cr.avgNut.overDays} vượt · ${cr.avgNut.underDays} hụt</small></div>
            </div>
          </div>`
        : `<div class="card inset"><p class="muted small" style="margin:0">Chưa có nhật ký dinh dưỡng trong 7 ngày qua để đối chiếu chu kỳ.</p></div>`
    }

    <div class="pb-card sev-ok">
      <div class="pb-top"><strong class="pb-title">Điểm tốt trong chu kỳ</strong></div>
      <ul class="pb-steps">${cr.strengths.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    </div>

    ${
      cr.issues.length
        ? `<div class="pb-card sev-warn">
            <div class="pb-top"><strong class="pb-title">Điểm cần khắc phục</strong></div>
            <ul class="pb-steps">${cr.issues.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
          </div>`
        : ''
    }

    <div class="pb-card sev-info">
      <div class="pb-top"><strong class="pb-title">Đề xuất hành động cho vòng sau</strong></div>
      <ul class="pb-steps">${cr.actions.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    </div>
  </div>`;
}

/* ========================================================================
   3. SHEET "PHÂN TÍCH & LỜI KHUYÊN" (100% OFFLINE — 4 TAB)
   ======================================================================== */

async function loadRecentFoodLogs(db, refDate, days = 7) {
  const all = await db.getAll('foodLogs');
  const cutoff = L.addDays(refDate, -(days - 1));
  return all.filter((l) => l.date && l.date >= cutoff && l.date <= refDate);
}

export async function openOfflineAdvisorSheet({ sheet, state, db, toast, initialTab = 'today' }) {
  const today = state.today || L.toISODate();
  const [todayLogsRaw, recentLogs] = await Promise.all([
    db.getAllByIndex('foodLogs', 'date', today),
    loadRecentFoodLogs(db, today, 7),
  ]);
  const todayLogs = todayLogsRaw.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

  const selectedFlags = new Set();
  let customNote = '';
  let activeTab = initialTab; // 'today' | 'workout' | 'cycle' | 'playbook'
  let pbTag = 'all';
  let pbSearch = '';

  const suppTicks = state.settings?.dailySupps?.[today] || {};
  let lastResult = runOfflineAdvisor({
    state,
    todayFoodLogs: todayLogs,
    recentFoodLogs: recentLogs,
    flags: [],
    note: '',
    suppTicks,
    limit: 5,
  });

  // Buổi tập gần nhất hoặc buổi đang tập dở có set done
  const activeSes = state.w?.session && L.sessionStats(state.w.session).setsDone > 0 ? state.w.session : null;
  const doneSessions = [...(state.sessions || [])]
    .filter((s) => L.sessionStats(s).setsDone > 0)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const latestSession = activeSes || doneSessions[doneSessions.length - 1] || null;
  const postWorkoutReview = buildPostWorkoutReview(latestSession, state.sessions || [], state.exercises || []);
  const cycleReview = buildCycleReview(state, recentLogs);

  const renderContextStrip = (ctx) => {
    const wTxt = ctx.workout.hasRecent
      ? `${ctx.workout.setsDone} set${ctx.workout.avgRpe ? ` · RPE ${ctx.workout.avgRpe}` : ''}`
      : 'Chưa tập';
    const nTxt = ctx.nut.logged ? `${fmt(ctx.nut.tot.kcal, 0)} / ${fmt(ctx.nut.targets.kcal, 0)}` : 'Chưa ghi món';
    const bTxt =
      ctx.body.latestKg !== null
        ? `${fmt(ctx.body.latestKg)} kg${ctx.body.shortDeltaKg ? ` (${ctx.body.shortDeltaKg > 0 ? '+' : ''}${fmt(ctx.body.shortDeltaKg)})` : ''}`
        : 'Chưa cân';
    return `<div class="ai-ctx-strip">
      <div><span>Tập gần nhất</span><strong>${esc(wTxt)}</strong></div>
      <div><span>Ăn hôm nay</span><strong>${esc(nTxt)}</strong></div>
      <div><span>Cân nặng</span><strong>${esc(bTxt)}</strong></div>
    </div>`;
  };

  const renderTodayResults = () => `
    <div class="ai-status-bar offline" id="advisor-offline-banner">
      <span class="ai-dot"></span>
      <span>100% Offline · Tự động đối chiếu dữ liệu với <b>${OFFLINE_PLAYBOOK.length} kịch bản PT HFI</b>.</span>
    </div>
    <div class="stack" id="advisor-offline-results">
      ${lastResult.playbookMatches.map((r) => playbookCardHtml(r)).join('')}
    </div>`;

  const renderPlaybookListHtml = () => {
    const q = norm(pbSearch);
    const list = OFFLINE_PLAYBOOK.filter((r) => {
      if (pbTag !== 'all' && r.tag !== pbTag && !r.tags.includes(pbTag)) return false;
      if (!q) return true;
      return norm(`${r.title} ${r.when} ${r.diagnosis} ${r.steps.join(' ')}`).includes(q);
    });
    return `
      <p class="hint" style="margin:0 0 10px">Hiển thị <b>${list.length}</b> / ${OFFLINE_PLAYBOOK.length} kịch bản cố vấn offline.</p>
      <div class="stack">${list.length ? list.map((r) => playbookCardHtml(r)).join('') : '<div class="list-empty">Không tìm thấy kịch bản phù hợp.</div>'}</div>`;
  };

  const renderPlaybookShell = () => `
    <div class="search-box" style="margin-bottom:10px">${icon('search')}<input class="input" type="search" id="pb-search" value="${esc(pbSearch)}" placeholder="Tìm trong ${OFFLINE_PLAYBOOK.length} kịch bản: xả bữa, tụt rep, RPE, vi chất…" autocomplete="off"></div>
    <div class="cat-pills no-scrollbar" id="pb-tag-bar" style="margin-bottom:12px">
      ${PLAYBOOK_TAGS.map((t) => `<button type="button" class="chip ${pbTag === t.id ? 'active' : ''}" data-sa="pb-tag" data-tag="${t.id}">${esc(t.label)}</button>`).join('')}
    </div>
    <div id="pb-list-wrap">${renderPlaybookListHtml()}</div>`;

  sheet.open({
    title: 'Phân tích & Lời khuyên',
    body: `
      <div class="seg seg-4" style="margin-bottom:12px" role="tablist">
        <button type="button" data-sa="tab" data-tab="today" aria-pressed="${activeTab === 'today'}">Hôm nay</button>
        <button type="button" data-sa="tab" data-tab="workout" aria-pressed="${activeTab === 'workout'}">Buổi tập</button>
        <button type="button" data-sa="tab" data-tab="cycle" aria-pressed="${activeTab === 'cycle'}">Chu kỳ</button>
        <button type="button" data-sa="tab" data-tab="playbook" aria-pressed="${activeTab === 'playbook'}">Playbook</button>
      </div>

      <div id="adv-today-panel" ${activeTab !== 'today' ? 'hidden' : ''}>
        ${renderContextStrip(lastResult.ctx)}
        <div class="field" style="margin-top:12px">
          <span>Bối cảnh thêm (chạm nhanh nếu có)</span>
          <div class="chip-row" id="ai-flag-chips">
            ${COACH_QUICK_FLAGS.map((f) => `<button type="button" class="chip" data-sa="flag" data-flag="${f.id}" aria-pressed="false">${esc(f.label)}</button>`).join('')}
          </div>
        </div>
        <div class="note-apply-row" style="margin:10px 0 12px">
          <input class="input" id="ai-coach-note" placeholder="Ghi chú ngắn: ngủ 5h, đau vai, ăn tiệc…" autocomplete="off">
          <button type="button" class="btn primary sm" data-sa="analyze" id="btn-advisor-refresh">Phân tích</button>
        </div>
        <div id="adv-today-output">${renderTodayResults()}</div>
      </div>

      <div id="adv-workout-panel" ${activeTab !== 'workout' ? 'hidden' : ''}>
        ${renderPostWorkoutReviewHtml(postWorkoutReview)}
      </div>

      <div id="adv-cycle-panel" ${activeTab !== 'cycle' ? 'hidden' : ''}>
        ${renderCycleReviewHtml(cycleReview)}
      </div>

      <div id="adv-playbook-panel" ${activeTab !== 'playbook' ? 'hidden' : ''}>
        ${renderPlaybookShell()}
      </div>`,
    onMount(body) {
      const panels = {
        today: body.querySelector('#adv-today-panel'),
        workout: body.querySelector('#adv-workout-panel'),
        cycle: body.querySelector('#adv-cycle-panel'),
        playbook: body.querySelector('#adv-playbook-panel'),
      };
      const outEl = body.querySelector('#adv-today-output');
      const noteInp = body.querySelector('#ai-coach-note');
      const pbSearchInp = body.querySelector('#pb-search');
      const pbListWrap = body.querySelector('#pb-list-wrap');
      const pbTagBar = body.querySelector('#pb-tag-bar');

      const refreshToday = (showToast = false) => {
        customNote = noteInp?.value?.trim() || '';
        lastResult = runOfflineAdvisor({
          state,
          todayFoodLogs: todayLogs,
          recentFoodLogs: recentLogs,
          flags: [...selectedFlags],
          note: customNote,
          suppTicks,
          limit: 5,
        });
        outEl.innerHTML = renderTodayResults();
        if (showToast) toast('Đã cập nhật phân tích Offline', 'success');
      };

      pbSearchInp?.addEventListener('input', () => {
        pbSearch = pbSearchInp.value;
        pbListWrap.innerHTML = renderPlaybookListHtml();
      });

      noteInp?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          refreshToday(true);
        }
      });

      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) return;
        const a = b.dataset.sa;

        if (a === 'tab') {
          activeTab = b.dataset.tab;
          body.querySelectorAll('[data-sa="tab"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          for (const [k, el] of Object.entries(panels)) el.hidden = k !== activeTab;
        } else if (a === 'flag') {
          const f = b.dataset.flag;
          if (selectedFlags.has(f)) selectedFlags.delete(f);
          else selectedFlags.add(f);
          b.setAttribute('aria-pressed', String(selectedFlags.has(f)));
          b.classList.toggle('active', selectedFlags.has(f));
          refreshToday(false);
        } else if (a === 'analyze') {
          refreshToday(true);
        } else if (a === 'pb-tag') {
          const prevScroll = pbTagBar?.scrollLeft || 0;
          pbTag = b.dataset.tag;
          pbTagBar?.querySelectorAll('[data-sa="pb-tag"]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.tag === pbTag);
          });
          pbListWrap.innerHTML = renderPlaybookListHtml();
          if (pbTagBar) {
            pbTagBar.scrollLeft = prevScroll;
            ensurePillVisible(pbTagBar, b);
          }
        }
      });
    },
  });
}

/* ========================================================================
   4. SHEET GỢI Ý THỰC PHẨM BÙ VI CHẤT KHỚP MACRO CÒN LẠI (+ THÊM 1 CHẠM)
   ======================================================================== */

export function openMicronutrientSuggestSheet({
  sheet,
  microKey,
  microItems = [],
  remainingMacros = {},
  allFoods = [],
  defaultMealId = 'snack',
  date,
  db,
  uid,
  toast,
  onAdded,
}) {
  let selectedKey = microKey || microItems.find((x) => x.pct < 100)?.key || MICRONUTRIENTS[0].key;
  let mealId = defaultMealId;

  const renderSuggestionsHtml = () => {
    const meta = MICRONUTRIENTS.find((m) => m.key === selectedKey) || MICRONUTRIENTS[0];
    const curItem = microItems.find((x) => x.key === selectedKey);
    const picks = suggestFoodsForMicronutrient(selectedKey, remainingMacros, allFoods, { limit: 5 });

    return `
      <div class="micro-rem-strip">
        <div><span>Calo còn</span><strong>${fmt(Math.max(0, remainingMacros.kcal || 0), 0)}</strong></div>
        <div><span>Đạm còn</span><strong>${fmt(Math.max(0, remainingMacros.p || 0), 0)}g</strong></div>
        <div><span>Carb còn</span><strong>${fmt(Math.max(0, remainingMacros.c || 0), 0)}g</strong></div>
        <div><span>Fat còn</span><strong>${fmt(Math.max(0, remainingMacros.f || 0), 0)}g</strong></div>
      </div>

      <p class="hint" style="margin:8px 0 10px">
        <b>${esc(meta.label)}</b> hiện đạt <b>${curItem ? curItem.pct : 0}%</b> (${curItem ? fmt(curItem.amount, meta.unit === 'mcg' ? 1 : 0) : 0}/${meta.rda} ${meta.unit}).
        Danh sách bên dưới tự ưu tiên thực phẩm vừa giàu ${esc(meta.short)} vừa khớp lượng Macro còn dư.
      </p>

      <div class="stack" id="micro-pick-list">
        ${
          picks.length
            ? picks
                .map(
                  (pk, idx) => `<div class="micro-pick-card">
                    <div class="micro-pick-main">
                      <strong>${esc(pk.food.name)}</strong>
                      <div class="micro-pick-meta">
                        <span class="micro-gain-pill">+${pk.microGainPct}% ${esc(meta.short)} (+${fmt(pk.microGain, meta.unit === 'mcg' ? 1 : 0)} ${meta.unit})</span>
                        <span>${pk.grams}g · ${fmt(pk.macros.kcal, 0)} kcal · P${fmt(pk.macros.p, 0)} C${fmt(pk.macros.c, 0)} F${fmt(pk.macros.f, 0)}</span>
                      </div>
                      <small class="muted">${esc(pk.fitLabel)}</small>
                    </div>
                    <button type="button" class="btn primary sm" data-ms="add" data-idx="${idx}">+ Thêm</button>
                  </div>`,
                )
                .join('')
            : '<div class="list-empty">Chưa tìm thấy món phù hợp trong thư viện.</div>'
        }
      </div>`;
  };

  let currentPicks = suggestFoodsForMicronutrient(selectedKey, remainingMacros, allFoods, { limit: 5 });

  sheet.open({
    title: 'Gợi ý bù Vi chất khớp Macro',
    body: `
      <div class="cat-pills no-scrollbar" id="micro-key-bar" style="margin-bottom:10px">
        ${MICRONUTRIENTS.map((m) => {
          const st = microItems.find((x) => x.key === m.key);
          const pct = st ? st.pct : 0;
          return `<button type="button" class="chip ${m.key === selectedKey ? 'active' : ''}" data-ms="pick-key" data-key="${m.key}">${esc(m.short)} (${pct}%)</button>`;
        }).join('')}
      </div>
      <div class="field" style="margin-bottom:10px">
        <span>Thêm nhanh vào bữa</span>
        <div class="seg seg-4">${MEALS.map((m) => `<button type="button" data-ms="meal" data-v="${m.id}" aria-pressed="${m.id === mealId}">${m.label}</button>`).join('')}</div>
      </div>
      <div id="micro-suggest-body">${renderSuggestionsHtml()}</div>`,
    onMount(body) {
      const keyBar = body.querySelector('#micro-key-bar');
      const wrap = body.querySelector('#micro-suggest-body');
      const activePill = keyBar?.querySelector('.chip.active');
      if (keyBar && activePill) ensurePillVisible(keyBar, activePill);

      body.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-ms]');
        if (!b) return;
        const a = b.dataset.ms;

        if (a === 'pick-key') {
          const prevScroll = keyBar?.scrollLeft || 0;
          selectedKey = b.dataset.key;
          currentPicks = suggestFoodsForMicronutrient(selectedKey, remainingMacros, allFoods, { limit: 5 });
          keyBar?.querySelectorAll('[data-ms="pick-key"]').forEach((x) => x.classList.toggle('active', x.dataset.key === selectedKey));
          wrap.innerHTML = renderSuggestionsHtml();
          if (keyBar) {
            keyBar.scrollLeft = prevScroll;
            ensurePillVisible(keyBar, b);
          }
        } else if (a === 'meal') {
          mealId = b.dataset.v;
          body.querySelectorAll('[data-ms="meal"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        } else if (a === 'add') {
          const pk = currentPicks[Number(b.dataset.idx)];
          if (!pk) return;
          const rec = {
            id: uid('fl'),
            date,
            meal: mealId,
            foodId: pk.food.id,
            name: pk.food.name,
            grams: pk.grams,
            unit: pk.food.unit || '100g',
            ...pk.macros,
            createdAt: Date.now(),
          };
          await db.put('foodLogs', rec);
          toast(`Đã thêm ${pk.grams}g ${pk.food.name} (+${pk.microGainPct}% vi chất)`, 'success');
          sheet.close();
          onAdded?.();
        }
      });
    },
  });
}
