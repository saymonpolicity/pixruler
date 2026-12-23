import { el, imgCanvas, imgCtx, state } from './state.js';

const STATE_KEY = 'pixruler:session:state';
const IMAGE_KEY = 'pixruler:session:image';
const MAX_IMAGE_CHARS = 3500000;
const MAX_SAVED_UNDO = 15;

let saveTimer = null;
let isRestoring = false;

function buildPayload() {
  return {
    hasImage: Boolean(state.hasImage),
    imgW: state.imgW,
    imgH: state.imgH,
    zoom: state.zoom,
    offsetX: state.offsetX,
    offsetY: state.offsetY,
    sidebarCollapsed: Boolean(state.sidebarCollapsed),
    tool: state.tool,
    color: state.color,
    strokeWidth: state.strokeWidth,
    snapEnabled: Boolean(state.snapEnabled),
    showGrid: Boolean(state.showGrid),
    showCrosshair: Boolean(state.showCrosshair),
    hideAll: Boolean(state.hideAll),
    measurements: state.measurements,
    selectedId: state.selectedId,
    nextId: state.nextId,
    undoStack: state.undoStack.slice(-MAX_SAVED_UNDO)
  };
}

export function saveSessionNow() {
  if (isRestoring) return;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  const payload = buildPayload();
  try {
    sessionStorage.setItem(STATE_KEY, JSON.stringify(payload));
  } catch (_) {
    try {
      payload.undoStack = [];
      sessionStorage.setItem(STATE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }
}

export function saveImageToSession() {
  isRestoring = false;
  if (!state.hasImage) {
    try { sessionStorage.removeItem(IMAGE_KEY); } catch (_) {}
    return;
  }
  const candidates = [
    () => imgCanvas.toDataURL('image/png'),
    () => imgCanvas.toDataURL('image/webp', 0.92),
    () => imgCanvas.toDataURL('image/webp', 0.80)
  ];
  for (let i = 0; i < candidates.length; i++) {
    let dataUrl = '';
    try { dataUrl = candidates[i](); } catch (_) { continue; }
    if (!dataUrl) continue;
    if (i < candidates.length - 1 && dataUrl.length > MAX_IMAGE_CHARS) continue;
    try {
      sessionStorage.setItem(IMAGE_KEY, dataUrl);
      return;
    } catch (_) {}
  }
}

export function scheduleSave() {
  if (isRestoring) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveSessionNow();
  }, 150);
}

export function restoreSession({ onUI, onImage }) {
  let raw = null;
  try { raw = sessionStorage.getItem(STATE_KEY); } catch (_) { return false; }
  if (!raw) return false;

  let saved = null;
  try { saved = JSON.parse(raw); } catch (_) { return false; }
  if (!saved || typeof saved !== 'object') return false;

  const validTools = ['line', 'draw', 'box', 'text', 'select', 'hand'];
  if (typeof saved.sidebarCollapsed === 'boolean') state.sidebarCollapsed = saved.sidebarCollapsed;
  if (validTools.includes(saved.tool)) state.tool = saved.tool;
  if (typeof saved.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(saved.color)) state.color = saved.color.toUpperCase();
  if (typeof saved.strokeWidth === 'number' && Number.isFinite(saved.strokeWidth)) state.strokeWidth = saved.strokeWidth;
  if (typeof saved.snapEnabled === 'boolean') state.snapEnabled = saved.snapEnabled;
  if (typeof saved.showGrid === 'boolean') state.showGrid = saved.showGrid;
  if (typeof saved.showCrosshair === 'boolean') state.showCrosshair = saved.showCrosshair;
  if (typeof saved.hideAll === 'boolean') state.hideAll = saved.hideAll;

  let imgData = null;
  if (saved.hasImage) {
    try { imgData = sessionStorage.getItem(IMAGE_KEY); } catch (_) { imgData = null; }
  }

  if (imgData) {
    isRestoring = true;
    if (onUI) onUI();
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || saved.imgW;
      const h = img.naturalHeight || saved.imgH;
      imgCanvas.width = w;
      imgCanvas.height = h;
      imgCtx.imageSmoothingEnabled = false;
      imgCtx.clearRect(0, 0, w, h);
      imgCtx.drawImage(img, 0, 0, w, h);
      state.imgW = w;
      state.imgH = h;
      state.pixelData = imgCtx.getImageData(0, 0, w, h);
      state.hasImage = true;
      state.measurements = Array.isArray(saved.measurements) ? saved.measurements : [];
      state.nextId = typeof saved.nextId === 'number' && saved.nextId >= 1 ? saved.nextId : state.measurements.length + 1;
      state.selectedId = saved.selectedId != null && state.measurements.some((m) => m.id === saved.selectedId) ? saved.selectedId : null;
      state.undoStack = Array.isArray(saved.undoStack) ? saved.undoStack : [];
      state.redoStack = [];
      if (typeof saved.zoom === 'number' && Number.isFinite(saved.zoom) && saved.zoom > 0) state.zoom = saved.zoom;
      if (typeof saved.offsetX === 'number' && Number.isFinite(saved.offsetX)) state.offsetX = saved.offsetX;
      if (typeof saved.offsetY === 'number' && Number.isFinite(saved.offsetY)) state.offsetY = saved.offsetY;
      el.emptyState.classList.add('hidden');
      isRestoring = false;
      if (onImage) onImage();
    };
    img.onerror = () => {
      isRestoring = false;
      saveSessionNow();
    };
    img.src = imgData;
    return true;
  }

  if (onUI) onUI();
  return true;
}
