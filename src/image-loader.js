import { el, imgCanvas, imgCtx, state } from './state.js';
import { showToast, updateButtons } from './utils.js';
import { updateLoupe } from './loupe.js';
import { resetZoom } from './viewport.js';
import { closeTextEditor, renderList, resetDraftAndInteraction } from './ui.js';
import { saveImageToSession, saveSessionNow } from './session.js';

export function setImage(source, w, h) {
  state.imgW = w;
  state.imgH = h;
  imgCanvas.width = w;
  imgCanvas.height = h;
  imgCtx.imageSmoothingEnabled = false;
  imgCtx.clearRect(0, 0, w, h);
  imgCtx.drawImage(source, 0, 0, w, h);
  state.pixelData = imgCtx.getImageData(0, 0, w, h);

  state.hasImage = true;
  state.measurements = [];
  state.selectedId = null;
  state.hoveredId = null;
  state.hoveredPart = null;
  state.undoStack = [];
  state.redoStack = [];
  state.hideAll = false;
  closeTextEditor();
  resetDraftAndInteraction();

  el.emptyState.classList.add('hidden');
  updateButtons();
  renderList();
  resetZoom();
  updateLoupe();
  saveImageToSession();
  saveSessionNow();
}

export function loadFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    showToast('Please select an image file');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      setImage(img, img.naturalWidth, img.naturalHeight);
      showToast(`Loaded: ${img.naturalWidth}×${img.naturalHeight} px`);
    };
    img.onerror = () => showToast('Failed to read image');
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

export function initImageLoader() {
el.fileInput.addEventListener('change', (e) => {
  const f = e.target.files && e.target.files[0];
  if (f) loadFile(f);
  el.fileInput.value = '';
});

window.addEventListener('paste', (e) => {
  if (state.textEditor) return;
  const items = e.clipboardData && e.clipboardData.items;
  if (!items) return;
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      const f = item.getAsFile();
      if (f) { e.preventDefault(); loadFile(f); return; }
    }
  }
});

window.addEventListener('dragover', (e) => { e.preventDefault(); el.dropOverlay.classList.add('visible'); });
window.addEventListener('dragleave', (e) => { if (e.relatedTarget === null) el.dropOverlay.classList.remove('visible'); });
window.addEventListener('drop', (e) => {
  e.preventDefault();
  el.dropOverlay.classList.remove('visible');
  const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (f) loadFile(f);
});
}
