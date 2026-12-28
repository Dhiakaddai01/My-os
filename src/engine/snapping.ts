import { SnapZone, WindowState } from '../types';

const TOP_SAFE_H = 0;
const TASKBAR_SAFE_H = 56;
const EDGE_THRESHOLD = 28;
const CORNER_THRESHOLD = 110;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function detectSnapZone(clientX: number, clientY: number, vw: number, vh: number): SnapZone {
  if (clientY <= 18) {
    if (clientX <= CORNER_THRESHOLD) return 'top-left';
    if (clientX >= vw - CORNER_THRESHOLD) return 'top-right';
    return 'top';
  }
  if (clientX <= EDGE_THRESHOLD) {
    if (clientY <= CORNER_THRESHOLD) return 'top-left';
    if (clientY >= vh - TASKBAR_SAFE_H - CORNER_THRESHOLD) return 'bottom-left';
    return 'left';
  }
  if (clientX >= vw - EDGE_THRESHOLD) {
    if (clientY <= CORNER_THRESHOLD) return 'top-right';
    if (clientY >= vh - TASKBAR_SAFE_H - CORNER_THRESHOLD) return 'bottom-right';
    return 'right';
  }
  return null;
}

export function getSnapRect(zone: Exclude<SnapZone, null>, vw: number, vh: number): Rect {
  const usableH = Math.max(300, vh - TOP_SAFE_H - TASKBAR_SAFE_H);
  const halfW = Math.floor(vw / 2);
  const halfH = Math.floor(usableH / 2);
  const wideW = Math.floor(vw * 0.65);
  const thirdW = Math.floor(vw / 3);
  const pad = 6;

  switch (zone) {
    case 'left':
      return { x: pad, y: pad, width: halfW - pad * 1.5, height: usableH - pad * 2 };
    case 'right':
      return { x: halfW + pad * 0.5, y: pad, width: vw - halfW - pad * 1.5, height: usableH - pad * 2 };
    case 'top':
      return { x: 0, y: 0, width: vw, height: usableH };
    case 'top-left':
      return { x: pad, y: pad, width: halfW - pad * 1.5, height: halfH - pad * 1.5 };
    case 'top-right':
      return { x: halfW + pad * 0.5, y: pad, width: vw - halfW - pad * 1.5, height: halfH - pad * 1.5 };
    case 'bottom-left':
      return { x: pad, y: halfH + pad * 0.5, width: halfW - pad * 1.5, height: usableH - halfH - pad * 1.5 };
    case 'bottom-right':
      return { x: halfW + pad * 0.5, y: halfH + pad * 0.5, width: vw - halfW - pad * 1.5, height: usableH - halfH - pad * 1.5 };
    case 'left-wide':
      return { x: pad, y: pad, width: wideW - pad * 1.5, height: usableH - pad * 2 };
    case 'right-narrow':
      return { x: wideW + pad * 0.5, y: pad, width: vw - wideW - pad * 1.5, height: usableH - pad * 2 };
    case 'col-1':
      return { x: pad, y: pad, width: thirdW - pad * 1.33, height: usableH - pad * 2 };
    case 'col-2':
      return { x: thirdW + pad * 0.33, y: pad, width: thirdW - pad * 0.66, height: usableH - pad * 2 };
    case 'col-3':
      return { x: thirdW * 2 + pad * 0.33, y: pad, width: vw - thirdW * 2 - pad * 1.33, height: usableH - pad * 2 };
  }
}

export function clampWindowToViewport(
  win: WindowState,
  vw: number,
  vh: number,
  minW: number,
  minH: number,
): WindowState {
  const usableH = Math.max(260, vh - TASKBAR_SAFE_H);
  const width = Math.max(Math.min(minW, vw - 12), Math.min(win.width, vw - 12));
  const height = Math.max(Math.min(minH, usableH), Math.min(win.height, usableH));
  const x = Math.max(-width + 120, Math.min(vw - 120, win.x));
  const y = Math.max(0, Math.min(usableH - 44, win.y));
  return { ...win, x, y, width, height };
}

export function computeTileLayout(count: number, vw: number, vh: number): Rect[] {
  if (count <= 0) return [];
  const gap = 8;
  const pad = 8;
  const usableW = Math.max(320, vw - pad * 2);
  const usableH = Math.max(280, vh - TASKBAR_SAFE_H - pad * 2);

  const cols = count === 1 ? 1 : count <= 4 ? 2 : 3;
  const rows = Math.ceil(count / cols);
  const cellW = Math.floor((usableW - gap * (cols - 1)) / cols);
  const cellH = Math.floor((usableH - gap * (rows - 1)) / rows);

  const rects: Rect[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const isLastRow = r === rows - 1;
    const itemsInLastRow = count - r * cols;
    const actualCellW =
      isLastRow && itemsInLastRow < cols
        ? Math.floor((usableW - gap * (itemsInLastRow - 1)) / itemsInLastRow)
        : cellW;
    rects.push({
      x: pad + c * (actualCellW + gap),
      y: pad + r * (cellH + gap),
      width: actualCellW,
      height: cellH,
    });
  }
  return rects;
}
