import { el, state } from './state.js';
import { cloneAll, pushUndo, r1, showToast, updateButtons } from './utils.js';
import { computeAutoRays } from './snap.js';
import { requestRender } from './renderer.js';
import { fitToView } from './viewport.js';
import { renderList, resetDraftAndInteraction, redo, setSidebarCollapsed, setTool, toggleHideAll, undo, updateCursor } from './ui.js';
import { setColorPopoverOpen } from './color-picker.js';
import { scheduleSave } from './session.js';

export function initShortcuts() {
window.addEventListener('keydown', (e) => {
  const tag = document.activeElement && document.activeElement.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || state.textEditor) return;

  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { state.shiftPressed = true; requestRender(); }
  if (e.code === 'AltLeft' || e.code === 'AltRight') { state.altPressed = true; requestRender(); }
  if (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'MetaLeft' || e.code === 'MetaRight') {
    state.ctrlPressed = true;
    if (state.pointerInside && !state.draft && state.tool === 'line') {
      state.autoRayPreview = computeAutoRays(state.pointerIx, state.pointerIy);
    }
    requestRender();
  }
  if (e.code === 'Space' && !e.repeat) {
    e.preventDefault();
    state.spacePressed = true;
    updateCursor();
    return;
  }

  const ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (ctrl && e.code === 'KeyY') { e.preventDefault(); redo(); return; }
  if ((ctrl && e.code === 'Digit0') || (e.shiftKey && e.code === 'Digit1')) { e.preventDefault(); fitToView(); return; }

  if (e.code === 'Backslash') { e.preventDefault(); setSidebarCollapsed(!state.sidebarCollapsed); return; }
  if (e.code === 'Tab') { e.preventDefault(); toggleHideAll(); return; }
  if (e.code === 'Escape') {
    if (state.colorOpen) setColorPopoverOpen(false);
    else if (state.eyedropperActive) {
      state.eyedropperActive = false;
      el.btnEyedropper.classList.remove('active');
      updateCursor();
    } else if (state.draft || state.interaction) resetDraftAndInteraction();
    else if (state.selectedId !== null) { state.selectedId = null; renderList(); requestRender(); }
    return;
  }

  if (e.shiftKey && e.code === 'KeyH' && state.selectedId !== null) {
    e.preventDefault();
    const m = state.measurements.find((x) => x.id === state.selectedId);
    if (m) {
      pushUndo(cloneAll(state.measurements));
      m.visible = !m.visible;
      renderList();
      requestRender();
      scheduleSave();
      showToast(m.visible ? 'Measurement shown' : 'Measurement hidden');
    }
    return;
  }

  if (e.code === 'Delete' || e.code === 'Backspace') {
    if (state.selectedId !== null) {
      e.preventDefault();
      pushUndo(cloneAll(state.measurements));
      state.measurements = state.measurements.filter((x) => x.id !== state.selectedId);
      state.selectedId = null;
      updateButtons();
      renderList();
      requestRender();
      scheduleSave();
    }
    return;
  }

  if (state.selectedId !== null && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    const m = state.measurements.find((x) => x.id === state.selectedId);
    if (!m) return;
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    const dx = e.code === 'ArrowLeft' ? -step : e.code === 'ArrowRight' ? step : 0;
    const dy = e.code === 'ArrowUp' ? -step : e.code === 'ArrowDown' ? step : 0;
    pushUndo(cloneAll(state.measurements));
    if (m.type === 'line' || m.type === 'box') { m.x1 += dx; m.y1 += dy; m.x2 += dx; m.y2 += dy; }
    else if (m.type === 'draw') { m.points = m.points.map((p) => ({ x: r1(p.x + dx), y: r1(p.y + dy) })); }
    else if (m.type === 'text') { m.x += dx; m.y += dy; }
    renderList();
    requestRender();
    scheduleSave();
    return;
  }

  if (ctrl) return;
  if (e.code === 'KeyL') setTool('line', true);
  else if (e.code === 'KeyP') setTool('draw', true);
  else if (e.code === 'KeyM') setTool('box', true);
  else if (e.code === 'KeyT') setTool('text', true);
  else if (e.code === 'KeyV') setTool('select', true);
  else if (e.code === 'KeyH') setTool('hand', true);
  else if (e.code === 'KeyS') { state.snapEnabled = !state.snapEnabled; el.btnSnap.classList.toggle('active', state.snapEnabled); requestRender(); scheduleSave(); }
  else if (e.code === 'KeyG') { state.showGrid = !state.showGrid; el.btnGrid.classList.toggle('active', state.showGrid); requestRender(); scheduleSave(); }
  else if (e.code === 'KeyX') { state.showCrosshair = !state.showCrosshair; el.btnCrosshair.classList.toggle('active', state.showCrosshair); requestRender(); scheduleSave(); }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { state.shiftPressed = false; requestRender(); }
  if (e.code === 'AltLeft' || e.code === 'AltRight') { state.altPressed = false; requestRender(); }
  if (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'MetaLeft' || e.code === 'MetaRight') {
    state.ctrlPressed = false;
    state.autoRayPreview = null;
    requestRender();
  }
  if (e.code === 'Space') { state.spacePressed = false; updateCursor(); }
});
}
