import { create } from 'zustand';
import type { Point } from '../lib/viewport';

export type Tool = 'select' | 'pan' | 'pen' | 'rect' | 'circle' | 'line' | 'arrow' | 'text' | 'eraser';

export type BaseStyle = {
  stroke: string;
  strokeWidth: number;
  fill?: string | null;
  opacity: number;
};

export type PenElement = {
  id: string;
  type: 'pen';
  points: Point[]; // world coordinates
} & BaseStyle;

export type RectElement = {
  id: string;
  type: 'rect';
  x: number; // world coords top-left even if w/h are negative
  y: number;
  w: number;
  h: number;
  rotation?: number;
} & BaseStyle;

export type Element = PenElement | RectElement;

type Draft =
  | { kind: 'pen'; points: Point[]; style: BaseStyle }
  | { kind: 'rect'; anchor: Point; current: Point; style: BaseStyle }
  | null;

type AppState = {
  tool: Tool;
  elements: Element[];
  draft: Draft;
  // actions
  setTool: (t: Tool) => void;
  startPen: (p: Point) => void;
  addPenPoint: (p: Point) => void;
  commitPen: () => void;
  startRect: (p: Point) => void;
  updateRect: (p: Point) => void;
  commitRect: () => void;
  cancelDraft: () => void;
};

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const defaultStyle: BaseStyle = {
  stroke: '#e6eef7',
  strokeWidth: 2,
  fill: null,
  opacity: 1,
};

export const useAppStore = create<AppState>((set, get) => ({
  tool: 'pan',
  elements: [],
  draft: null,
  setTool: (t) => set({ tool: t }),

  // Pen actions
  startPen: (p) => set({ draft: { kind: 'pen', points: [p], style: { ...defaultStyle } } }),
  addPenPoint: (p) => {
    const d = get().draft;
    if (d && d.kind === 'pen') {
      set({ draft: { ...d, points: [...d.points, p] } });
    }
  },
  commitPen: () => {
    const d = get().draft;
    if (d && d.kind === 'pen' && d.points.length > 1) {
      const el: PenElement = { id: uid(), type: 'pen', points: d.points, ...d.style };
      set({ elements: [...get().elements, el], draft: null });
    } else {
      set({ draft: null });
    }
  },

  // Rect actions
  startRect: (p) => set({ draft: { kind: 'rect', anchor: p, current: p, style: { ...defaultStyle, fill: null } } }),
  updateRect: (p) => {
    const d = get().draft;
    if (d && d.kind === 'rect') set({ draft: { ...d, current: p } });
  },
  commitRect: () => {
    const d = get().draft;
    if (d && d.kind === 'rect') {
      const x = Math.min(d.anchor.x, d.current.x);
      const y = Math.min(d.anchor.y, d.current.y);
      const w = Math.abs(d.current.x - d.anchor.x);
      const h = Math.abs(d.current.y - d.anchor.y);
      if (w > 0.5 && h > 0.5) {
        const el: RectElement = { id: uid(), type: 'rect', x, y, w, h, rotation: 0, ...d.style };
        set({ elements: [...get().elements, el], draft: null });
      } else {
        set({ draft: null });
      }
    }
  },

  cancelDraft: () => set({ draft: null }),
}));
