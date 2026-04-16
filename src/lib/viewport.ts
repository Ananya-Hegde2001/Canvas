export type Point = { x: number; y: number };

export class Viewport {
  zoom: number;
  minZoom: number;
  maxZoom: number;
  panX: number;
  panY: number;

  constructor(opts?: Partial<Viewport>) {
    this.zoom = opts?.zoom ?? 1;
    this.minZoom = opts?.minZoom ?? 0.1;
    this.maxZoom = opts?.maxZoom ?? 8;
    this.panX = opts?.panX ?? 0;
    this.panY = opts?.panY ?? 0;
  }

  clampZoom(z: number) {
    return Math.min(this.maxZoom, Math.max(this.minZoom, z));
  }

  screenToWorld(p: Point): Point {
    return {
      x: (p.x - this.panX) / this.zoom,
      y: (p.y - this.panY) / this.zoom,
    };
  }

  worldToScreen(p: Point): Point {
    return {
      x: p.x * this.zoom + this.panX,
      y: p.y * this.zoom + this.panY,
    };
  }

  // Zoom around a screen-space pivot keeping world point under cursor stable
  zoomAt(factor: number, pivotScreen: Point) {
    const prev = this.screenToWorld(pivotScreen);
    this.zoom = this.clampZoom(this.zoom * factor);
    const next = this.screenToWorld(pivotScreen);
    this.panX += (next.x - prev.x) * this.zoom;
    this.panY += (next.y - prev.y) * this.zoom;
  }

  translate(dx: number, dy: number) {
    this.panX += dx;
    this.panY += dy;
  }
}

export function distance(a: Point, b: Point) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
