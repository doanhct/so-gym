// charts.js — Biểu đồ SVG thuần, không phụ thuộc thư viện/CDN.
import { fmtNum } from './logic.js';

let gid = 0;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function niceTicks(min, max, count = 3) {
  const step = (max - min) / count;
  return Array.from({ length: count + 1 }, (_, i) => min + step * i);
}

/**
 * Biểu đồ đường.
 * points: [{ x?: number, y: number, label: string }]
 * Nếu có x (vd: timestamp) thì trục hoành tỉ lệ theo x, ngược lại theo thứ tự.
 */
export function lineChart(points, opts = {}) {
  const {
    width = 340,
    height = 170,
    color = 'var(--accent)',
    unit = '',
    digits = 1,
    emptyText = 'Chưa có dữ liệu',
    ariaLabel = 'Biểu đồ',
  } = opts;
  if (!points || !points.length) return `<div class="chart-empty">${esc(emptyText)}</div>`;

  const pad = { t: 22, r: 14, b: 26, l: 40 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const ys = points.map((p) => p.y);
  let min = Math.min(...ys);
  let max = Math.max(...ys);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  min -= span * 0.12;
  max += span * 0.12;

  const hasX = points.every((p) => typeof p.x === 'number');
  const xs = hasX ? points.map((p) => p.x) : points.map((_, i) => i);
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const X = (i) => pad.l + (xMax === xMin ? iw / 2 : ((xs[i] - xMin) / (xMax - xMin)) * iw);
  const Y = (v) => pad.t + ih - ((v - min) / (max - min)) * ih;

  const id = `lg${++gid}`;
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(' ');
  const area = `${line} L${X(points.length - 1).toFixed(1)} ${pad.t + ih} L${X(0).toFixed(1)} ${pad.t + ih} Z`;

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
      return `<text x="${X(i).toFixed(1)}" y="${height - 6}" class="ch-axis" text-anchor="${anchor}">${esc(points[i].label)}</text>`;
    })
    .join('');

  const dots = points.length <= 40
    ? points.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="2.2" class="ch-dot" style="fill:${color}"/>`).join('')
    : '';

  const li = points.length - 1;
  const lx = X(li);
  const ly = Y(points[li].y);
  const lastLabel = `${fmtNum(points[li].y, digits)}${unit ? ` ${unit}` : ''}`;
  const tagW = lastLabel.length * 6.6 + 14;
  const tagX = Math.min(width - pad.r - tagW, Math.max(pad.l, lx - tagW / 2));
  const tagY = Math.max(2, ly - 26);

  return `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(ariaLabel)}" preserveAspectRatio="xMidYMid meet">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${color}" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
    </linearGradient></defs>
    ${grid}
    <path d="${area}" fill="url(#${id})"/>
    <path d="${line}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    ${dots}
    <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="5" class="ch-last" style="stroke:${color}"/>
    <g class="ch-tag"><rect x="${tagX.toFixed(1)}" y="${tagY.toFixed(1)}" width="${tagW.toFixed(1)}" height="20" rx="10"/>
    <text x="${(tagX + tagW / 2).toFixed(1)}" y="${(tagY + 10).toFixed(1)}" text-anchor="middle" dominant-baseline="central">${esc(lastLabel)}</text></g>
    ${xLabels}
  </svg>`;
}

/**
 * Biểu đồ cột. items: [{ label, value, highlight? }]
 */
export function barChart(items, opts = {}) {
  const { width = 340, height = 180, unit = '', emptyText = 'Chưa có dữ liệu', ariaLabel = 'Biểu đồ cột', format } = opts;
  if (!items || !items.length || items.every((i) => !i.value)) {
    return `<div class="chart-empty">${esc(emptyText)}</div>`;
  }
  const fmtV = format || ((v) => fmtNum(v, 0));
  const pad = { t: 24, r: 8, b: 26, l: 8 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const max = Math.max(...items.map((i) => i.value)) || 1;
  const slot = iw / items.length;
  const bw = Math.min(30, slot * 0.62);

  const bars = items
    .map((it, i) => {
      const h = Math.max(it.value > 0 ? 4 : 0, (it.value / max) * ih);
      const x = pad.l + slot * i + (slot - bw) / 2;
      const y = pad.t + ih - h;
      const cls = it.highlight ? 'ch-bar hi' : 'ch-bar';
      const val = it.value > 0 && (it.highlight || it.value === max)
        ? `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 7).toFixed(1)}" text-anchor="middle" class="ch-val">${esc(fmtV(it.value))}${unit}</text>`
        : '';
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="6" class="${cls}"/>
        ${val}
        <text x="${(x + bw / 2).toFixed(1)}" y="${height - 7}" text-anchor="middle" class="ch-axis">${esc(it.label)}</text>`;
    })
    .join('');

  return `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(ariaLabel)}">
    <line x1="${pad.l}" x2="${width - pad.r}" y1="${pad.t + ih + 0.5}" y2="${pad.t + ih + 0.5}" class="ch-grid"/>
    ${bars}
  </svg>`;
}
