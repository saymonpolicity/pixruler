import { el, state, DEFAULT_ZOOM } from './state.js';
import { cloneAll, copyText, hexToRgb, pushUndo, rgbToHsv, showToast, updateButtons } from './utils.js';
import { clampPan, getVisibleWidth } from './coords.js';
import { updateLoupe } from './loupe.js';
import { requestRender } from './renderer.js';
import { fitToView, initViewport, resizeCanvas, zoomAt } from './viewport.js';
import { initUI, redo, renderList, resetDraftAndInteraction, setSidebarCollapsed, setTool, toggleHideAll, undo, updateCursor, updateDockIndicator } from './ui.js';
import { initColorPicker, positionColorPopover, syncColorUI } from './color-picker.js';
import { initImageLoader } from './image-loader.js';
import { initCanvasEvents } from './canvas-events.js';
import { initShortcuts } from './shortcuts.js';
import { restoreSession, saveSessionNow, scheduleSave } from './session.js';

initUI();
initColorPicker();
initImageLoader();
initViewport();
initCanvasEvents();
initShortcuts();

el.btnOpen.addEventListener('click', () => el.fileInput.click());
el.emptyUpload.addEventListener('click', () => el.fileInput.click());
el.btnCancelDraft.addEventListener('click', resetDraftAndInteraction);

for (const b of el.toolBtns) {
b.addEventListener('click', () => setTool(b.dataset.tool, false));
}

el.btnSnap.addEventListener('click', () => {
state.snapEnabled = !state.snapEnabled;
el.btnSnap.classList.toggle('active', state.snapEnabled);
requestRender();
scheduleSave();
});

el.btnGrid.addEventListener('click', () => {
state.showGrid = !state.showGrid;
el.btnGrid.classList.toggle('active', state.showGrid);
requestRender();
scheduleSave();
});

el.btnCrosshair.addEventListener('click', () => {
state.showCrosshair = !state.showCrosshair;
el.btnCrosshair.classList.toggle('active', state.showCrosshair);
requestRender();
scheduleSave();
});

el.btnHideAll.addEventListener('click', toggleHideAll);
el.btnListHideAll.addEventListener('click', toggleHideAll);
el.hiddenBanner.addEventListener('click', toggleHideAll);

el.btnUndo.addEventListener('click', undo);
el.btnRedo.addEventListener('click', redo);

el.btnClearAll.addEventListener('click', () => {
if (!state.measurements.length) return;
pushUndo(cloneAll(state.measurements));
state.measurements = [];
state.selectedId = null;
resetDraftAndInteraction();
updateButtons();
renderList();
requestRender();
scheduleSave();
showToast('Cleared all measurements');
});

el.btnZoomIn.addEventListener('click', () => zoomAt(state.zoom * 1.25, getVisibleWidth() / 2, state.viewH / 2));
el.btnZoomOut.addEventListener('click', () => zoomAt(state.zoom * 0.8, getVisibleWidth() / 2, state.viewH / 2));
el.zoomReadout.addEventListener('click', () => zoomAt(DEFAULT_ZOOM, getVisibleWidth() / 2, state.viewH / 2));
el.btnFit.addEventListener('click', fitToView);

el.btnCopyHex.addEventListener('click', () => copyText(state.currentHex));
el.btnCopyRgb.addEventListener('click', () => copyText(state.currentRgb));

window.addEventListener('resize', () => {
resizeCanvas();
updateDockIndicator(true);
if (state.colorOpen) positionColorPopover();
});

window.addEventListener('pagehide', saveSessionNow);
window.addEventListener('beforeunload', saveSessionNow);

const restored = restoreSession({
  onUI: () => {
    const rgb = hexToRgb(state.color);
    if (rgb) {
      const nextHsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
      if (nextHsv.s > 0.001) state.hsv.h = nextHsv.h;
      state.hsv.s = nextHsv.s;
      state.hsv.v = nextHsv.v;
    }
    el.btnSnap.classList.toggle('active', state.snapEnabled);
    el.btnGrid.classList.toggle('active', state.showGrid);
    el.btnCrosshair.classList.toggle('active', state.showCrosshair);
    setSidebarCollapsed(state.sidebarCollapsed);
    setTool(state.tool, true);
    syncColorUI();
    updateButtons();
  },
  onImage: () => {
    el.zoomReadout.textContent = Math.round(state.zoom * 100) + '%';
    clampPan();
    updateButtons();
    renderList();
    updateLoupe();
    updateCursor();
    requestRender();
  }
});

if (!restored) {
  syncColorUI();
  updateButtons();
}
resizeCanvas();
renderList();
updateLoupe();
updateCursor();
requestAnimationFrame(() => updateDockIndicator(true));
