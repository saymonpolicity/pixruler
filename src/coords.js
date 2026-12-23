import { state, SIDEBAR_WIDTH } from './state.js';
import { clamp } from './utils.js';

export function screenToImage(sx, sy) {
  return {
    x: (sx - state.offsetX) / state.zoom,
    y: (sy - state.offsetY) / state.zoom
  };
}

export function imageToScreen(ix, iy) {
  return {
    x: ix * state.zoom + state.offsetX,
    y: iy * state.zoom + state.offsetY
  };
}

export function snapNode(ix, iy) {
  return {
    x: clamp(Math.round(ix), 0, state.imgW),
    y: clamp(Math.round(iy), 0, state.imgH)
  };
}

export function snapPixel(ix, iy) {
  return {
    x: clamp(Math.floor(ix), 0, Math.max(0, state.imgW - 1)),
    y: clamp(Math.floor(iy), 0, Math.max(0, state.imgH - 1))
  };
}

export function getVisibleWidth() {
  const rightInset = state.sidebarCollapsed ? 0 : SIDEBAR_WIDTH;
  return Math.max(1, state.viewW - rightInset);
}

export function clampPan() {
  if (!state.hasImage) return;
  const vw = getVisibleWidth();
  const vh = state.viewH;
  const sw = state.imgW * state.zoom;
  const sh = state.imgH * state.zoom;
  const padX = Math.min(80, sw * 0.5, vw * 0.5);
  const padY = Math.min(80, sh * 0.5, vh * 0.5);
  state.offsetX = clamp(state.offsetX, padX - sw, vw - padX);
  state.offsetY = clamp(state.offsetY, padY - sh, vh - padY);
}
