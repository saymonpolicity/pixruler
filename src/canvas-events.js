import { el, state, DRAG_THRESHOLD } from './state.js';
import { clamp, cloneAll, cloneM, pushUndo, r1, safeReleaseCapture, safeSetCapture, showToast, updateButtons } from './utils.js';
import { clampPan, imageToScreen, screenToImage, snapNode, snapPixel } from './coords.js';
import { computeAutoRays, findSmartEdgeSnap } from './snap.js';
import { updateLoupe } from './loupe.js';
import { hitTest } from './hit-test.js';
import { getSnappedLineEnd, requestRender } from './renderer.js';
import { zoomAt } from './viewport.js';
import { openTextEditor, renderList, resetDraftAndInteraction, updateCursor } from './ui.js';
import { applyColor } from './color-picker.js';
import { scheduleSave } from './session.js';

export function updatePointer(e) {
  const rect = el.canvas.getBoundingClientRect();
  state.pointerSx = e.clientX - rect.left;
  state.pointerSy = e.clientY - rect.top;
  const pt = screenToImage(state.pointerSx, state.pointerSy);
  state.pointerIx = pt.x;
  state.pointerIy = pt.y;
  state.pointerInside = true;
  state.shiftPressed = e.shiftKey;
  state.altPressed = e.altKey;
  state.ctrlPressed = e.ctrlKey || e.metaKey;
}

function startHandleResize(e, hit) {
  const m = hit.m;
  state.selectedId = m.id;
  let ax = 0, ay = 0;
  if (m.type === 'box') {
    if (hit.part === 'tl') { ax = m.x2 - 1; ay = m.y2 - 1; }
    if (hit.part === 'tr') { ax = m.x1; ay = m.y2 - 1; }
    if (hit.part === 'bl') { ax = m.x2 - 1; ay = m.y1; }
    if (hit.part === 'br') { ax = m.x1; ay = m.y1; }
  }
  state.interaction = {
    mode: 'handle',
    pointerId: e.pointerId,
    m,
    before: cloneAll(state.measurements),
    part: hit.part,
    ax, ay,
    changed: false
  };
  safeSetCapture(el.canvas, e.pointerId);
  renderList();
  updateCursor();
  requestRender();
}

function commitBox(p1, p2) {
  pushUndo(cloneAll(state.measurements));
  const m = {
    id: state.nextId++,
    type: 'box',
    x1: Math.min(p1.x, p2.x),
    y1: Math.min(p1.y, p2.y),
    x2: Math.max(p1.x, p2.x) + 1,
    y2: Math.max(p1.y, p2.y) + 1,
    color: state.color,
    visible: true
  };
  state.measurements.push(m);
  state.selectedId = m.id;
  updateButtons();
  renderList();
}

