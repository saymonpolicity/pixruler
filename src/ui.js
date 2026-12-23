import { el, state } from './state.js';
import { clamp, cloneAll, copyText, escapeHtml, getCopyValue, getCoordsText, getLabel, getTypeCode, pushUndo, safeReleaseCapture, showToast, updateButtons } from './utils.js';
import { getVisibleWidth, imageToScreen } from './coords.js';
import { hitTest } from './hit-test.js';
import { requestRender } from './renderer.js';
import { scheduleSave } from './session.js';

export function undo() {
  if (!state.undoStack.length) return;
  state.redoStack.push(cloneAll(state.measurements));
  state.measurements = state.undoStack.pop();
  if (state.selectedId && !state.measurements.some((m) => m.id === state.selectedId)) {
    state.selectedId = null;
  }
  updateButtons();
  renderList();
  requestRender();
  scheduleSave();
  showToast('Undone');
}

export function redo() {
  if (!state.redoStack.length) return;
  state.undoStack.push(cloneAll(state.measurements));
  state.measurements = state.redoStack.pop();
  if (state.selectedId && !state.measurements.some((m) => m.id === state.selectedId)) {
    state.selectedId = null;
  }
  updateButtons();
  renderList();
  requestRender();
  scheduleSave();
  showToast('Redone');
}

export function resetDraftAndInteraction() {
  if (state.interaction && state.interaction.pointerId != null) {
    safeReleaseCapture(el.canvas, state.interaction.pointerId);
  }
  state.interaction = null;
  state.draft = null;
  state.snapInfo = null;
  state.autoRayPreview = null;
  updateButtons();
  updateCursor();
  requestRender();
}

export function setSidebarCollapsed(collapsed) {
  state.sidebarCollapsed = collapsed;
  el.workspace.classList.toggle('sidebar-collapsed', collapsed);
  el.sidebar.classList.toggle('collapsed', collapsed);
  el.btnExpandSidebar.classList.toggle('visible', collapsed);
  el.btnExpandSidebar.setAttribute('aria-hidden', String(!collapsed));
  el.btnExpandSidebar.tabIndex = collapsed ? 0 : -1;
  window.dispatchEvent(new CustomEvent('pixruler:sidebar'));
  scheduleSave();
}

let ttTimer = null;
let ttActiveEl = null;
let ttWarm = false;
let ttWarmTimer = null;

export function showTooltipFor(target) {
  const label = target.getAttribute('data-tip');
  if (!label) return;
  const kbd = target.getAttribute('data-tip-kbd');
  const pos = target.getAttribute('data-tip-pos') || 'top';

  el.tooltip.innerHTML = '';
  const txt = document.createElement('span');
  txt.textContent = label;
  el.tooltip.appendChild(txt);
  if (kbd) {
    const k = document.createElement('span');
    k.className = 'tt-kbd';
    k.textContent = kbd;
    el.tooltip.appendChild(k);
  }

  el.tooltip.classList.toggle('instant', ttWarm);
  const r = target.getBoundingClientRect();
  el.tooltip.style.visibility = 'hidden';
  el.tooltip.classList.add('visible');
  const tw = el.tooltip.offsetWidth;
  const th = el.tooltip.offsetHeight;
  el.tooltip.style.visibility = '';

  let x = r.left + r.width / 2 - tw / 2;
  let y = r.top - th - 8;
  let origin = 'bottom center';

  if (pos === 'bottom') {
    y = r.bottom + 8;
    origin = 'top center';
  } else if (pos === 'right') {
    x = r.right + 8;
    y = r.top + r.height / 2 - th / 2;
    origin = 'left center';
  } else if (pos === 'left') {
    x = r.left - tw - 8;
    y = r.top + r.height / 2 - th / 2;
    origin = 'right center';
  }

  x = clamp(x, 8, Math.max(8, window.innerWidth - tw - 8));
  y = clamp(y, 8, Math.max(8, window.innerHeight - th - 8));

  el.tooltip.style.setProperty('--tt-origin', origin);
  el.tooltip.style.left = Math.round(x) + 'px';
  el.tooltip.style.top = Math.round(y) + 'px';
  el.tooltip.classList.add('visible');
}

export function hideTooltip() {
  if (ttTimer) { clearTimeout(ttTimer); ttTimer = null; }
  if (ttActiveEl) {
    ttActiveEl = null;
    el.tooltip.classList.remove('visible');
    if (ttWarmTimer) clearTimeout(ttWarmTimer);
    ttWarmTimer = setTimeout(() => { ttWarm = false; }, 350);
  }
}

