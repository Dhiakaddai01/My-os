import { SnapZone, WindowState } from '../types';

const TOP_BAR_H = 36;
const DOCK_SAFE_H = 74;
const EDGE_THRESHOLD = 28;
const CORNER_THRESHOLD = 110;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function detectSnapZone(clientX: number, clientY: number, vw: number, vh: number): SnapZone {
  if (clientY <= TOP_BAR_H + 14) {
    if (clientX <= CORNER_THRESHOLD) return 'top-left';
    if (clientX >= vw - CORNER_THRESHOLD) return 'top-right';
    return 'top';
  }
  if (clientX <= EDGE_THRESHOLD) {
    if (clientY >= vh - DOCK_SAFE_H - CORNER_THRESHOLD) return 'bottom-left';
    return 'left';
  }
  if (clientX >= vw - EDGE_THRESHOLD) {
    if (clientY >= vh - DOCK_SAFE_H - CORNER_THRESHOLD) return 'bottom-right';
    return 'right';
  }
  return null;
}

export function getSnapRect(zone: Exclude<SnapZone, null>, vw: number, vh: number): Rect {
  const usableH = Math.max(300, vh - TOP_BAR_H - DOCK_SAFE_H);
  const halfW = Math.floor(vw / 2);
  const halfH = Math.floor(usableH / 2);

  switch (zone) {
    case 'left':
      return { x: 0, y: TOP_BAR_H, width: halfW, height: usableH };
    case 'right':
      return { x: halfW, y: TOP_BAR_H, width: vw - halfW, height: usableH };
    case 'top':
      return { x: 0, y: TOP_BAR_H, width: vw, height: usableH };
    case 'top-left':
      return { x: 0, y: TOP_BAR_H, width: halfW, height: halfH };
    case 'top-right':
      return { x: halfW, y: TOP_BAR_H, width: vw - halfW, height: halfH };
    case 'bottom-left':
      return { x: 0, y: TOP_BAR_H + halfH, width: halfW, height: usableH - halfH };
    case 'bottom-right':
      return { x: halfW, y: TOP_BAR_H + halfH, width: vw - halfW, height: usableH - halfH };
  }
}

export function clampWindowToViewport(
  win: WindowState,
  vw: number,
  vh: number,
  minW: number,
  minH: number,
): WindowState {
  const usableH = Math.max(260, vh - TOP_BAR_H - DOCK_SAFE_H);
  const width = Math.max(Math.min(minW, vw - 16), Math.min(win.width, vw - 12));
  const height = Math.max(Math.min(minH, usableH), Math.min(win.height, usableH));
  const x = Math.max(-width + 120, Math.min(vw - 120, win.x));
  const y = Math.max(TOP_BAR_H, Math.min(vh - DOCK_SAFE_H - 44, win.y));
  return { ...win, x, y, width, height };
}

export function computeTileLayout(
  count: number,
  vw: number,
  vh: number,
): Rect[] {
  if (count <= 0) return [];
  const gap = 8;
  const padX = 10;
  const topY = TOP_BAR_H + 8;
  const usableW = Math.max(320, vw - padX * 2);
  const usableH = Math.max(280, vh - TOP_BAR_H - DOCK_SAFE_H - 16);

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
      x: padX + c * (actualCellW + gap),
      y: topY + r * (cellH + gap),
      width: actualCellW,
      height: cellH,
    });
  }
  return rects;
}
