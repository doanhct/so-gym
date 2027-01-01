// workout_calendar_ui.js — Lịch chọn ngày theo tháng (Obsidian Pro) cho Tab Tập luyện.
// Đánh dấu rõ từng ngày: buổi đã tập xong (xanh), đang tập dở (vàng), lịch dự kiến (Push/Pull/Legs) hoặc ngày nghỉ (Off).
// Bấm bất kỳ ngày nào sẽ nhảy thẳng sang ngày & buổi tập đó.

import * as L from './logic.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const fmt = (n, d = 1) => L.fmtNum(n, d);

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function isoOf(y, m0, d) {
  return `${y}-${pad2(m0 + 1)}-${pad2(d)}`;
}

function shortSplitBadge(name) {
  const s = String(name || '');
  if (!s) return 'Off';
  if (/push|chest|ngực/i.test(s)) return 'Push';
  if (/pull|back|lưng/i.test(s)) return 'Pull';
  if (/leg|chân|lower|mông|đùi/i.test(s)) return 'Legs';
  if (/upper|thân trên/i.test(s)) return 'Upper';
  if (/full/i.test(s)) return 'Full';
  if (/arm|tay/i.test(s)) return 'Arms';
  if (/vai|shoulder/i.test(s)) return 'Vai';
  return s.split(/[\s–—(-]/)[0].slice(0, 5);
}

export function openWorkoutCalendarSheet({ sheet, state, onPickDate }) {
  const today = state.today || L.toISODate();
  let selectedDate = state.w?.date || today;
  const initD = L.parseISODate(selectedDate);
  let viewYear = initD.getFullYear();
  let viewMonth = initD.getMonth();

  const sessionsByDate = new Map();
  for (const s of state.sessions || []) {
    if (s.date) sessionsByDate.set(s.date, s);
  }
  const tplByWeekday = new Map();
  for (const t of state.templates || []) {
    if (t.weekday !== null && t.weekday !== undefined && t.weekday !== '') {
      tplByWeekday.set(Number(t.weekday), t);
    }
  }

  const renderCalendarHtml = () => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7; // T2 = 0 .. CN = 6

    let monthSessions = 0;
    let monthVolume = 0;
    const cells = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push('<span class="wcal-cell empty"></span>');
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = isoOf(viewYear, viewMonth, d);
      const dow = new Date(viewYear, viewMonth, d).getDay();
      const ses = sessionsByDate.get(iso);
      const tpl = tplByWeekday.get(dow);
      const st = ses ? L.sessionStats(ses) : null;
      const hasDone = Boolean(ses && (ses.finishedAt || (st && st.setsDone > 0)));
      const isFinished = Boolean(ses && ses.finishedAt);
      const isPartial = Boolean(ses && !ses.finishedAt && st && st.setsDone > 0);
      const isOff = !ses && !tpl;

      if (hasDone && st) {
        monthSessions++;
        monthVolume += st.volume;
      }

      const tag = ses ? shortSplitBadge(ses.name) : tpl ? shortSplitBadge(tpl.name) : 'Off';
      const cls = [
        'wcal-cell',
        iso === selectedDate ? 'selected' : '',
        iso === today ? 'today' : '',
        isFinished ? 'done' : isPartial ? 'partial' : isOff ? 'off' : 'planned',
      ]
        .filter(Boolean)
        .join(' ');

      const ariaLabel = `${L.fmtDateLong(iso)}: ${ses ? `${ses.name} (${isFinished ? 'đã hoàn thành' : 'đang tập'})` : tpl ? `Dự kiến ${tpl.name}` : 'Ngày nghỉ Off'}`;
      cells.push(`<button type="button" class="${cls}" data-wc="pick" data-date="${iso}" aria-label="${esc(ariaLabel)}">
        <span class="wcal-dn">${d}</span>
        <span class="wcal-tag">${esc(tag)}</span>
        <i class="wcal-dot" aria-hidden="true"></i>
      </button>`);
    }

    // Tổng hợp nhanh các buổi đã log gần nhất (hỗ trợ nhảy nhanh)
    const recentLogged = [...(state.sessions || [])]
      .filter((s) => s.date && L.sessionStats(s).setsDone > 0)
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .slice(0, 6);

    return `
      <div class="cal-card">
        <div class="cal-nav">
          <button type="button" class="icon-btn" data-wc="prev" id="btn-wcal-prev" aria-label="Tháng trước">${icon('chev-left')}</button>
          <strong>Tháng ${viewMonth + 1} / ${viewYear}</strong>
          <div style="display:flex;gap:6px;align-items:center">
            <button type="button" class="chip" data-wc="today" id="btn-wcal-today">Hôm nay</button>
            <button type="button" class="icon-btn" data-wc="next" id="btn-wcal-next" aria-label="Tháng sau">${icon('chev-right')}</button>
          </div>
        </div>
        <div class="cal-weekdays">${WEEKDAYS.map((w) => `<span>${w}</span>`).join('')}</div>
        <div class="wcal-grid" id="workout-cal-grid">${cells.join('')}</div>
        <div class="wcal-legend">
          <span><i class="wcal-leg-dot done"></i> Đã hoàn thành</span>
          <span><i class="wcal-leg-dot partial"></i> Đang tập</span>
          <span><i class="wcal-leg-dot planned"></i> Lịch dự kiến</span>
          <span><i class="wcal-leg-dot off"></i> Nghỉ (Off)</span>
        </div>
      </div>

      <div class="wcal-summary">
        <div><span>Buổi trong tháng ${viewMonth + 1}</span><strong>${monthSessions} buổi</strong></div>
        <div><span>Tổng Volume tháng</span><strong>${monthVolume >= 1000 ? `${fmt(monthVolume / 1000, 1)} tấn` : `${fmt(monthVolume, 0)} kg`}</strong></div>
      </div>

      ${
        recentLogged.length
          ? `<div style="margin-top:12px">
              <div class="review-kicker" style="margin-bottom:6px">Nhảy nhanh buổi tập gần nhất</div>
              <div class="wcal-recent-list">
                ${recentLogged
                  .map((s) => {
                    const st = L.sessionStats(s);
                    return `<button type="button" class="list-item" data-wc="pick" data-date="${s.date}">
                      <div class="nm">
                        <strong>${esc(s.name)}</strong>
                        <small>${L.fmtDateShort(s.date)} · ${st.setsDone} set · ${fmt(st.volume, 0)} kg</small>
                      </div>
                      ${icon('chev-right', 'sm')}
                    </button>`;
                  })
                  .join('')}
              </div>
            </div>`
          : ''
      }`;
  };

  sheet.open({
    title: 'Lịch tập theo tháng',
    body: `<div id="wcal-wrap">${renderCalendarHtml()}</div>`,
    onMount(body) {
      const wrap = body.querySelector('#wcal-wrap');
      const rerender = () => {
        wrap.innerHTML = renderCalendarHtml();
      };

      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-wc]');
        if (!b) return;
        const a = b.dataset.wc;
        if (a === 'prev') {
          viewMonth--;
          if (viewMonth < 0) {
            viewMonth = 11;
            viewYear--;
          }
          rerender();
        } else if (a === 'next') {
          viewMonth++;
          if (viewMonth > 11) {
            viewMonth = 0;
            viewYear++;
          }
          rerender();
        } else if (a === 'today') {
          selectedDate = today;
          const d = L.parseISODate(today);
          viewYear = d.getFullYear();
          viewMonth = d.getMonth();
          rerender();
          sheet.close();
          onPickDate?.(today);
        } else if (a === 'pick') {
          const picked = b.dataset.date;
          if (!picked) return;
          sheet.close();
          onPickDate?.(picked);
        }
      });
    },
  });
}