export function initTooltips() {
document.addEventListener('pointerover', (e) => {
  const t = e.target.closest && e.target.closest('[data-tip]');
  if (!t || t === ttActiveEl) return;
  if (ttTimer) clearTimeout(ttTimer);
  if (ttWarmTimer) clearTimeout(ttWarmTimer);
  ttActiveEl = t;
  if (ttWarm) {
    showTooltipFor(t);
  } else {
    ttTimer = setTimeout(() => {
      if (ttActiveEl === t) {
        ttWarm = true;
        showTooltipFor(t);
      }
    }, 400);
  }
});

document.addEventListener('pointerout', (e) => {
  if (!ttActiveEl) return;
  const related = e.relatedTarget;
  if (related && ttActiveEl.contains(related)) return;
  hideTooltip();
});

document.addEventListener('pointerdown', hideTooltip);
}

export function updateDockIndicator(instant = false) {
  const activeBtn = el.toolBtns.find((b) => b.dataset.tool === state.tool);
  if (!activeBtn) return;
  const x = activeBtn.offsetLeft;
  el.dockIndicator.classList.toggle('instant', instant);
  el.dockIndicator.style.width = activeBtn.offsetWidth + 'px';
  el.dockIndicator.style.transform = `translateX(${x}px)`;
  if (instant) {
    void el.dockIndicator.offsetWidth;
    el.dockIndicator.classList.remove('instant');
  }
}

export function openTextEditor(x, y, editId = null) {
  const sp = imageToScreen(x, y);
  const left = clamp(sp.x + 10, 16, Math.max(16, getVisibleWidth() - 260));
  const top = clamp(sp.y - 24, 16, Math.max(16, state.viewH - 170));

  let existingText = '';
  if (editId !== null) {
    const m = state.measurements.find((item) => item.id === editId);
    if (m) existingText = m.text;
  }

  state.textEditor = { x, y, editId };
  el.textEditorBox.style.left = left + 'px';
  el.textEditorBox.style.top = top + 'px';
  el.textEditorInput.value = existingText;
  el.textEditorBox.classList.add('visible');
  setTimeout(() => {
    el.textEditorInput.focus();
    el.textEditorInput.select();
  }, 0);
}

export function closeTextEditor() {
  state.textEditor = null;
  el.textEditorBox.classList.remove('visible');
  el.textEditorInput.value = '';
}

export function saveTextEditor() {
  if (!state.textEditor) return;
  const val = el.textEditorInput.value.trim();
  const { x, y, editId } = state.textEditor;
  closeTextEditor();
  if (!val) return;

  pushUndo(cloneAll(state.measurements));
  if (editId !== null) {
    const m = state.measurements.find((item) => item.id === editId);
    if (m) m.text = val;
  } else {
    const m = {
      id: state.nextId++,
      type: 'text',
      x, y,
      text: val,
      color: state.color,
      visible: true
    };
    state.measurements.push(m);
    state.selectedId = m.id;
  }
  updateButtons();
  renderList();
  requestRender();
  scheduleSave();
}

