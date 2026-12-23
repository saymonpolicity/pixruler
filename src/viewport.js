import { el, state, MIN_ZOOM, MAX_ZOOM, DEFAULT_ZOOM } from './state.js';
import { clamp } from './utils.js';
import { screenToImage, getVisibleWidth, clampPan } from './coords.js';
import { updateLoupe } from './loupe.js';
import { render, requestRender } from './renderer.js';
import { scheduleSave } from './session.js';

export function zoomAt(targetZoom, sx, sy) {
  if (!state.hasImage) return;
  const oldZoom = state.zoom;
  const newZoom = clamp(targetZoom, MIN_ZOOM, MAX_ZOOM);
  if (Math.abs(newZoom - oldZoom) < 1e-9) return;

  const ix = (sx - state.offsetX) / oldZoom;
  const iy = (sy - state.offsetY) / oldZoom;
  state.zoom = newZoom;
  state.offsetX = sx - ix * newZoom;
  state.offsetY = sy - iy * newZoom;
  clampPan();

  if (state.interaction && state.interaction.mode === 'pan') {
    state.interaction.startSx = sx;
    state.interaction.startSy = sy;
    state.interaction.origOffX = state.offsetX;
    state.interaction.origOffY = state.offsetY;
  }

  el.zoomReadout.textContent = Math.round(state.zoom * 100) + '%';
  const pt = screenToImage(sx, sy);
  state.pointerIx = pt.x;
  state.pointerIy = pt.y;
  updateLoupe();
  requestRender();
  scheduleSave();
}

export function resetZoom() {
  if (!state.hasImage) return;
  const vw = getVisibleWidth();
  const vh = Math.max(1, state.viewH);
  state.zoom = DEFAULT_ZOOM;
  state.offsetX = (vw - state.imgW * DEFAULT_ZOOM) / 2;
  state.offsetY = (vh - state.imgH * DEFAULT_ZOOM) / 2 - 18;
  clampPan();
  el.zoomReadout.textContent = Math.round(state.zoom * 100) + '%';
  requestRender();
  scheduleSave();
}

export function fitToView() {
  if (!state.hasImage) return;
  const vw = getVisibleWidth();
  const vh = Math.max(1, state.viewH);
  const z = clamp(Math.min((vw - 96) / state.imgW, (vh - 136) / state.imgH), MIN_ZOOM, MAX_ZOOM);
  state.zoom = z;
  state.offsetX = (vw - state.imgW * z) / 2;
  state.offsetY = (vh - state.imgH * z) / 2 - 18;
  clampPan();
  el.zoomReadout.textContent = Math.round(state.zoom * 100) + '%';
  requestRender();
  scheduleSave();
}

export function resizeCanvas() {
  const rect = el.canvasWrap.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const targetW = Math.max(1, Math.round(rect.width * dpr));
  const targetH = Math.max(1, Math.round(rect.height * dpr));
  state.dpr = dpr;
  state.viewW = Math.max(1, rect.width);
  state.viewH = Math.max(1, rect.height);
  if (el.canvas.width !== targetW || el.canvas.height !== targetH) {
    el.canvas.width = targetW;
    el.canvas.height = targetH;
    clampPan();
    render();
    return;
  }
  clampPan();
  requestRender();
}

export function initViewport() {
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => resizeCanvas());
    ro.observe(el.canvasWrap);
  }
}