export function initCanvasEvents() {
el.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

el.canvas.addEventListener('wheel', (e) => {
  if (!state.hasImage) return;
  e.preventDefault();
  const rect = el.canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  let dy = e.deltaY;
  if (e.deltaMode === 1) dy *= 32;
  else if (e.deltaMode === 2) dy *= 400;
  dy = clamp(dy, -180, 180);
  zoomAt(state.zoom * Math.exp(-dy * 0.0018), sx, sy);
}, { passive: false });

el.canvas.addEventListener('dblclick', (e) => {
  if (!state.hasImage || state.tool !== 'select') return;
  updatePointer(e);
  const hit = hitTest(state.pointerSx, state.pointerSy);
  if (hit && hit.m.type === 'text') {
    openTextEditor(hit.m.x, hit.m.y, hit.m.id);
  }
});

el.canvas.addEventListener('pointerdown', (e) => {
  if (!state.hasImage || !e.isPrimary) return;
  if (state.textEditor) return;
  updatePointer(e);

  const isLeft = e.button === 0;
  const isMid = e.button === 1;
  const isRight = e.button === 2;

  if (state.eyedropperActive && isLeft) {
    e.preventDefault();
    updateLoupe();
    applyColor(state.currentHex);
    state.eyedropperActive = false;
    el.btnEyedropper.classList.remove('active');
    showToast('Picked color: ' + state.currentHex);
    updateCursor();
    return;
  }

  if (isMid || (isLeft && (state.spacePressed || state.tool !== 'select'))) {
    e.preventDefault();
    state.interaction = {
      mode: 'pan',
      pointerId: e.pointerId,
      startSx: state.pointerSx,
      startSy: state.pointerSy,
      origOffX: state.offsetX,
      origOffY: state.offsetY
    };
    safeSetCapture(el.canvas, e.pointerId);
    updateCursor();
    return;
  }

  if (state.tool === 'select' && (isLeft || isRight)) {
    const hit = hitTest(state.pointerSx, state.pointerSy);
    if (!hit) {
      if (isLeft) {
        if (state.selectedId !== null) {
          state.selectedId = null;
          renderList();
          requestRender();
        }
        state.interaction = {
          mode: 'pan',
          pointerId: e.pointerId,
          startSx: state.pointerSx,
          startSy: state.pointerSy,
          origOffX: state.offsetX,
          origOffY: state.offsetY
        };
        safeSetCapture(el.canvas, e.pointerId);
        updateCursor();
      }
      return;
    }

    e.preventDefault();
    const m = hit.m;
    state.selectedId = m.id;
    if (m.type === 'draw') {
      state.strokeWidth = m.strokeWidth;
      for (const wb of el.cpWidthBtns) {
        wb.classList.toggle('active', Number(wb.dataset.width) === m.strokeWidth);
      }
    }
    if (hit.part === 'body') {
      state.interaction = {
        mode: 'move',
        pointerId: e.pointerId,
        m,
        before: cloneAll(state.measurements),
        orig: cloneM(m),
        startIx: state.pointerIx,
        startIy: state.pointerIy,
        changed: false
      };
      safeSetCapture(el.canvas, e.pointerId);
      renderList();
      updateCursor();
      requestRender();
    } else {
      startHandleResize(e, hit);
    }
    return;
  }

  if (
    e.target === el.canvas &&
    e.isPrimary &&
    isRight &&
    (e.buttons & 2) === 2 &&
    !state.interaction &&
    !state.textEditor
  ) {
    e.preventDefault();

    if (state.tool === 'draw') {
      state.interaction = {
        mode: 'freehand',
        pointerId: e.pointerId,
        points: [{ x: r1(state.pointerIx), y: r1(state.pointerIy) }]
      };
      safeSetCapture(el.canvas, e.pointerId);
      requestRender();
      return;
    }

    if (state.tool === 'text') {
      const pt = snapNode(state.pointerIx, state.pointerIy);
      openTextEditor(pt.x, pt.y, null);
      return;
    }

    if (state.tool === 'line' && (e.ctrlKey || e.metaKey) && !state.draft) {
      const rays = computeAutoRays(state.pointerIx, state.pointerIy);
      if (rays) {
        pushUndo(cloneAll(state.measurements));
        const addH = e.shiftKey || rays.hLen <= rays.vLen;
        const addV = e.shiftKey || rays.vLen < rays.hLen;
        if (addH && rays.hLen > 0) {
          const m = { id: state.nextId++, type: 'line', x1: rays.left, y1: rays.py, x2: rays.right, y2: rays.py, color: state.color, visible: true };
          state.measurements.push(m);
          state.selectedId = m.id;
        }
        if (addV && rays.vLen > 0) {
          const m = { id: state.nextId++, type: 'line', x1: rays.px, y1: rays.top, x2: rays.px, y2: rays.bottom, color: state.color, visible: true };
          state.measurements.push(m);
          state.selectedId = m.id;
        }
        updateButtons();
        renderList();
        requestRender();
      }
      return;
    }

    if (state.tool === 'line') {
      if (!state.draft) {
        const edge = findSmartEdgeSnap(state.pointerIx, state.pointerIy);
        state.draft = { type: 'line', p1: { x: edge.x, y: edge.y } };
        state.interaction = { mode: 'drawDrag', pointerId: e.pointerId, startSx: state.pointerSx, startSy: state.pointerSy, dragged: false };
        safeSetCapture(el.canvas, e.pointerId);
        updateButtons();
      } else {
        const end = getSnappedLineEnd(state.draft.p1.x, state.draft.p1.y);
        if (end.x !== state.draft.p1.x || end.y !== state.draft.p1.y) {
          pushUndo(cloneAll(state.measurements));
          const m = { id: state.nextId++, type: 'line', x1: state.draft.p1.x, y1: state.draft.p1.y, x2: end.x, y2: end.y, color: state.color, visible: true };
          state.measurements.push(m);
          state.selectedId = m.id;
          renderList();
        }
        state.draft = null;
        updateButtons();
      }
      requestRender();
      return;
    }

    if (state.tool === 'box') {
      const px = snapPixel(state.pointerIx, state.pointerIy);
      if (!state.draft) {
        state.draft = { type: 'box', p1: px };
        state.interaction = { mode: 'drawDrag', pointerId: e.pointerId, startSx: state.pointerSx, startSy: state.pointerSy, dragged: false };
        safeSetCapture(el.canvas, e.pointerId);
        updateButtons();
      } else {
        commitBox(state.draft.p1, px);
        state.draft = null;
        updateButtons();
      }
      requestRender();
    }
  }
});

el.canvas.addEventListener('pointermove', (e) => {
  if (!state.hasImage) return;
  updatePointer(e);

  const inter = state.interaction;
  if (inter) {
    if (e.pointerId !== inter.pointerId) return;

    if (inter.mode === 'pan') {
      state.offsetX = inter.origOffX + (state.pointerSx - inter.startSx);
      state.offsetY = inter.origOffY + (state.pointerSy - inter.startSy);
      clampPan();
      requestRender();
      return;
    }

    if (inter.mode === 'freehand') {
      const last = inter.points[inter.points.length - 1];
      const pLastS = imageToScreen(last.x, last.y);
      if (Math.hypot(state.pointerSx - pLastS.x, state.pointerSy - pLastS.y) >= 2) {
        inter.points.push({ x: r1(state.pointerIx), y: r1(state.pointerIy) });
        requestRender();
      }
      updateLoupe();
      return;
    }

    if (inter.mode === 'drawDrag') {
      if (Math.hypot(state.pointerSx - inter.startSx, state.pointerSy - inter.startSy) >= DRAG_THRESHOLD) {
        inter.dragged = true;
      }
      updateLoupe();
      requestRender();
      return;
    }

    if (inter.mode === 'move') {
      const dx = Math.round(state.pointerIx - inter.startIx);
      const dy = Math.round(state.pointerIy - inter.startIy);
      const m = inter.m, o = inter.orig;
      if (dx !== 0 || dy !== 0) inter.changed = true;
      if (m.type === 'line' || m.type === 'box') {
        m.x1 = o.x1 + dx; m.y1 = o.y1 + dy; m.x2 = o.x2 + dx; m.y2 = o.y2 + dy;
      } else if (m.type === 'draw') {
        m.points = o.points.map((p) => ({ x: r1(p.x + dx), y: r1(p.y + dy) }));
      } else if (m.type === 'text') {
        m.x = o.x + dx; m.y = o.y + dy;
      }
      renderList();
      requestRender();
      return;
    }

    if (inter.mode === 'handle') {
      const m = inter.m;
      inter.changed = true;
      if (m.type === 'line') {
        const ox = inter.part === 'p1' ? m.x2 : m.x1;
        const oy = inter.part === 'p1' ? m.y2 : m.y1;
        const end = getSnappedLineEnd(ox, oy);
        if (inter.part === 'p1') { m.x1 = end.x; m.y1 = end.y; }
        else { m.x2 = end.x; m.y2 = end.y; }
      } else if (m.type === 'box') {
        const px = snapPixel(state.pointerIx, state.pointerIy);
        m.x1 = Math.min(inter.ax, px.x);
        m.y1 = Math.min(inter.ay, px.y);
        m.x2 = Math.max(inter.ax, px.x) + 1;
        m.y2 = Math.max(inter.ay, px.y) + 1;
      }
      renderList();
      requestRender();
      return;
    }
  }

  if (state.tool === 'select' && !state.draft) {
    const hit = hitTest(state.pointerSx, state.pointerSy);
    state.hoveredId = hit ? hit.m.id : null;
    state.hoveredPart = hit ? hit.part : null;
  } else {
    state.hoveredPart = null;
  }

  if (state.tool === 'line' && state.ctrlPressed && !state.draft) {
    state.autoRayPreview = computeAutoRays(state.pointerIx, state.pointerIy);
    state.snapInfo = null;
  } else {
    state.autoRayPreview = null;
    if (state.tool === 'line' && state.snapEnabled && !state.altPressed && !state.eyedropperActive) {
      state.snapInfo = findSmartEdgeSnap(state.pointerIx, state.pointerIy);
    } else {
      state.snapInfo = null;
    }
  }

  updateCursor();
  updateLoupe();
  requestRender();
});

el.canvas.addEventListener('pointerup', (e) => {
  const inter = state.interaction;
  if (!inter || e.pointerId !== inter.pointerId) return;

  updatePointer(e);
  safeReleaseCapture(el.canvas, inter.pointerId);

  if (inter.mode === 'freehand') {
    pushUndo(cloneAll(state.measurements));
    const m = {
      id: state.nextId++,
      type: 'draw',
      points: inter.points,
      strokeWidth: state.strokeWidth,
      color: state.color,
      visible: true
    };
    state.measurements.push(m);
    state.selectedId = m.id;
    updateButtons();
    renderList();
  } else if (inter.mode === 'drawDrag' && inter.dragged && state.draft) {
    if (state.draft.type === 'line') {
      const end = getSnappedLineEnd(state.draft.p1.x, state.draft.p1.y);
      if (end.x !== state.draft.p1.x || end.y !== state.draft.p1.y) {
        pushUndo(cloneAll(state.measurements));
        const m = { id: state.nextId++, type: 'line', x1: state.draft.p1.x, y1: state.draft.p1.y, x2: end.x, y2: end.y, color: state.color, visible: true };
        state.measurements.push(m);
        state.selectedId = m.id;
        renderList();
      }
    } else if (state.draft.type === 'box') {
      commitBox(state.draft.p1, snapPixel(state.pointerIx, state.pointerIy));
    }
    state.draft = null;
    updateButtons();
  } else if ((inter.mode === 'move' || inter.mode === 'handle') && inter.changed) {
    pushUndo(inter.before);
  }

  state.interaction = null;
  updateCursor();
  requestRender();
  scheduleSave();
});

el.canvas.addEventListener('pointercancel', resetDraftAndInteraction);
el.canvas.addEventListener('pointerleave', () => {
  state.pointerInside = false;
  state.snapInfo = null;
  state.autoRayPreview = null;
  requestRender();
});

window.addEventListener('blur', resetDraftAndInteraction);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) resetDraftAndInteraction();
});
}
