export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 64;
export const DEFAULT_ZOOM = 0.85;
export const LOUPE_GRID = 11;
export const LOUPE_CELL = 10;
export const DRAG_THRESHOLD = 4;
export const HISTORY_LIMIT = 80;
export const SIDEBAR_WIDTH = 296;

const $ = (id) => document.getElementById(id);

export const el = {
  workspace: $('workspace'),
  sidebar: $('sidebar'),
  btnCollapseSidebar: $('btnCollapseSidebar'),
  btnExpandSidebar: $('btnExpandSidebar'),
  canvasWrap: $('canvasWrap'),
  canvas: $('mainCanvas'),
  loupe: $('loupeCanvas'),
  fileInput: $('fileInput'),
  emptyState: $('emptyState'),
  dropOverlay: $('dropOverlay'),
  hiddenBanner: $('hiddenBanner'),
  draftBanner: $('draftBanner'),
  draftText: $('draftText'),
  btnCancelDraft: $('btnCancelDraft'),
  textEditorBox: $('textEditorBox'),
  textEditorInput: $('textEditorInput'),
  btnTextCancel: $('btnTextCancel'),
  btnTextSave: $('btnTextSave'),
  toast: $('toast'),
  tooltip: $('uiTooltip'),
  btnOpen: $('btnOpen'),
  emptyUpload: $('emptyUpload'),
  toolDock: $('toolDock'),
  dockIndicator: $('dockIndicator'),
  toolBtns: Array.from(document.querySelectorAll('.tool-btn[data-tool]')),
  btnColorPicker: $('btnColorPicker'),
  colorTriggerDot: $('colorTriggerDot'),
  colorPopover: $('colorPopover'),
  cpHeaderHex: $('cpHeaderHex'),
  btnEyedropper: $('btnEyedropper'),
  cpSvWrap: $('cpSvWrap'),
  cpSvCanvas: $('cpSvCanvas'),
  cpReticle: $('cpReticle'),
  cpHueWrap: $('cpHueWrap'),
  cpHueThumb: $('cpHueThumb'),
  cpSwatches: Array.from(document.querySelectorAll('#cpSwatches .swatch')),
  cpPreview: $('cpPreview'),
  cpHexInput: $('cpHexInput'),
  cpWidthBtns: Array.from(document.querySelectorAll('.width-btn[data-width]')),
  btnSnap: $('btnSnap'),
  btnGrid: $('btnGrid'),
  btnCrosshair: $('btnCrosshair'),
  btnHideAll: $('btnHideAll'),
  btnListHideAll: $('btnListHideAll'),
  btnClearAll: $('btnClearAll'),
  btnUndo: $('btnUndo'),
  btnRedo: $('btnRedo'),
  btnZoomOut: $('btnZoomOut'),
  btnZoomIn: $('btnZoomIn'),
  zoomReadout: $('zoomReadout'),
  btnFit: $('btnFit'),
  infoX: $('infoX'),
  infoY: $('infoY'),
  hexDot: $('hexDot'),
  infoHex: $('infoHex'),
  infoRgb: $('infoRgb'),
  btnCopyHex: $('btnCopyHex'),
  btnCopyRgb: $('btnCopyRgb'),
  mCount: $('mCount'),
  mList: $('mList')
};

export const ctx = el.canvas.getContext('2d');
export const loupeCtx = el.loupe.getContext('2d');
export const cpSvCtx = el.cpSvCanvas.getContext('2d');

export const imgCanvas = document.createElement('canvas');
export const imgCtx = imgCanvas.getContext('2d', { willReadFrequently: true });

export const checkerPattern = (() => {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const g = c.getContext('2d');
  g.fillStyle = '#141416';
  g.fillRect(0, 0, 16, 16);
  g.fillStyle = '#1c1c20';
  g.fillRect(0, 0, 8, 8);
  g.fillRect(8, 8, 8, 8);
  return ctx.createPattern(c, 'repeat');
})();

export const state = {
  hasImage: false,
  imgW: 0,
  imgH: 0,
  pixelData: null,

  viewW: 0,
  viewH: 0,
  dpr: window.devicePixelRatio || 1,
  zoom: DEFAULT_ZOOM,
  offsetX: 0,
  offsetY: 0,

  sidebarCollapsed: false,
  tool: 'line',
  color: '#FFFFFF',
  strokeWidth: 2.5,
  colorOpen: false,
  eyedropperActive: false,
  hsv: { h: 0, s: 0, v: 1 },
  cpUndoPushed: false,

  snapEnabled: true,
  showGrid: true,
  showCrosshair: true,
  hideAll: false,

  measurements: [],
  selectedId: null,
  hoveredId: null,
  hoveredPart: null,
  nextId: 1,

  undoStack: [],
  redoStack: [],

  pointerInside: false,
  pointerSx: 0,
  pointerSy: 0,
  pointerIx: 0,
  pointerIy: 0,
  shiftPressed: false,
  altPressed: false,
  ctrlPressed: false,
  spacePressed: false,

  draft: null,
  interaction: null,
  textEditor: null,

  snapInfo: null,
  autoRayPreview: null,

  currentHex: '#000000',
  currentRgb: 'RGB(0, 0, 0)',
  toastTimer: null,
  rafPending: false
};
