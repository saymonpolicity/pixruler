import { el, ctx, imgCanvas, checkerPattern, state } from './state.js';
import { clamp, getDrawBounds, getLabel, hexToRgba, showToast } from './utils.js';
import { getVisibleWidth, imageToScreen, snapPixel } from './coords.js';
import { findSmartEdgeSnap, applyAngleSnap } from './snap.js';

function getVisualMetrics(scale, isExport, isHighlighted) {
  if (isExport) {
    return {
      fontSize: clamp(Math.round(Math.min(state.imgW, state.imgH) / 88), 9, 11),
      lw: isHighlighted ? 1.5 : 1.25,
      dotR: 2.0
    };
  }
  const s = clamp(scale, 0.35, 1.0);
  return {
    fontSize: clamp(Math.round(10 * Math.pow(s, 0.72)), 7, 10),
    lw: isHighlighted ? clamp(1.8 * Math.sqrt(s), 1.2, 1.8) : clamp(1.35 * Math.sqrt(s), 0.9, 1.4),
    dotR: clamp(2.2 * s, 1.2, 2.3)
  };
}

function measurePill(g, text, fontSize) {
  g.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  const padX = Math.max(4, Math.round(fontSize * 0.42));
  const h = Math.round(fontSize * 1.5);
  const w = Math.ceil(g.measureText(text).width) + padX * 2;
  return { w, h, padX };
}

function drawPillBox(g, text, cx, cy, w, h, bg, fg, border, fontSize) {
  const rx = Math.round(cx - w / 2);
  const ry = Math.round(cy - h / 2);
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(rx, ry, w, h, 4);
  g.fill();
  if (border) {
    g.strokeStyle = border;
    g.lineWidth = 0.85;
    g.stroke();
  }
  g.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, rx + w / 2, ry + h / 2 + 0.5);
  return { x: rx, y: ry, w, h };
}

export function drawPill(g, text, x, y, bg, fg, border, fontSize = 10) {
  g.save();
  const { w, h } = measurePill(g, text, fontSize);
  drawPillBox(g, text, x, y, w, h, bg, fg, border, fontSize);
  g.restore();
}

function overlapArea(a, b, margin) {
  const ox = Math.min(a.x + a.w + margin, b.x + b.w + margin) - Math.max(a.x - margin, b.x - margin);
  if (ox <= 0) return 0;
  const oy = Math.min(a.y + a.h + margin, b.y + b.h + margin) - Math.max(a.y - margin, b.y - margin);
  if (oy <= 0) return 0;
  return ox * oy;
}

function clampCenterToBounds(cx, cy, w, h, bounds) {
  const minCx = bounds.minX + w / 2 + 2;
  const maxCx = bounds.maxX - w / 2 - 2;
  const minCy = bounds.minY + h / 2 + 2;
  const maxCy = bounds.maxY - h / 2 - 2;
  const x = minCx > maxCx ? (bounds.minX + bounds.maxX) / 2 : clamp(cx, minCx, maxCx);
  const y = minCy > maxCy ? (bounds.minY + bounds.maxY) / 2 : clamp(cy, minCy, maxCy);
  return { x, y };
}

