import { el, state } from './state.js';
import { cloneAll, copyText, pushUndo, showToast, updateButtons } from './utils.js';
import { getVisibleWidth } from './coords.js';
import { updateLoupe } from './loupe.js';
import { exportPNG, requestRender } from './renderer.js';
import { fitToView, initViewport, resizeCanvas, zoomAt } from './viewport.js';
import { initUI, redo, renderList, resetDraftAndInteraction, setTool, toggleHideAll, undo, updateCursor, updateDockIndicator } from './ui.js';
import { initColorPicker, positionColorPopover, syncColorUI } from './color-picker.js';
import { initImageLoader } from './image-loader.js';
import { initCanvasEvents } from './canvas-events.js';
import { initShortcuts } from './shortcuts.js';

initUI();
initColorPicker();
initImageLoader();
initViewport();
initCanvasEvents();
initShortcuts();

el.btnOpen.addEventListener('click', () => el.fileInput.click());
el.emptyUpload.addEventListener('click', () => el.fileInput.click());
el.btnExport.addEventListener('click', exportPNG);
el.btnCancelDraft.addEventListener('click', resetDraftAndInteraction);

for (const b of el.toolBtns) {
b.addEventListener('click', () => setTool(b.dataset.tool, false));
}

el.btnSnap.addEventListener('click', () => {
state.snapEnabled = !state.snapEnabled;
el.btnSnap.classList.toggle('active', state.snapEnabled);
requestRender();
});

el.btnGrid.addEventListener('click', () => {
state.showGrid = !state.showGrid;
el.btnGrid.classList.toggle('active', state.showGrid);
requestRender();
});

el.btnCrosshair.addEventListener('click', () => {
state.showCrosshair = !state.showCrosshair;
el.btnCrosshair.classList.toggle('active', state.showCrosshair);
requestRender();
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
showToast('Cleared all measurements');
});

el.btnZoomIn.addEventListener('click', () => zoomAt(state.zoom * 1.25, getVisibleWidth() / 2, state.viewH / 2));
el.btnZoomOut.addEventListener('click', () => zoomAt(state.zoom * 0.8, getVisibleWidth() / 2, state.viewH / 2));
el.zoomReadout.addEventListener('click', () => zoomAt(1, getVisibleWidth() / 2, state.viewH / 2));
el.btnFit.addEventListener('click', fitToView);

el.btnCopyHex.addEventListener('click', () => copyText(state.currentHex));
el.btnCopyRgb.addEventListener('click', () => copyText(state.currentRgb));

window.addEventListener('resize', () => {
resizeCanvas();
updateDockIndicator(true);
if (state.colorOpen) positionColorPopover();
});

syncColorUI();
resizeCanvas();
renderList();
updateLoupe();
updateButtons();
updateCursor();
requestAnimationFrame(() => updateDockIndicator(true));
