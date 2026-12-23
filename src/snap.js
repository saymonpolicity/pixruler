import { state } from './state.js';
import { clamp } from './utils.js';
import { snapNode } from './coords.js';

export function perceptualColorDiff(idx1, idx2) {
  const d = state.pixelData.data;
  const r1 = d[idx1], g1 = d[idx1 + 1], b1 = d[idx1 + 2], a1 = d[idx1 + 3];
  const r2 = d[idx2], g2 = d[idx2 + 1], b2 = d[idx2 + 2], a2 = d[idx2 + 3];
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  const da = (a1 - a2) * 0.85;
  const redmean = Math.sqrt(
    (2 + rMean / 256) * dr * dr +
    4 * dg * dg +
    (2 + (255 - rMean) / 256) * db * db +
    da * da
  ) / 3.0;
  const avgLum = (0.299 * (r1 + r2) + 0.587 * (g1 + g2) + 0.114 * (b1 + b2)) / 510;
  const darkBoost = 1 + (1 - avgLum) * 0.65;
  return redmean * darkBoost;
}

export function perceptualDiffAt(x1, y1, x2, y2) {
  if (x1 < 0 || y1 < 0 || x1 >= state.imgW || y1 >= state.imgH) return 0;
  if (x2 < 0 || y2 < 0 || x2 >= state.imgW || y2 >= state.imgH) return 0;
  return perceptualColorDiff((y1 * state.imgW + x1) * 4, (y2 * state.imgW + x2) * 4);
}

export function findSmartEdgeSnap(ix, iy) {
  const base = snapNode(ix, iy);
  if (!state.hasImage || !state.pixelData || !state.snapEnabled || state.altPressed) {
    return { x: base.x, y: base.y, snappedX: false, snappedY: false };
  }

  const rImg = clamp(Math.round(9 / state.zoom), 1, 5);
  const THRESH = 8.0;
  const sampleY = clamp(Math.floor(iy), 0, state.imgH - 1);
  const sampleX = clamp(Math.floor(ix), 0, state.imgW - 1);

  const xStart = Math.max(1, base.x - rImg - 1);
  const xEnd = Math.min(state.imgW - 1, base.x + rImg + 1);
  const gx = new Array(xEnd - xStart + 1);
  for (let x = xStart; x <= xEnd; x++) {
    const gRow = perceptualDiffAt(x - 1, sampleY, x, sampleY);
    let sum = 0;
    let cnt = 0;
    for (let dy = -1; dy <= 1; dy++) {
      const sy = sampleY + dy;
      if (sy >= 0 && sy < state.imgH) {
        sum += perceptualDiffAt(x - 1, sy, x, sy);
        cnt++;
      }
    }
    const gAvg3 = sum / Math.max(1, cnt);
    gx[x - xStart] = Math.max(gRow, gAvg3 * 0.9);
  }

  const peaksX = [];
  for (let i = 0; i < gx.length; i++) {
    const x = xStart + i;
    if (Math.abs(x - ix) > rImg + 0.5) continue;
    const g = gx[i];
    if (g < THRESH) continue;
    const prev = i > 0 ? gx[i - 1] : 0;
    const next = i < gx.length - 1 ? gx[i + 1] : 0;
    if (g >= prev && g >= next) {
      peaksX.push({ pos: x, g, dist: Math.abs(x - ix) });
    }
  }

  let bestX = base.x;
  let snappedX = false;
  if (peaksX.length > 0) {
    peaksX.sort((a, b) => a.dist - b.dist);
    let chosen = peaksX[0];
    for (let i = 1; i < peaksX.length; i++) {
      const p = peaksX[i];
      if (p.dist <= peaksX[0].dist + 0.6 && p.g > chosen.g * 1.5) {
        chosen = p;
      }
    }
    bestX = chosen.pos;
    snappedX = true;
  }

  const yStart = Math.max(1, base.y - rImg - 1);
  const yEnd = Math.min(state.imgH - 1, base.y + rImg + 1);
  const gy = new Array(yEnd - yStart + 1);
  for (let y = yStart; y <= yEnd; y++) {
    const gCol = perceptualDiffAt(sampleX, y - 1, sampleX, y);
    let sum = 0;
    let cnt = 0;
    for (let dx = -1; dx <= 1; dx++) {
      const sx = sampleX + dx;
      if (sx >= 0 && sx < state.imgW) {
        sum += perceptualDiffAt(sx, y - 1, sx, y);
        cnt++;
      }
    }
    const gAvg3 = sum / Math.max(1, cnt);
    gy[y - yStart] = Math.max(gCol, gAvg3 * 0.9);
  }

  const peaksY = [];
  for (let i = 0; i < gy.length; i++) {
    const y = yStart + i;
    if (Math.abs(y - iy) > rImg + 0.5) continue;
    const g = gy[i];
    if (g < THRESH) continue;
    const prev = i > 0 ? gy[i - 1] : 0;
    const next = i < gy.length - 1 ? gy[i + 1] : 0;
    if (g >= prev && g >= next) {
      peaksY.push({ pos: y, g, dist: Math.abs(y - iy) });
    }
  }

  let bestY = base.y;
  let snappedY = false;
  if (peaksY.length > 0) {
    peaksY.sort((a, b) => a.dist - b.dist);
    let chosen = peaksY[0];
    for (let i = 1; i < peaksY.length; i++) {
      const p = peaksY[i];
      if (p.dist <= peaksY[0].dist + 0.6 && p.g > chosen.g * 1.5) {
        chosen = p;
      }
    }
    bestY = chosen.pos;
    snappedY = true;
  }

  return { x: bestX, y: bestY, snappedX, snappedY };
}

