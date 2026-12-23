import { el, cpSvCtx, state } from './state.js';
import { clamp, cloneAll, hexToRgb, hsvToRgb, pushUndo, rgbToHex, rgbToHsv, safeReleaseCapture, safeSetCapture, showToast } from './utils.js';
import { requestRender } from './renderer.js';
import { hideTooltip, renderList, updateCursor } from './ui.js';
import { scheduleSave } from './session.js';

export function drawSvCanvas() {
  const w = el.cpSvCanvas.width;
  const h = el.cpSvCanvas.height;
  const hueRgb = hsvToRgb(state.hsv.h, 1, 1);

  cpSvCtx.fillStyle = `rgb(${hueRgb.r},${hueRgb.g},${hueRgb.b})`;
  cpSvCtx.fillRect(0, 0, w, h);

  const gW = cpSvCtx.createLinearGradient(0, 0, w, 0);
  gW.addColorStop(0, 'rgba(255,255,255,1)');
  gW.addColorStop(1, 'rgba(255,255,255,0)');
  cpSvCtx.fillStyle = gW;
  cpSvCtx.fillRect(0, 0, w, h);

  const gB = cpSvCtx.createLinearGradient(0, 0, 0, h);
  gB.addColorStop(0, 'rgba(0,0,0,0)');
  gB.addColorStop(1, 'rgba(0,0,0,1)');
  cpSvCtx.fillStyle = gB;
  cpSvCtx.fillRect(0, 0, w, h);
}

export function syncColorUI() {
  const hex = state.color.toUpperCase();
  el.colorTriggerDot.style.background = hex;
  el.cpPreview.style.background = hex;
  el.cpHeaderHex.textContent = hex;
  if (document.activeElement !== el.cpHexInput) {
    el.cpHexInput.value = hex;
  }

  drawSvCanvas();
  el.cpReticle.style.left = (state.hsv.s * 100) + '%';
  el.cpReticle.style.top = ((1 - state.hsv.v) * 100) + '%';

  const hueRgb = hsvToRgb(state.hsv.h, 1, 1);
  el.cpHueThumb.style.left = (state.hsv.h / 360 * 100) + '%';
  el.cpHueThumb.style.background = `rgb(${hueRgb.r},${hueRgb.g},${hueRgb.b})`;

  for (const s of el.cpSwatches) {
    s.classList.toggle('active', s.dataset.color.toUpperCase() === hex);
  }
  for (const wb of el.cpWidthBtns) {
    wb.classList.toggle('active', Number(wb.dataset.width) === state.strokeWidth);
  }
}

export function applyStrokeWidth(w) {
  state.strokeWidth = w;
  if (state.selectedId !== null) {
    const m = state.measurements.find((x) => x.id === state.selectedId);
    if (m && m.type === 'draw' && m.strokeWidth !== w) {
      pushUndo(cloneAll(state.measurements));
      m.strokeWidth = w;
      renderList();
    }
  }
  for (const wb of el.cpWidthBtns) {
    wb.classList.toggle('active', Number(wb.dataset.width) === w);
  }
  requestRender();
  scheduleSave();
}

export function applyColor(hex, options = {}) {
  const rgb = hexToRgb(hex);
  if (!rgb) return;
  const normalized = rgbToHex(rgb.r, rgb.g, rgb.b);
  state.color = normalized;
  if (!options.keepHue) {
    const nextHsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
    if (nextHsv.s > 0.001) state.hsv.h = nextHsv.h;
    state.hsv.s = nextHsv.s;
    state.hsv.v = nextHsv.v;
  }

  if (state.selectedId !== null) {
    const m = state.measurements.find((x) => x.id === state.selectedId);
    if (m && m.color.toUpperCase() !== normalized) {
      if (!options.skipUndo) {
        pushUndo(cloneAll(state.measurements));
      }
      m.color = normalized;
      renderList();
    }
  }

  syncColorUI();
  requestRender();
  scheduleSave();
}

export function positionColorPopover() {
  const dockRect = el.toolDock.getBoundingClientRect();
  const btnRect = el.btnColorPicker.getBoundingClientRect();
  const offset = (btnRect.left + btnRect.width / 2) - (dockRect.left + dockRect.width / 2);
  const halfPop = 116;
  const minX = 12 - (dockRect.left + dockRect.width / 2 - halfPop);
  const maxX = (window.innerWidth - 12) - (dockRect.left + dockRect.width / 2 + halfPop);
  const clampedOffset = clamp(offset, minX, maxX);
  el.colorPopover.style.left = `calc(50% + ${Math.round(clampedOffset)}px)`;
}

