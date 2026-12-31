// charts.js — Biểu đồ SVG thuần (vòng tiến trình Calo, đường và cột), không dùng CDN.
import { fmtNum } from './logic.js';

let gid = 0;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function niceTicks(min, max, count = 3) {
  const step = (max - min) / count;
  return Array.from({ length: count + 1 }, (_, i) => min + step * i);
}

/** Vòng tiến trình Calo dạng Apple Health / MacroFactor. */
export function ringChart(value, target) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const ratio = target > 0 ? Math.max(0, value / target) : 0;
  const pct = Math.min(1, ratio);
  const offset = c * (1 - pct);
  const stroke = ratio > 1.05 ? 'var(--danger)' : ratio >= 0.88 ? 'var(--ok)' : 'var(--primary)';
  return `<svg viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="8"/>
    <circle cx="60" cy="60" r="${r}" fill="none" stroke="${stroke}" stroke-width="8" stroke-linecap="round"
      stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
      transform="rotate(-90 60 60)" style="transition:stroke-dashoffset 0.5s var(--ease)"/>
  </svg>`;
}

/** Biểu đồ đường. points: [{ x?: number, y: number, label: string }] */
export function lineChart(points, opts = {}) {
  const {
    width = 340,
    height = 166,
    color = 'var(--accent-bright)',
    trendPoints = null,
    trendColor = '#f4f4f6',
    unit = '',
    digits = 1,
    emptyText = 'Chưa có dữ liệu',
    ariaLabel = 'Biểu đồ',
  } = opts;
  if (!points || !points.length) return `<div class="chart-empty">${esc(emptyText)}</div>`;

  const pad = { t: 24, r: 14, b: 24, l: 40 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const ys = points.map((p) => p.y).concat(trendPoints ? trendPoints.map((p) => p.y) : []);
  let min = Math.min(...ys);
  let max = Math.max(...ys);
  if (min === max) { min -= 1; max += 1; }
  const span = max - min;
  min -= span * 0.14;
  max += span * 0.14;

  const hasX = points.every((p) => typeof p.x === 'number');
  const xs = hasX ? points.map((p) => p.x) : points.map((_, i) => i);
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const Xval = (xv) => pad.l + (xMax === xMin ? iw / 2 : ((xv - xMin) / (xMax - xMin)) * iw);
  const X = (i) => Xval(xs[i]);
  const Y = (v) => pad.t + ih - ((v - min) / (max - min)) * ih;

  const id = `lg${++gid}`;
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(' ');
  const area = `${line} L${X(points.length - 1).toFixed(1)} ${pad.t + ih} L${X(0).toFixed(1)} ${pad.t + ih} Z`;
  const hasTrend = Array.isArray(trendPoints) && trendPoints.length >= 2;
  const trendPath = hasTrend
    ? trendPoints.map((p, i) => `${i ? 'L' : 'M'}${Xval(typeof p.x === 'number' ? p.x : i).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(' ')
    : '';

  const grid = niceTicks(min, max, 3)
    .map((v) => {
      const y = Y(v).toFixed(1);
      return `<line x1="${pad.l}" x2="${width - pad.r}" y1="${y}" y2="${y}" class="ch-grid"/>
        <text x="${pad.l - 6}" y="${y}" class="ch-axis" text-anchor="end" dominant-baseline="middle">${fmtNum(v, v < 20 ? 1 : 0)}</text>`;
    })
    .join('');

  const labelIdx = points.length <= 2 ? points.map((_, i) => i) : [0, Math.floor((points.length - 1) / 2), points.length - 1];
  const xLabels = [...new Set(labelIdx)]
    .map((i) => {
      const anchor = i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle';
      return `<text x="${X(i).toFixed(1)}" y="${height - 5}" class="ch-axis" text-anchor="${anchor}">${esc(points[i].label)}</text>`;
    })
    .join('');

  const dots = points.length <= 28
    ? points.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${hasTrend ? 1.8 : 2}" class="ch-dot" style="fill:${color};opacity:${hasTrend ? 0.65 : 1}"/>`).join('')
    : '';

  const li = points.length - 1;
  const lx = X(li);
  const ly = Y(points[li].y);
  const lastLabel = `${fmtNum(points[li].y, digits)}${unit ? ` ${unit}` : ''}`;
  const tagW = lastLabel.length * 6.5 + 14;
  const tagX = Math.min(width - pad.r - tagW, Math.max(pad.l, lx - tagW / 2));
  const tagY = Math.max(2, ly - 26);

  return `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(ariaLabel)}" preserveAspectRatio="xMidYMid meet">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${color}" stop-opacity="${hasTrend ? '0.14' : '0.22'}"/>
      <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
    </linearGradient></defs>
    ${grid}
    <path d="${area}" fill="url(#${id})"/>
    <path d="${line}" fill="none" stroke="${color}" stroke-width="${hasTrend ? '1.6' : '2'}" stroke-opacity="${hasTrend ? '0.58' : '1'}" stroke-linejoin="round" stroke-linecap="round"/>
    ${hasTrend ? `<path d="${trendPath}" fill="none" stroke="${trendColor}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
    ${dots}
    <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="4.5" class="ch-last" style="stroke:${color}"/>
    <g class="ch-tag"><rect x="${tagX.toFixed(1)}" y="${tagY.toFixed(1)}" width="${tagW.toFixed(1)}" height="19" rx="6"/>
    <text x="${(tagX + tagW / 2).toFixed(1)}" y="${(tagY + 9.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central">${esc(lastLabel)}</text></g>
    ${xLabels}
  </svg>`;
}

/** Biểu đồ cột. items: [{ label, value, highlight? }] */
export function barChart(items, opts = {}) {
  const { width = 340, height = 172, unit = '', emptyText = 'Chưa có dữ liệu', ariaLabel = 'Biểu đồ cột', format } = opts;
  if (!items || !items.length || items.every((i) => !i.value)) {
    return `<div class="chart-empty">${esc(emptyText)}</div>`;
  }
  const fmtV = format || ((v) => fmtNum(v, 0));
  const pad = { t: 22, r: 6, b: 24, l: 6 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const max = Math.max(...items.map((i) => i.value)) || 1;
  const slot = iw / items.length;
  const bw = Math.min(26, slot * 0.56);

  const bars = items
    .map((it, i) => {
      const h = Math.max(it.value > 0 ? 4 : 0, (it.value / max) * ih);
      const x = pad.l + slot * i + (slot - bw) / 2;
      const y = pad.t + ih - h;
      const cls = it.highlight ? 'ch-bar hi' : 'ch-bar';
      const val = it.value > 0 && (it.highlight || it.value === max)
        ? `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" class="ch-val">${esc(fmtV(it.value))}${unit}</text>`
        : '';
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="5" class="${cls}"/>
        ${val}
        <text x="${(x + bw / 2).toFixed(1)}" y="${height - 6}" text-anchor="middle" class="ch-axis">${esc(it.label)}</text>`;
    })
    .join('');

  return `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(ariaLabel)}">
    <line x1="${pad.l}" x2="${width - pad.r}" y1="${pad.t + ih + 0.5}" y2="${pad.t + ih + 0.5}" class="ch-grid"/>
    ${bars}
  </svg>`;
}
