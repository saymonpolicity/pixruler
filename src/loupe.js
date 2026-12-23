import { el, loupeCtx, state, LOUPE_GRID, LOUPE_CELL } from './state.js';
import { clamp, rgbToHex } from './utils.js';

export function updateLoupe() {
  loupeCtx.imageSmoothingEnabled = false;
  loupeCtx.fillStyle = '#09090b';
  loupeCtx.fillRect(0, 0, el.loupe.width, el.loupe.height);

  if (!state.hasImage || !state.pixelData) {
    el.infoX.textContent = '—';
    el.infoY.textContent = '—';
    el.infoHex.textContent = '#000000';
    el.infoRgb.textContent = 'RGB(0, 0, 0)';
    el.hexDot.style.background = '#09090b';
    return;
  }

  const px = clamp(Math.floor(state.pointerIx), 0, state.imgW - 1);
  const py = clamp(Math.floor(state.pointerIy), 0, state.imgH - 1);
  const half = Math.floor(LOUPE_GRID / 2);
  const d = state.pixelData.data;

  for (let dy = -half; dy <= half; dy++) {
    for (let dx = -half; dx <= half; dx++) {
      const sx = px + dx;
      const sy = py + dy;
      const cx = (dx + half) * LOUPE_CELL;
      const cy = (dy + half) * LOUPE_CELL;
      if (sx < 0 || sy < 0 || sx >= state.imgW || sy >= state.imgH) {
        loupeCtx.fillStyle = (dx + dy) % 2 === 0 ? '#111113' : '#18181b';
        loupeCtx.fillRect(cx, cy, LOUPE_CELL, LOUPE_CELL);
      } else {
        const i = (sy * state.imgW + sx) * 4;
        loupeCtx.fillStyle = `rgba(${d[i]},${d[i + 1]},${d[i + 2]},${d[i + 3] / 255})`;
        loupeCtx.fillRect(cx, cy, LOUPE_CELL, LOUPE_CELL);
      }
    }
  }

  loupeCtx.strokeStyle = 'rgba(255,255,255,0.08)';
  loupeCtx.lineWidth = 1;
  for (let i = 1; i < LOUPE_GRID; i++) {
    const p = i * LOUPE_CELL + 0.5;
    loupeCtx.beginPath(); loupeCtx.moveTo(p, 0); loupeCtx.lineTo(p, 110); loupeCtx.stroke();
    loupeCtx.beginPath(); loupeCtx.moveTo(0, p); loupeCtx.lineTo(110, p); loupeCtx.stroke();
  }

  loupeCtx.strokeStyle = '#f4f4f5';
  loupeCtx.lineWidth = 1.5;
  loupeCtx.strokeRect(half * LOUPE_CELL + 0.75, half * LOUPE_CELL + 0.75, LOUPE_CELL - 1.5, LOUPE_CELL - 1.5);

  const idx = (py * state.imgW + px) * 4;
  const r = d[idx], g = d[idx + 1], b = d[idx + 2];
  const hex = rgbToHex(r, g, b);
  const rgb = `RGB(${r}, ${g}, ${b})`;

  state.currentHex = hex;
  state.currentRgb = rgb;
  el.infoX.textContent = String(px);
  el.infoY.textContent = String(py);
  el.infoHex.textContent = hex;
  el.infoRgb.textContent = rgb;
  el.hexDot.style.background = hex;
}