export function computeAutoRays(ix, iy) {
  if (!state.hasImage || !state.pixelData) return null;
  const px = Math.floor(ix);
  const py = Math.floor(iy);
  if (px < 0 || py < 0 || px >= state.imgW || py >= state.imgH) return null;

  const SEED_THRESH = 10.5;
  const STEP_THRESH = 8.0;
  const W = state.imgW;
  const H = state.imgH;
  const seedIdx = (py * W + px) * 4;

  const isSame = (nx, ny, cx, cy) => {
    const ni = (ny * W + nx) * 4;
    const ci = (cy * W + cx) * 4;
    return perceptualColorDiff(seedIdx, ni) < SEED_THRESH && perceptualColorDiff(ci, ni) < STEP_THRESH;
  };

  let left = px;
  while (left > 0 && isSame(left - 1, py, left, py)) left--;

  let right = px + 1;
  while (right < W && isSame(right, py, right - 1, py)) right++;

  let top = py;
  while (top > 0 && isSame(px, top - 1, px, top)) top--;

  let bottom = py + 1;
  while (bottom < H && isSame(px, bottom, px, bottom - 1)) bottom++;

  return { px, py, left, right, top, bottom, hLen: right - left, vLen: bottom - top };
}

export function applyAngleSnap(x1, y1, x2, y2, forceShift) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return { x: x2, y: y2 };
  const deg = Math.atan2(dy, dx) * (180 / Math.PI);
  const nearest = Math.round(deg / 45) * 45;
  if (!forceShift && Math.abs(deg - nearest) >= 4) return { x: x2, y: y2 };

  const mod = ((nearest % 180) + 180) % 180;
  let rx = x2;
  let ry = y2;
  if (mod === 0) { ry = y1; }
  else if (mod === 90) { rx = x1; }
  else {
    const m = Math.max(Math.abs(dx), Math.abs(dy));
    rx = x1 + Math.sign(dx || 1) * m;
    ry = y1 + Math.sign(dy || 1) * m;
  }
  return { x: clamp(rx, 0, state.imgW), y: clamp(ry, 0, state.imgH) };
}
