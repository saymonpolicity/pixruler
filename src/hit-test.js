import { state } from './state.js';
import { distToSeg } from './utils.js';
import { imageToScreen } from './coords.js';

export function hitTest(sx, sy) {
  if (state.hideAll) return null;
  const HR = 9;
  const BR = 8;

  for (let i = state.measurements.length - 1; i >= 0; i--) {
    const m = state.measurements[i];
    if (!m.visible) continue;

    if (m.type === 'line') {
      const p1 = imageToScreen(m.x1, m.y1);
      const p2 = imageToScreen(m.x2, m.y2);
      if (Math.hypot(sx - p1.x, sy - p1.y) <= HR) return { m, part: 'p1' };
      if (Math.hypot(sx - p2.x, sy - p2.y) <= HR) return { m, part: 'p2' };
      if (distToSeg(sx, sy, p1.x, p1.y, p2.x, p2.y) <= BR) return { m, part: 'body' };
    } else if (m.type === 'box') {
      const p1 = imageToScreen(m.x1, m.y1);
      const p2 = imageToScreen(m.x2, m.y2);
      const x0 = Math.min(p1.x, p2.x), y0 = Math.min(p1.y, p2.y);
      const x1 = Math.max(p1.x, p2.x), y1 = Math.max(p1.y, p2.y);
      if (Math.hypot(sx - x0, sy - y0) <= HR) return { m, part: 'tl' };
      if (Math.hypot(sx - x1, sy - y0) <= HR) return { m, part: 'tr' };
      if (Math.hypot(sx - x0, sy - y1) <= HR) return { m, part: 'bl' };
      if (Math.hypot(sx - x1, sy - y1) <= HR) return { m, part: 'br' };
      if (sx >= x0 - 4 && sx <= x1 + 4 && sy >= y0 - 4 && sy <= y1 + 4) return { m, part: 'body' };
    } else if (m.type === 'draw') {
      const tol = Math.max(8, (m.strokeWidth * state.zoom) / 2 + 4);
      const pts = m.points;
      if (pts.length === 1) {
        const p = imageToScreen(pts[0].x, pts[0].y);
        if (Math.hypot(sx - p.x, sy - p.y) <= tol) return { m, part: 'body' };
      } else {
        for (let j = 0; j < pts.length - 1; j++) {
          const p1 = imageToScreen(pts[j].x, pts[j].y);
          const p2 = imageToScreen(pts[j + 1].x, pts[j + 1].y);
          if (distToSeg(sx, sy, p1.x, p1.y, p2.x, p2.y) <= tol) return { m, part: 'body' };
        }
      }
    } else if (m.type === 'text') {
      const p = imageToScreen(m.x, m.y);
      if (Math.hypot(sx - p.x, sy - p.y) <= HR) return { m, part: 'body' };
      if (sx >= p.x + 6 && sx <= p.x + 180 && sy >= p.y - 24 && sy <= p.y + 24) return { m, part: 'body' };
    }
  }
  return null;
}
