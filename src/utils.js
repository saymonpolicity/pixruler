import { el, state, HISTORY_LIMIT } from './state.js';
import { scheduleSave } from './session.js';

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const cloneM = (m) => JSON.parse(JSON.stringify(m));
export const cloneAll = (arr) => arr.map(cloneM);

export function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  if (state.toastTimer) clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => el.toast.classList.remove('show'), 1900);
}

export function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text)
      .then(() => showToast('Copied: ' + text))
      .catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

export function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.left = '-9999px';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast('Copied: ' + text);
  } catch (_) {
    showToast('Copy failed');
  }
  document.body.removeChild(ta);
}

export function safeSetCapture(target, id) {
  try { target.setPointerCapture(id); } catch (_) {}
}

export function safeReleaseCapture(target, id) {
  try {
    if (target.hasPointerCapture && target.hasPointerCapture(id)) {
      target.releasePointerCapture(id);
    }
  } catch (_) {}
}

export function pushUndo(snapshot) {
  state.undoStack.push(snapshot);
  if (state.undoStack.length > HISTORY_LIMIT) state.undoStack.shift();
  state.redoStack.length = 0;
  updateButtons();
  scheduleSave();
}

export function updateButtons() {
  el.btnUndo.disabled = state.undoStack.length === 0;
  el.btnRedo.disabled = state.redoStack.length === 0;
  el.btnHideAll.classList.toggle('active', state.hideAll);
  el.btnListHideAll.classList.toggle('active', state.hideAll);
  el.hiddenBanner.classList.toggle('visible', state.hasImage && state.hideAll);
  el.draftBanner.classList.toggle('visible', Boolean(state.draft));
  scheduleSave();
}

export function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function hexToRgb(hex) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function hsvToRgb(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rp = 0, gp = 0, bp = 0;
  if (h < 60) { rp = c; gp = x; }
  else if (h < 120) { rp = x; gp = c; }
  else if (h < 180) { gp = c; bp = x; }
  else if (h < 240) { gp = x; bp = c; }
  else if (h < 300) { rp = x; bp = c; }
  else { rp = c; bp = x; }
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255)
  };
}

export function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

export const r1 = (v) => Math.round(v * 10) / 10;

export function getDrawBounds(points) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  if (!isFinite(minX)) return { minX: 0, minY: 0, maxX: 0, maxY: 0, w: 0, h: 0 };
  return {
    minX, minY, maxX, maxY,
    w: Math.round(maxX - minX),
    h: Math.round(maxY - minY)
  };
}

export function getLabel(m) {
  if (m.type === 'line') {
    const w = Math.abs(m.x2 - m.x1);
    const h = Math.abs(m.y2 - m.y1);
    if (h === 0) return `${w}px`;
    if (w === 0) return `${h}px`;
    const len = Math.round(Math.hypot(w, h) * 10) / 10;
    return `${w}×${h} (${len}px)`;
  }
  if (m.type === 'box') return `${Math.abs(m.x2 - m.x1)}×${Math.abs(m.y2 - m.y1)}`;
  if (m.type === 'draw') return `Stroke (${m.strokeWidth}px)`;
  if (m.type === 'text') return m.text.split('\n')[0] || 'Note';
  return '';
}

export function getCopyValue(m) {
  if (m.type === 'text') return m.text;
  if (m.type === 'draw') {
    const b = getDrawBounds(m.points);
    return `${m.color} · ${m.strokeWidth}px (${b.w}×${b.h} px)`;
  }
  return getLabel(m);
}

export function getCoordsText(m) {
  if (m.type === 'line') return `(${m.x1},${m.y1} → ${m.x2},${m.y2})`;
  if (m.type === 'box') return `(${m.x1},${m.y1} – ${m.x2},${m.y2})`;
  if (m.type === 'draw') {
    const b = getDrawBounds(m.points);
    return `${b.w}×${b.h} px · ${m.points.length} pts`;
  }
  if (m.type === 'text') return `(${m.x},${m.y})`;
  return '';
}

export function getTypeCode(m) {
  return m.type === 'line' ? 'L' : m.type === 'box' ? 'M' : m.type === 'draw' ? 'P' : 'T';
}

export function hexToRgba(hex, alpha) {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(255,255,255,${alpha})`;
  return `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`;
}

export function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