export function setColorPopoverOpen(open) {
  state.colorOpen = open;
  el.colorPopover.classList.toggle('open', open);
  el.colorPopover.setAttribute('aria-hidden', String(!open));
  el.btnColorPicker.classList.toggle('open', open);
  el.btnColorPicker.setAttribute('aria-expanded', String(open));
  if (open) {
    hideTooltip();
    syncColorUI();
    positionColorPopover();
  } else {
    state.cpUndoPushed = false;
  }
}

export function initColorPicker() {
  window.addEventListener('pixruler:sidebar', () => {
    if (state.colorOpen) {
      requestAnimationFrame(() => positionColorPopover());
    }
  });
el.btnColorPicker.addEventListener('click', (e) => {
  e.stopPropagation();
  setColorPopoverOpen(!state.colorOpen);
});

function updateSvFromEvent(e) {
  const r = el.cpSvWrap.getBoundingClientRect();
  const s = clamp((e.clientX - r.left) / r.width, 0, 1);
  const v = clamp(1 - (e.clientY - r.top) / r.height, 0, 1);
  state.hsv.s = s;
  state.hsv.v = v;
  const rgb = hsvToRgb(state.hsv.h, s, v);
  if (state.selectedId !== null && !state.cpUndoPushed) {
    pushUndo(cloneAll(state.measurements));
    state.cpUndoPushed = true;
  }
  applyColor(rgbToHex(rgb.r, rgb.g, rgb.b), { keepHue: true, skipUndo: true });
}

let svDragging = false;
el.cpSvWrap.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  svDragging = true;
  state.cpUndoPushed = false;
  safeSetCapture(el.cpSvWrap, e.pointerId);
  updateSvFromEvent(e);
});
el.cpSvWrap.addEventListener('pointermove', (e) => {
  if (!svDragging) return;
  updateSvFromEvent(e);
});
el.cpSvWrap.addEventListener('pointerup', (e) => {
  svDragging = false;
  state.cpUndoPushed = false;
  safeReleaseCapture(el.cpSvWrap, e.pointerId);
});

function updateHueFromEvent(e) {
  const r = el.cpHueWrap.getBoundingClientRect();
  const h = clamp((e.clientX - r.left) / r.width, 0, 1) * 359.9;
  state.hsv.h = h;
  const rgb = hsvToRgb(h, state.hsv.s, state.hsv.v);
  if (state.selectedId !== null && !state.cpUndoPushed) {
    pushUndo(cloneAll(state.measurements));
    state.cpUndoPushed = true;
  }
  applyColor(rgbToHex(rgb.r, rgb.g, rgb.b), { keepHue: true, skipUndo: true });
}

let hueDragging = false;
el.cpHueWrap.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  hueDragging = true;
  state.cpUndoPushed = false;
  safeSetCapture(el.cpHueWrap, e.pointerId);
  updateHueFromEvent(e);
});
el.cpHueWrap.addEventListener('pointermove', (e) => {
  if (!hueDragging) return;
  updateHueFromEvent(e);
});
el.cpHueWrap.addEventListener('pointerup', (e) => {
  hueDragging = false;
  state.cpUndoPushed = false;
  safeReleaseCapture(el.cpHueWrap, e.pointerId);
});

for (const s of el.cpSwatches) {
  s.addEventListener('click', () => applyColor(s.dataset.color));
}
for (const wb of el.cpWidthBtns) {
  wb.addEventListener('click', () => applyStrokeWidth(Number(wb.dataset.width)));
}

el.cpHexInput.addEventListener('input', () => {
  const val = el.cpHexInput.value.trim();
  if (/^#?[0-9a-fA-F]{6}$/.test(val)) {
    applyColor(val.startsWith('#') ? val : '#' + val);
  }
});
el.cpHexInput.addEventListener('blur', () => {
  el.cpHexInput.value = state.color.toUpperCase();
});
el.cpHexInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === 'Escape') {
    el.cpHexInput.blur();
    if (e.key === 'Escape') setColorPopoverOpen(false);
  }
});

el.btnEyedropper.addEventListener('click', () => {
  if (!state.hasImage) {
    showToast('Open an image first');
    return;
  }
  state.eyedropperActive = !state.eyedropperActive;
  el.btnEyedropper.classList.toggle('active', state.eyedropperActive);
  if (state.eyedropperActive) {
    setColorPopoverOpen(false);
    showToast('Click any pixel on canvas to pick color');
  }
  updateCursor();
});

document.addEventListener('pointerdown', (e) => {
  if (!state.colorOpen) return;
  if (el.colorPopover.contains(e.target) || el.btnColorPicker.contains(e.target)) return;
  setColorPopoverOpen(false);
});
}
