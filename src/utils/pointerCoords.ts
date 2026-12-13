import type { PointerEvent as ReactPointerEvent } from 'react';

export interface LocalRipplePoint {
  id: number;
  xPct: number;
  yPct: number;
}

/**
 * Computes normalized percentage coordinates (0..100) relative to `container`'s
 * padding box, compensating for CSS 3D perspective/tilt, ancestor scale, and RTL.
 */
export function getLocalPointerPercent<T extends HTMLElement>(
  e: ReactPointerEvent<T>,
  container: T | null,
): { xPct: number; yPct: number } {
  if (!container) return { xPct: 50, yPct: 50 };

  const target = e.target as Node | null;
  const width = container.clientWidth;
  const height = container.clientHeight;

  if (
    target instanceof HTMLElement &&
    container.contains(target) &&
    width > 0 &&
    height > 0 &&
    Number.isFinite(e.nativeEvent.offsetX) &&
    Number.isFinite(e.nativeEvent.offsetY)
  ) {
    let x = e.nativeEvent.offsetX;
    let y = e.nativeEvent.offsetY;
    let node: HTMLElement | null = target;
    let reachedContainer = node === container;

    while (node && node !== container) {
      const parent = node.offsetParent as HTMLElement | null;
      if (!parent) break;
      x += node.offsetLeft - node.scrollLeft;
      y += node.offsetTop - node.scrollTop;
      if (parent === container) {
        reachedContainer = true;
        break;
      }
      if (!container.contains(parent)) break;
      x += parent.clientLeft;
      y += parent.clientTop;
      node = parent;
    }

    if (reachedContainer) {
      return {
        xPct: Math.max(0, Math.min(100, (x / width) * 100)),
        yPct: Math.max(0, Math.min(100, (y / height) * 100)),
      };
    }
  }

  const rect = container.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return { xPct: 50, yPct: 50 };
  }
  return {
    xPct: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
    yPct: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
  };
}