function placeAndDrawPills(g, pillQueue, bounds) {
  if (!pillQueue || pillQueue.length === 0) return;
  const sorted = [...pillQueue].sort((a, b) => (b.priority || 1) - (a.priority || 1));
  const placed = [];
  const margin = 2;

  g.save();
  for (const p of sorted) {
    const { w, h } = measurePill(g, p.text, p.fontSize);
    const oppX = p.anchorX * 2 - p.prefX;
    const oppY = p.anchorY * 2 - p.prefY;

    const candidates = [
      { x: p.prefX, y: p.prefY },
      { x: oppX, y: oppY }
    ];

    for (let ring = 1; ring <= 3; ring++) {
      const dy = ring * (h + 3);
      const dx = ring * (w * 0.65 + 4);
      candidates.push(
        { x: p.prefX, y: p.prefY - dy },
        { x: p.prefX, y: p.prefY + dy },
        { x: p.prefX + dx, y: p.prefY },
        { x: p.prefX - dx, y: p.prefY },
        { x: p.prefX + dx, y: p.prefY - dy },
        { x: p.prefX - dx, y: p.prefY - dy },
        { x: p.prefX + dx, y: p.prefY + dy },
        { x: p.prefX - dx, y: p.prefY + dy }
      );
    }

    let bestPos = null;
    let bestOverlap = Infinity;
    let bestDist = Infinity;

    for (const raw of candidates) {
      const c = clampCenterToBounds(raw.x, raw.y, w, h, bounds);
      const rect = { x: Math.round(c.x - w / 2), y: Math.round(c.y - h / 2), w, h };
      let total = 0;
      for (const ex of placed) {
        total += overlapArea(rect, ex, margin);
      }
      const dist = Math.hypot(c.x - p.prefX, c.y - p.prefY);
      if (total === 0) {
        bestPos = c;
        bestOverlap = 0;
        break;
      }
      if (total < bestOverlap || (total === bestOverlap && dist < bestDist)) {
        bestOverlap = total;
        bestDist = dist;
        bestPos = c;
      }
    }

    const shift = Math.hypot(bestPos.x - p.anchorX, bestPos.y - p.anchorY);
    const rx = Math.round(bestPos.x - w / 2);
    const ry = Math.round(bestPos.y - h / 2);

    if (shift > Math.max(16, h * 1.2)) {
      const nx = clamp(p.anchorX, rx, rx + w);
      const ny = clamp(p.anchorY, ry, ry + h);
      g.strokeStyle = 'rgba(255,255,255,0.38)';
      g.lineWidth = 0.75;
      g.beginPath();
      g.moveTo(p.anchorX, p.anchorY);
      g.lineTo(nx, ny);
      g.stroke();
    }

    const drawn = drawPillBox(g, p.text, bestPos.x, bestPos.y, w, h, p.bg, p.fg, p.border, p.fontSize);
    placed.push(drawn);
  }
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

export function drawMeasurement(g, m, toScreen, scale, isExport, isSel, isHov, pillQueue, priority = 1) {
  const { fontSize, lw, dotR } = getVisualMetrics(scale, isExport, isSel || isHov);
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
    g.beginPath(); g.arc(p1.x, p1.y, dotR, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(p2.x, p2.y, dotR, 0, Math.PI * 2); g.fill();

    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const d = Math.hypot(dx, dy) || 1;
    const off = Math.max(fontSize * 1.2, 10);
    const prefX = mx + (-dy / d) * off;
    const prefY = my + (dx / d) * off;

    if (pillQueue) {
      pillQueue.push({
        text: getLabel(m),
        anchorX: mx,
        anchorY: my,
        prefX,
        prefY,
        bg: 'rgba(9,9,11,0.92)',
        fg: '#f4f4f5',
        border: col,
        fontSize,
        priority
      });
    } else {
      drawPill(g, getLabel(m), prefX, prefY, 'rgba(9,9,11,0.92)', '#f4f4f5', col, fontSize);
    }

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
    g.lineWidth = lw;
    g.setLineDash([4, 3]);
    g.strokeRect(x, y, w, h);

    g.beginPath();
    if (h >= w) { g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); }
    else { g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); }
    g.stroke();
    g.setLineDash([]);

    const anchorX = x + w / 2;
    const anchorY = y;
    const prefY = y - Math.max(fontSize * 1.05, 9);

    if (pillQueue) {
      pillQueue.push({
        text: getLabel(m),
        anchorX,
        anchorY,
        prefX: anchorX,
        prefY,
        bg: 'rgba(9,9,11,0.92)',
        fg: '#f4f4f5',
        border: col,
        fontSize,
        priority
      });
    } else {
      drawPill(g, getLabel(m), anchorX, prefY, 'rgba(9,9,11,0.92)', '#f4f4f5', col, fontSize);
    }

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
    const textSize = Math.max(fontSize, 9);
    g.font = `500 ${textSize}px "DM Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    const lineH = Math.round(textSize * 1.45);
    const padX = 8;
    const padY = 5;
    let maxW = 0;
    for (const ln of lines) maxW = Math.max(maxW, Math.ceil(g.measureText(ln).width));
    const boxW = Math.max(32, maxW + padX * 2);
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
    g.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = 'rgba(17,17,19,0.95)';
    g.beginPath();
    g.roundRect(bx, by, boxW, boxH, 5);
    g.fill();
    g.strokeStyle = isSel ? '#ffffff' : col;
    g.lineWidth = isSel ? 1.5 : 1;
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

      drawPill(ctx, `X:${px}`, sx + state.zoom / 2, Math.max(14, iy - 14), 'rgba(17,17,19,0.92)', '#f4f4f5', 'rgba(255,255,255,0.16)', 9);
      drawPill(ctx, `Y:${py}`, Math.max(26, ix - 26), sy + state.zoom / 2, 'rgba(17,17,19,0.92)', '#f4f4f5', 'rgba(255,255,255,0.16)', 9);
      ctx.restore();
    }
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(Math.round(ix) + 0.5, Math.round(iy) + 0.5, Math.round(iw) - 1, Math.round(ih) - 1);

  if (!state.hideAll) {
    const pillQueue = [];
    for (const m of state.measurements) {
      if (!m.visible) continue;
      const isSel = m.id === state.selectedId;
      const isHov = m.id === state.hoveredId;
      drawMeasurement(ctx, m, imageToScreen, state.zoom, false, isSel, isHov, pillQueue, isSel || isHov ? 2 : 1);
    }

    if (state.draft) {
      const d = state.draft;
      if (d.type === 'line') {
        const snapped = getSnappedLineEnd(d.p1.x, d.p1.y);
        drawMeasurement(ctx, { type: 'line', x1: d.p1.x, y1: d.p1.y, x2: snapped.x, y2: snapped.y, color: state.color }, imageToScreen, state.zoom, false, false, true, pillQueue, 3);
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
        }, imageToScreen, state.zoom, false, false, true, pillQueue, 3);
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
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y); ctx.lineTo(pR.x, pR.y);
      ctx.moveTo(pT.x, pT.y); ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      const { fontSize } = getVisualMetrics(state.zoom, false, true);
      pillQueue.push(
        { text: `${r.hLen}px`, anchorX: (pL.x + pR.x) / 2, anchorY: pL.y, prefX: (pL.x + pR.x) / 2, prefY: pL.y - 13, bg: 'rgba(9,9,11,0.92)', fg: '#f4f4f5', border: state.color, fontSize, priority: 3 },
        { text: `${r.vLen}px`, anchorX: pT.x, anchorY: (pT.y + pB.y) / 2, prefX: pT.x + 26, prefY: (pT.y + pB.y) / 2, bg: 'rgba(9,9,11,0.92)', fg: '#f4f4f5', border: state.color, fontSize, priority: 3 }
      );
    }

    const bounds = { minX: 0, minY: 0, maxX: getVisibleWidth(), maxY: state.viewH };
    placeAndDrawPills(ctx, pillQueue, bounds);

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
    const pillQueue = [];
    for (const m of state.measurements) {
      if (!m.visible) continue;
      drawMeasurement(g, m, (x, y) => ({ x, y }), 1, true, false, false, pillQueue, 1);
    }
    placeAndDrawPills(g, pillQueue, { minX: 0, minY: 0, maxX: state.imgW, maxY: state.imgH });
  }

  const a = document.createElement('a');
  a.download = 'pixruler-export.png';
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('Exported: pixruler-export.png');
}