export function renderList() {
  el.mCount.textContent = String(state.measurements.length);
  el.mList.innerHTML = '';

  if (state.measurements.length === 0) {
    el.mList.innerHTML = '<div class="list-empty">No measurements yet.<br>Right-click on the canvas to start.</div>';
    return;
  }

  for (const m of state.measurements) {
    const card = document.createElement('div');
    card.className = 'm-card';
    if (m.id === state.selectedId) card.classList.add('selected');
    if (!m.visible) card.classList.add('is-hidden');

    card.addEventListener('mouseenter', () => { state.hoveredId = m.id; requestRender(); });
    card.addEventListener('mouseleave', () => {
      if (state.hoveredId === m.id) { state.hoveredId = null; requestRender(); }
    });
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      state.selectedId = m.id;
      if (m.type === 'draw') {
        state.strokeWidth = m.strokeWidth;
        for (const wb of el.cpWidthBtns) {
          wb.classList.toggle('active', Number(wb.dataset.width) === m.strokeWidth);
        }
      }
      renderList();
      requestRender();
    });

    const top = document.createElement('div');
    top.className = 'm-top';
    top.innerHTML = `
      <span class="m-color" style="background:${m.color}"></span>
      <span class="m-badge mono">${getTypeCode(m)}</span>
      <span class="m-val mono">${escapeHtml(getLabel(m))}</span>
    `;

    const bot = document.createElement('div');
    bot.className = 'm-bot';

    const coords = document.createElement('span');
    coords.className = 'm-coords mono';
    coords.textContent = getCoordsText(m);

    const acts = document.createElement('div');
    acts.className = 'm-acts';

    if (m.type === 'text') {
      const editBtn = document.createElement('button');
      editBtn.className = 'mini-btn';
      editBtn.type = 'button';
      editBtn.setAttribute('aria-label', 'Edit note');
      editBtn.setAttribute('data-tip', 'Edit Note');
      editBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
      editBtn.addEventListener('click', () => openTextEditor(m.x, m.y, m.id));
      acts.appendChild(editBtn);
    }

    const eyeBtn = document.createElement('button');
    eyeBtn.className = 'mini-btn';
    eyeBtn.type = 'button';
    eyeBtn.setAttribute('aria-label', m.visible ? 'Hide measurement' : 'Show measurement');
    eyeBtn.setAttribute('data-tip', m.visible ? 'Hide' : 'Show');
    eyeBtn.innerHTML = m.visible
      ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>'
      : '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.8 21.8 0 0 1 5.06-5.94"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
    eyeBtn.addEventListener('click', () => {
      pushUndo(cloneAll(state.measurements));
      m.visible = !m.visible;
      renderList();
      requestRender();
      scheduleSave();
    });

    const copyBtn = document.createElement('button');
    copyBtn.className = 'mini-btn';
    copyBtn.type = 'button';
    copyBtn.setAttribute('aria-label', 'Copy value');
    copyBtn.setAttribute('data-tip', 'Copy');
    copyBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
    copyBtn.addEventListener('click', () => copyText(getCopyValue(m)));

    const delBtn = document.createElement('button');
    delBtn.className = 'mini-btn';
    delBtn.type = 'button';
    delBtn.setAttribute('aria-label', 'Delete measurement');
    delBtn.setAttribute('data-tip', 'Delete');
    delBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>';
    delBtn.addEventListener('click', () => {
      pushUndo(cloneAll(state.measurements));
      state.measurements = state.measurements.filter((x) => x.id !== m.id);
      if (state.selectedId === m.id) state.selectedId = null;
      updateButtons();
      renderList();
      requestRender();
      scheduleSave();
    });

    acts.appendChild(eyeBtn);
    acts.appendChild(copyBtn);
    acts.appendChild(delBtn);

    bot.appendChild(coords);
    bot.appendChild(acts);
    card.appendChild(top);
    card.appendChild(bot);
    el.mList.appendChild(card);
  }
}

export function setTool(tool, fromKeyboard = false) {
  state.tool = tool;
  state.eyedropperActive = false;
  el.btnEyedropper.classList.remove('active');
  resetDraftAndInteraction();
  closeTextEditor();
  for (const b of el.toolBtns) {
    const act = b.dataset.tool === tool;
    b.classList.toggle('active', act);
    b.setAttribute('aria-checked', String(act));
  }
  updateDockIndicator(fromKeyboard);
  updateCursor();
  scheduleSave();
}

export function updateCursor() {
  if (!state.hasImage) { el.canvas.style.cursor = 'default'; return; }
  if (state.eyedropperActive || state.tool === 'draw') { el.canvas.style.cursor = 'crosshair'; return; }
  if (state.interaction && state.interaction.mode === 'pan') { el.canvas.style.cursor = 'grabbing'; return; }
  if (state.spacePressed || state.tool === 'hand') { el.canvas.style.cursor = 'grab'; return; }

  if (state.tool === 'select') {
    const hit = hitTest(state.pointerSx, state.pointerSy);
    if (hit) {
      if (hit.part === 'tl' || hit.part === 'br') { el.canvas.style.cursor = 'nwse-resize'; return; }
      if (hit.part === 'tr' || hit.part === 'bl') { el.canvas.style.cursor = 'nesw-resize'; return; }
      el.canvas.style.cursor = hit.part === 'body' ? (hit.m.id === state.selectedId ? 'move' : 'pointer') : 'crosshair';
      return;
    }
  }
  el.canvas.style.cursor = 'grab';
}

export function toggleHideAll() {
  state.hideAll = !state.hideAll;
  updateButtons();
  requestRender();
  scheduleSave();
}

export function initUI() {
  el.btnCollapseSidebar.addEventListener('click', () => setSidebarCollapsed(true));
  el.btnExpandSidebar.addEventListener('click', () => setSidebarCollapsed(false));
  el.btnTextSave.addEventListener('click', saveTextEditor);
  el.btnTextCancel.addEventListener('click', closeTextEditor);
  el.textEditorInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeTextEditor();
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      saveTextEditor();
    }
  });
  initTooltips();
}
