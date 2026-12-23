import { el, ctx, imgCanvas, checkerPattern, state } from './state.js';
import { getDrawBounds, getLabel, hexToRgba, showToast } from './utils.js';
import { imageToScreen } from './coords.js';
import { findSmartEdgeSnap, applyAngleSnap } from './snap.js';

export function drawPill(g, text, x, y, bg, fg, border, fontSize = 11) {
  g.save();
  g.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  const padX = Math.max(6, Math.round(fontSize * 0.55));
  const h = Math.round(fontSize * 1.65);
  const w = Math.ceil(g.measureText(text).width) + padX * 2;
  const rx = Math.round(x - w / 2);
  const ry = Math.round(y - h / 2);

  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(rx, ry, w, h, 5);
  g.fill();
  if (border) {
    g.strokeStyle = border;
    g.lineWidth = 1;
    g.stroke();
  }
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, rx + w / 2, ry + h / 2 + 0.5);
  g.restore();
}

export function drawSquareHandle(g, sx, sy, color) {
  g.save();
  g.fillStyle = '#09090b';
  g.strokeStyle = color || '#f4f4f5';
  g.lineWidth = 1.75;
  g.fillRect(sx - 4, sy - 4, 8, 8);
  g.strokeRect(sx - 4, sy - 4, 8, 8);
  g.restore();
}

export function drawFreehandStroke(g, points, toScreen, color, lineWidth) {
  if (!points || points.length === 0) return;
  g.save();
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = lineWidth;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  const pts = points.map((p) => toScreen(p.x, p.y));
  if (pts.length === 1) {
    g.beginPath();
    g.arc(pts[0].x, pts[0].y, lineWidth / 2, 0, Math.PI * 2);
    g.fill();
  } else if (pts.length === 2) {
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    g.lineTo(pts[1].x, pts[1].y);
    g.stroke();
  } else {
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = (pts[i].x + pts[i + 1].x) * 0.5;
      const midY = (pts[i].y + pts[i + 1].y) * 0.5;
      g.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    }
    const last = pts[pts.length - 1];
    g.lineTo(last.x, last.y);
    g.stroke();
  }
  g.restore();
}

