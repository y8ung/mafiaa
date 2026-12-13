import type { PointerEvent as ReactPointerEvent } from 'react';

export interface LocalRipplePoint {
  id: number;
  xPx: number;
  yPx: number;
  xPct: number;
  yPct: number;
}

export interface LocalPointerCoords {
  xPx: number;
  yPx: number;
  xPct: number;
  yPct: number;
}

let probeNodes: [HTMLSpanElement, HTMLSpanElement, HTMLSpanElement, HTMLSpanElement] | null = null;

function getProbeNodes(): [HTMLSpanElement, HTMLSpanElement, HTMLSpanElement, HTMLSpanElement] {
  if (!probeNodes) {
    const baseStyle =
      'position:absolute;pointer-events:none;margin:0;padding:0;border:0;width:0;height:0;visibility:hidden;';
    const corners: Array<[string, string]> = [
      ['0px', '0px'],
      ['100%', '0px'],
      ['100%', '100%'],
      ['0px', '100%'],
    ];
    probeNodes = corners.map(([left, top]) => {
      const span = document.createElement('span');
      span.setAttribute('aria-hidden', 'true');
      span.style.cssText = `${baseStyle}left:${left};top:${top};`;
      return span;
    }) as [HTMLSpanElement, HTMLSpanElement, HTMLSpanElement, HTMLSpanElement];
  }
  return probeNodes;
}

function clampUnit(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.5;
}

/**
 * Fast viewport-rect local percentage helper for 60fps hover tracking.
 */
export function getLocalPointerPercent<T extends HTMLElement>(
  e: ReactPointerEvent<T>,
  container: T | null,
): { xPct: number; yPct: number } {
  if (!container) return { xPct: 50, yPct: 50 };

  if (e.clientX === 0 && e.clientY === 0 && !e.pointerType) {
    return { xPct: 50, yPct: 50 };
  }

  const rect = container.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return { xPct: 50, yPct: 50 };
  }

  const scaleX = container.offsetWidth > 0 ? rect.width / container.offsetWidth : 1;
  const scaleY = container.offsetHeight > 0 ? rect.height / container.offsetHeight : 1;
  const padLeft = rect.left + container.clientLeft * scaleX;
  const padTop = rect.top + container.clientTop * scaleY;
  const padWidth = container.clientWidth > 0 ? container.clientWidth * scaleX : rect.width;
  const padHeight = container.clientHeight > 0 ? container.clientHeight * scaleY : rect.height;

  const xPct = ((e.clientX - padLeft) / padWidth) * 100;
  const yPct = ((e.clientY - padTop) / padHeight) * 100;

  return {
    xPct: Number.isFinite(xPct) ? Math.max(0, Math.min(100, xPct)) : 50,
    yPct: Number.isFinite(yPct) ? Math.max(0, Math.min(100, yPct)) : 50,
  };
}

/**
 * Computes exact local coordinates inside `container`'s padding box by inverting
 * the true 2D projective homography of its 4 transformed corners. This guarantees
 * pixel-accurate ripple placement under nested CSS 3D perspective, rotateX/Y/Z,
 * scaling, RTL layouts, scrolled viewports, and inline/SVG click targets.
 */
export function getLocalPointerCoords<T extends HTMLElement>(
  e: ReactPointerEvent<T>,
  container: T | null,
): LocalPointerCoords {
  if (!container) {
    return { xPx: 0, yPx: 0, xPct: 50, yPct: 50 };
  }

  const padW = container.clientWidth || container.offsetWidth || 0;
  const padH = container.clientHeight || container.offsetHeight || 0;

  if (e.clientX === 0 && e.clientY === 0 && !e.pointerType) {
    return { xPx: padW * 0.5, yPx: padH * 0.5, xPct: 50, yPct: 50 };
  }

  if (padW <= 0 || padH <= 0 || typeof document === 'undefined') {
    const fallback = getLocalPointerPercent(e, container);
    return {
      xPx: (fallback.xPct / 100) * padW,
      yPx: (fallback.yPct / 100) * padH,
      xPct: fallback.xPct,
      yPct: fallback.yPct,
    };
  }

  const [p00, p10, p11, p01] = getProbeNodes();
  let r00: DOMRect;
  let r10: DOMRect;
  let r11: DOMRect;
  let r01: DOMRect;

  const frag = document.createDocumentFragment();
  frag.append(p00, p10, p11, p01);
  container.appendChild(frag);
  try {
    r00 = p00.getBoundingClientRect();
    r10 = p10.getBoundingClientRect();
    r11 = p11.getBoundingClientRect();
    r01 = p01.getBoundingClientRect();
  } finally {
    p00.remove();
    p10.remove();
    p11.remove();
    p01.remove();
  }

  const x0 = r00.left;
  const y0 = r00.top;
  const x1 = r10.left;
  const y1 = r10.top;
  const x2 = r11.left;
  const y2 = r11.top;
  const x3 = r01.left;
  const y3 = r01.top;

  const px = e.clientX;
  const py = e.clientY;

  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;

  let u = Number.NaN;
  let v = Number.NaN;

  if (Math.abs(sx) < 1e-4 && Math.abs(sy) < 1e-4) {
    const ax = x1 - x0;
    const ay = y1 - y0;
    const bx = x3 - x0;
    const by = y3 - y0;
    const det = ax * by - ay * bx;
    if (Math.abs(det) > 1e-6) {
      const cx = px - x0;
      const cy = py - y0;
      u = (cx * by - cy * bx) / det;
      v = (ax * cy - ay * cx) / det;
    }
  } else {
    const dx1 = x1 - x2;
    const dy1 = y1 - y2;
    const dx2 = x3 - x2;
    const dy2 = y3 - y2;
    const denom = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(denom) > 1e-6) {
      const g = (sx * dy2 - sy * dx2) / denom;
      const h = (dx1 * sy - dy1 * sx) / denom;
      const a = x1 - x0 + g * x1;
      const b = x3 - x0 + h * x3;
      const c = x0;
      const d = y1 - y0 + g * y1;
      const em = y3 - y0 + h * y3;
      const f = y0;

      const A = em - f * h;
      const B = c * h - b;
      const C = b * f - c * em;
      const D = f * g - d;
      const E = a - c * g;
      const F = c * d - a * f;
      const G = d * h - em * g;
      const H = b * g - a * h;
      const I = a * em - b * d;

      const w = G * px + H * py + I;
      if (Math.abs(w) > 1e-6) {
        u = (A * px + B * py + C) / w;
        v = (D * px + E * py + F) / w;
      }
    }
  }

  if (!Number.isFinite(u) || !Number.isFinite(v)) {
    const fallback = getLocalPointerPercent(e, container);
    return {
      xPx: (fallback.xPct / 100) * padW,
      yPx: (fallback.yPct / 100) * padH,
      xPct: fallback.xPct,
      yPct: fallback.yPct,
    };
  }

  const uClamped = clampUnit(u);
  const vClamped = clampUnit(v);

  return {
    xPx: uClamped * padW,
    yPx: vClamped * padH,
    xPct: uClamped * 100,
    yPct: vClamped * 100,
  };
}