export function drawMeasurement(g, m, toScreen, scale, isExport, isSel, isHov) {
  const fontSize = isExport ? Math.max(11, Math.min(18, Math.round(state.imgW / 58))) : 11;
  const lw = isExport ? Math.max(1.5, fontSize / 8) : (isSel || isHov ? 2 : 1.5);
  const col = m.color || '#FFFFFF';

  g.save();
  if (m.type === 'line') {
    const p1 = toScreen(m.x1, m.y1);
    const p2 = toScreen(m.x2, m.y2);

    g.strokeStyle = col;
    g.lineWidth = lw;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(p1.x, p1.y);
    g.lineTo(p2.x, p2.y);
    g.stroke();

    g.fillStyle = col;
    g.beginPath(); g.arc(p1.x, p1.y, isExport ? lw * 1.4 : 2.6, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(p2.x, p2.y, isExport ? lw * 1.4 : 2.6, 0, Math.PI * 2); g.fill();

    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const d = Math.hypot(dx, dy) || 1;
    const off = fontSize * 1.45;
    drawPill(g, getLabel(m), mx + (-dy / d) * off, my + (dx / d) * off, 'rgba(9,9,11,0.92)', '#f4f4f5', col, fontSize);

    if (!isExport && isSel) {
      drawSquareHandle(g, p1.x, p1.y, col);
      drawSquareHandle(g, p2.x, p2.y, col);
    }
  } else if (m.type === 'box') {
    const p1 = toScreen(m.x1, m.y1);
    const p2 = toScreen(m.x2, m.y2);
    const x = Math.min(p1.x, p2.x);
    const y = Math.min(p1.y, p2.y);
    const w = Math.abs(p2.x - p1.x);
    const h = Math.abs(p2.y - p1.y);

    g.fillStyle = hexToRgba(col, isSel ? 0.11 : 0.05);
    g.fillRect(x, y, w, h);

    g.strokeStyle = col;
    g.lineWidth = isExport ? Math.max(1, fontSize / 9) : 1.25;
    g.setLineDash([4, 3]);
    g.strokeRect(x, y, w, h);

    g.beginPath();
    if (h >= w) { g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); }
    else { g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); }
    g.stroke();
    g.setLineDash([]);

    drawPill(g, getLabel(m), x + w / 2, y - fontSize * 1.2, 'rgba(9,9,11,0.92)', '#f4f4f5', col, fontSize);

    if (!isExport && isSel) {
      drawSquareHandle(g, x, y, col);
      drawSquareHandle(g, x + w, y, col);
      drawSquareHandle(g, x, y + h, col);
      drawSquareHandle(g, x + w, y + h, col);
    }
  } else if (m.type === 'draw') {
    const inkW = isExport ? Math.max(1.5, m.strokeWidth) : Math.max(1.5, m.strokeWidth * scale);
    drawFreehandStroke(g, m.points, toScreen, col, inkW);
    if (!isExport && (isSel || isHov) && m.points.length > 0) {
      const b = getDrawBounds(m.points);
      const p1 = toScreen(b.minX, b.minY);
      const p2 = toScreen(b.maxX, b.maxY);
      const pad = Math.max(6, inkW * 0.6 + 4);
      g.strokeStyle = isSel ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.28)';
      g.lineWidth = 1;
      g.setLineDash([3, 3]);
      g.strokeRect(p1.x - pad, p1.y - pad, (p2.x - p1.x) + pad * 2, (p2.y - p1.y) + pad * 2);
      g.setLineDash([]);
    }
  } else if (m.type === 'text') {
    const p = toScreen(m.x, m.y);
    const lines = (m.text || '').split('\n');
    g.font = `500 ${fontSize}px "DM Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    const lineH = Math.round(fontSize * 1.45);
    const padX = 9;
    const padY = 6;
    let maxW = 0;
    for (const ln of lines) maxW = Math.max(maxW, Math.ceil(g.measureText(ln).width));
    const boxW = Math.max(36, maxW + padX * 2);
    const boxH = lines.length * lineH + padY * 2;
    const bx = Math.round(p.x + 10);
    const by = Math.round(p.y - boxH / 2);

    g.strokeStyle = col;
    g.lineWidth = 1.25;
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(bx, p.y);
    g.stroke();

    g.fillStyle = col;
    g.beginPath();
    g.arc(p.x, p.y, 3, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = 'rgba(17,17,19,0.95)';
    g.beginPath();
    g.roundRect(bx, by, boxW, boxH, 6);
    g.fill();
    g.strokeStyle = isSel ? '#ffffff' : col;
    g.lineWidth = isSel ? 1.75 : 1;
    g.stroke();

    g.fillStyle = '#f4f4f5';
    g.textAlign = 'left';
    g.textBaseline = 'top';
    lines.forEach((ln, idx) => {
      g.fillText(ln, bx + padX, by + padY + idx * lineH + 1);
    });

    if (!isExport && isSel) {
      drawSquareHandle(g, p.x, p.y, col);
    }
  }
  g.restore();
}

export function render() {
  state.rafPending = false;
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, state.viewW, state.viewH);

  if (!state.hasImage) return;

  const ix = state.offsetX;
  const iy = state.offsetY;
  const iw = state.imgW * state.zoom;
  const ih = state.imgH * state.zoom;

  ctx.fillStyle = checkerPattern;
  ctx.fillRect(ix, iy, iw, ih);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(imgCanvas, ix, iy, iw, ih);

  if (state.showGrid && state.zoom >= 6) {
    const startX = Math.max(0, Math.floor(-state.offsetX / state.zoom));
    const endX = Math.min(state.imgW, Math.ceil((state.viewW - state.offsetX) / state.zoom));
    const startY = Math.max(0, Math.floor(-state.offsetY / state.zoom));
    const endY = Math.min(state.imgH, Math.ceil((state.viewH - state.offsetY) / state.zoom));

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.11)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startX; x <= endX; x++) {
      const sx = Math.round(x * state.zoom + state.offsetX) + 0.5;
      ctx.moveTo(sx, Math.max(iy, 0));
      ctx.lineTo(sx, Math.min(iy + ih, state.viewH));
    }
    for (let y = startY; y <= endY; y++) {
      const sy = Math.round(y * state.zoom + state.offsetY) + 0.5;
      ctx.moveTo(Math.max(ix, 0), sy);
      ctx.lineTo(Math.min(ix + iw, state.viewW), sy);
    }
    ctx.stroke();
    ctx.restore();
  }

  if (state.showCrosshair && state.pointerInside && !state.eyedropperActive) {
    const px = Math.floor(state.pointerIx);
    const py = Math.floor(state.pointerIy);
    if (px >= 0 && py >= 0 && px < state.imgW && py < state.imgH) {
      const sx = px * state.zoom + state.offsetX;
      const sy = py * state.zoom + state.offsetY;
      ctx.save();
      ctx.strokeStyle = 'rgba(244,244,245,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ix, sy + state.zoom / 2);
      ctx.lineTo(ix + iw, sy + state.zoom / 2);
      ctx.moveTo(sx + state.zoom / 2, iy);
      ctx.lineTo(sx + state.zoom / 2, iy + ih);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(244,244,245,0.85)';
      ctx.lineWidth = state.zoom >= 4 ? 1.5 : 1;
      ctx.strokeRect(sx, sy, state.zoom, state.zoom);

      drawPill(ctx, `X:${px}`, sx + state.zoom / 2, Math.max(14, iy - 14), 'rgba(17,17,19,0.92)', '#f4f4f5', 'rgba(255,255,255,0.16)', 10);
      drawPill(ctx, `Y:${py}`, Math.max(26, ix - 26), sy + state.zoom / 2, 'rgba(17,17,19,0.92)', '#f4f4f5', 'rgba(255,255,255,0.16)', 10);
      ctx.restore();
    }
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(Math.round(ix) + 0.5, Math.round(iy) + 0.5, Math.round(iw) - 1, Math.round(ih) - 1);

  if (!state.hideAll) {
    for (const m of state.measurements) {
      if (!m.visible) continue;
      drawMeasurement(ctx, m, imageToScreen, state.zoom, false, m.id === state.selectedId, m.id === state.hoveredId);
    }

    if (state.draft) {
      const d = state.draft;
      if (d.type === 'line') {
        const snapped = getSnappedLineEnd(d.p1.x, d.p1.y);
        drawMeasurement(ctx, { type: 'line', x1: d.p1.x, y1: d.p1.y, x2: snapped.x, y2: snapped.y, color: state.color }, imageToScreen, state.zoom, false, false, true);
        const sp = imageToScreen(d.p1.x, d.p1.y);
        drawSquareHandle(ctx, sp.x, sp.y, state.color);
      } else if (d.type === 'box') {
        const px = snapPixel(state.pointerIx, state.pointerIy);
        drawMeasurement(ctx, {
          type: 'box',
          x1: Math.min(d.p1.x, px.x),
          y1: Math.min(d.p1.y, px.y),
          x2: Math.max(d.p1.x, px.x) + 1,
          y2: Math.max(d.p1.y, px.y) + 1,
          color: state.color
        }, imageToScreen, state.zoom, false, false, true);
      }
    }

    if (state.interaction && state.interaction.mode === 'freehand') {
      const inkW = Math.max(1.5, state.strokeWidth * state.zoom);
      drawFreehandStroke(ctx, state.interaction.points, imageToScreen, state.color, inkW);
    }

    if (state.tool === 'line' && state.ctrlPressed && state.autoRayPreview && !state.draft) {
      const r = state.autoRayPreview;
      const pL = imageToScreen(r.left, r.py + 0.5);
      const pR = imageToScreen(r.right, r.py + 0.5);
      const pT = imageToScreen(r.px + 0.5, r.top);
      const pB = imageToScreen(r.px + 0.5, r.bottom);
      ctx.save();
      ctx.strokeStyle = state.color;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y); ctx.lineTo(pR.x, pR.y);
      ctx.moveTo(pT.x, pT.y); ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
      ctx.setLineDash([]);
      drawPill(ctx, `${r.hLen} px`, (pL.x + pR.x) / 2, pL.y - 15, 'rgba(9,9,11,0.92)', '#f4f4f5', state.color, 10);
      drawPill(ctx, `${r.vLen} px`, pT.x + 28, (pT.y + pB.y) / 2, 'rgba(9,9,11,0.92)', '#f4f4f5', state.color, 10);
      ctx.restore();
    }

    if (state.snapInfo && (state.snapInfo.snappedX || state.snapInfo.snappedY) && state.pointerInside && !state.eyedropperActive) {
      const sp = imageToScreen(state.snapInfo.x, state.snapInfo.y);
      ctx.save();
      ctx.strokeStyle = 'rgba(244,244,245,0.92)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      if (state.snapInfo.snappedX) {
        ctx.moveTo(sp.x, sp.y - 11);
        ctx.lineTo(sp.x, sp.y + 11);
      }
      if (state.snapInfo.snappedY) {
        ctx.moveTo(sp.x - 11, sp.y);
        ctx.lineTo(sp.x + 11, sp.y);
      }
      ctx.stroke();
      ctx.fillStyle = '#09090b';
      ctx.strokeStyle = '#f4f4f5';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

export function requestRender() {
  if (!state.rafPending) {
    state.rafPending = true;
    requestAnimationFrame(render);
  }
}

export function getSnappedLineEnd(x1, y1) {
  const edge = findSmartEdgeSnap(state.pointerIx, state.pointerIy);
  state.snapInfo = edge;
  return applyAngleSnap(x1, y1, edge.x, edge.y, state.shiftPressed);
}

export function exportPNG() {
  if (!state.hasImage) return;
  const out = document.createElement('canvas');
  out.width = state.imgW;
  out.height = state.imgH;
  const g = out.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(imgCanvas, 0, 0);

  if (!state.hideAll) {
    for (const m of state.measurements) {
      if (!m.visible) continue;
      drawMeasurement(g, m, (x, y) => ({ x, y }), 1, true, false, false);
    }
  }

  const a = document.createElement('a');
  a.download = 'pixruler-export.png';
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('Exported: pixruler-export.png');
}
