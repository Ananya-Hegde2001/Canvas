import { useEffect, useRef, useState } from 'react';
import { Plus, Minus, Maximize2 } from 'lucide-react';
import { Viewport, distance, midpoint, type Point } from '../lib/viewport';
import { useAppStore, type Element as CanvasElement } from '../store/useAppStore';

// We track active pointers for panning and pinch zooming. For drawing, we rely on pointer events + state in the store.
type PointerData = { id: number; pos: Point };
type Draft = NonNullable<ReturnType<typeof useAppStore.getState>['draft']>;

export default function InfiniteCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dprRef = useRef<number>(Math.max(1, window.devicePixelRatio || 1));
  const viewportRef = useRef(new Viewport({ zoom: 1, minZoom: 0.1, maxZoom: 8 }));
  const animRef = useRef<number | null>(null);
  const needsRenderRef = useRef(true);
  const pointersRef = useRef<Map<number, PointerData>>(new Map());
  const lastPanRef = useRef<Point | null>(null);
  const [zoomLabel, setZoomLabel] = useState('100%');
  const tool = useAppStore(s => s.tool);

  // Resize canvas for DPI and container
  function resizeCanvas() {
    const canvas = canvasRef.current!;
    const dpr = (dprRef.current = Math.max(1, window.devicePixelRatio || 1));
    const { clientWidth, clientHeight } = canvas;
    const w = Math.max(1, Math.floor(clientWidth * dpr));
    const h = Math.max(1, Math.floor(clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      needsRenderRef.current = true;
    }
  }

  function requestRender() {
    needsRenderRef.current = true;
    if (animRef.current == null) loop();
  }

  function loop() {
    animRef.current = requestAnimationFrame(() => {
      if (needsRenderRef.current) {
        draw();
        needsRenderRef.current = false;
      }
      // Keep the loop alive for responsiveness
      animRef.current = null;
    });
  }

  function draw() {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const dpr = dprRef.current;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    const vp = viewportRef.current;

    // Reset transform and scale for DPR
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Background
    ctx.fillStyle = '#0f1214';
    ctx.fillRect(0, 0, width, height);

    // Draw infinite grid in world space
    drawGrid(ctx, vp, width, height);

    // Coordinate axes for reference
    drawAxes(ctx, vp, width, height);

    const { elements, draft } = useAppStore.getState();

    // Draw elements (world -> screen)
    drawElements(ctx, vp, elements);

    // Draw draft on top
    if (draft) drawDraft(ctx, vp, draft);

    // HUD: zoom label
    const nextZoomLabel = `${Math.round(vp.zoom * 100)}%`;
    setZoomLabel(prev => (prev === nextZoomLabel ? prev : nextZoomLabel));
  }

  function drawElements(ctx: CanvasRenderingContext2D, vp: Viewport, els: CanvasElement[]) {
    for (const el of els) {
      ctx.save();
      ctx.globalAlpha = el.opacity ?? 1;
      if (el.type === 'pen') {
        ctx.strokeStyle = el.stroke;
        ctx.lineWidth = el.strokeWidth * vp.zoom;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        const pts = el.points.map(p => vp.worldToScreen(p));
        if (pts.length >= 2) {
          ctx.beginPath();
          const p0 = pts[0]!;
          ctx.moveTo(p0.x, p0.y);
          for (let i = 1; i < pts.length; i++) {
            const pi = pts[i]!;
            ctx.lineTo(pi.x, pi.y);
          }
          ctx.stroke();
        }
      } else if (el.type === 'rect') {
        const p = vp.worldToScreen({ x: el.x, y: el.y });
        const p2 = vp.worldToScreen({ x: el.x + el.w, y: el.y + el.h });
        const x = p.x;
        const y = p.y;
        const w = p2.x - p.x;
        const h = p2.y - p.y;
        if (el.fill) {
          ctx.fillStyle = el.fill;
          ctx.fillRect(x, y, w, h);
        }
        ctx.strokeStyle = el.stroke;
        ctx.lineWidth = el.strokeWidth * vp.zoom;
        ctx.strokeRect(x, y, w, h);
      }
      ctx.restore();
    }
  }

  function drawDraft(ctx: CanvasRenderingContext2D, vp: Viewport, d: Draft) {
    ctx.save();
    if (d.kind === 'pen') {
      ctx.strokeStyle = d.style.stroke;
      ctx.lineWidth = d.style.strokeWidth * vp.zoom;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      const pts = d.points.map(p => vp.worldToScreen(p));
      if (pts.length >= 2) {
        ctx.beginPath();
        const p0 = pts[0]!;
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < pts.length; i++) {
          const pi = pts[i]!;
          ctx.lineTo(pi.x, pi.y);
        }
        ctx.stroke();
      }
    } else if (d.kind === 'rect') {
      const x = Math.min(d.anchor.x, d.current.x);
      const y = Math.min(d.anchor.y, d.current.y);
      const w = Math.abs(d.current.x - d.anchor.x);
      const h = Math.abs(d.current.y - d.anchor.y);
      const p = vp.worldToScreen({ x, y });
      const p2 = vp.worldToScreen({ x: x + w, y: y + h });
      ctx.strokeStyle = d.style.stroke;
      ctx.lineWidth = d.style.strokeWidth * vp.zoom;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(p.x, p.y, p2.x - p.x, p2.y - p.y);
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawGrid(
    ctx: CanvasRenderingContext2D,
    vp: Viewport,
    width: number,
    height: number
  ) {
    const majorEvery = 10; // every 10 minor lines
    const stepWorld = 50; // 50 world units between minor lines
    const startWorld = vp.screenToWorld({ x: 0, y: 0 });
    const endWorld = vp.screenToWorld({ x: width, y: height });
    const startX = Math.floor(startWorld.x / stepWorld) * stepWorld;
    const startY = Math.floor(startWorld.y / stepWorld) * stepWorld;

    for (let x = startX; x <= endWorld.x + stepWorld; x += stepWorld) {
      const p1 = vp.worldToScreen({ x, y: startWorld.y });
      const p2 = vp.worldToScreen({ x, y: endWorld.y });
      const idx = Math.round(x / stepWorld);
      ctx.strokeStyle = idx % majorEvery === 0 ? '#1f262c' : '#171c21';
      ctx.lineWidth = idx % majorEvery === 0 ? 1.25 : 1;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    for (let y = startY; y <= endWorld.y + stepWorld; y += stepWorld) {
      const p1 = vp.worldToScreen({ x: startWorld.x, y });
      const p2 = vp.worldToScreen({ x: endWorld.x, y });
      const idx = Math.round(y / stepWorld);
      ctx.strokeStyle = idx % majorEvery === 0 ? '#1f262c' : '#171c21';
      ctx.lineWidth = idx % majorEvery === 0 ? 1.25 : 1;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
  }

  function drawAxes(
    ctx: CanvasRenderingContext2D,
    vp: Viewport,
    width: number,
    height: number
  ) {
    const origin = vp.worldToScreen({ x: 0, y: 0 });
    ctx.save();
    // X axis
    ctx.strokeStyle = '#2b8aef';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, origin.y);
    ctx.lineTo(width, origin.y);
    ctx.stroke();
    // Y axis
    ctx.strokeStyle = '#4cc38a';
    ctx.beginPath();
    ctx.moveTo(origin.x, 0);
    ctx.lineTo(origin.x, height);
    ctx.stroke();
    ctx.restore();
  }

  useEffect(() => {
    const canvas = canvasRef.current!;
    resizeCanvas();
    // Center the world origin at canvas center for a nicer default view
    const canvasWidth = (canvasRef.current!.width / dprRef.current);
    const canvasHeight = (canvasRef.current!.height / dprRef.current);
    const vp = viewportRef.current;
    vp.panX = canvasWidth / 2;
    vp.panY = canvasHeight / 2;
    requestRender();

    const onResize = () => {
      resizeCanvas();
      requestRender();
    };
    window.addEventListener('resize', onResize);

    // Wheel zoom (smooth), pan with Shift+Wheel as an alternative
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const vp = viewportRef.current;
      const rect = canvas.getBoundingClientRect();
      const pivot = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      // Use exponential mapping for smooth zooming
      const zoomIntensity = 0.0015; // smaller = slower zoom
      const factor = Math.exp(-e.deltaY * zoomIntensity);
      vp.zoomAt(factor, pivot);
      requestRender();
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });

    // Pointer events for panning and pinch-to-zoom
    const onPointerDown = (e: PointerEvent) => {
      (e.target as Element).setPointerCapture(e.pointerId);
      const rect = canvas.getBoundingClientRect();
      const screenPos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const worldPos = viewportRef.current.screenToWorld(screenPos);
      pointersRef.current.set(e.pointerId, {
        id: e.pointerId,
        pos: screenPos,
      });
      lastPanRef.current = { x: e.clientX, y: e.clientY };

      // Start drawing based on tool (only for primary pointer)
      if (e.isPrimary) {
        const st = useAppStore.getState();
        if (st.tool === 'pen') {
          st.startPen(worldPos);
          requestRender();
        } else if (st.tool === 'rect') {
          st.startRect(worldPos);
          requestRender();
        }
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const pos: Point = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      if (!pointersRef.current.has(e.pointerId)) return;
      pointersRef.current.set(e.pointerId, { id: e.pointerId, pos });

      const active = Array.from(pointersRef.current.values());
      const vp = viewportRef.current;
      if (active.length === 2) {
        // Pinch zoom
        const [a, b] = active as [PointerData, PointerData];
        // Keep previous positions by reading lastPanRef overlay map?
        // Instead compute deltas via event movement: we need prev distance. Store prev in dataset
        if (!(onPointerMove as any)._prev) {
          (onPointerMove as any)._prev = {
            dist: distance(a.pos, b.pos),
            mid: midpoint(a.pos, b.pos),
          };
          return;
        }
        const prev = (onPointerMove as any)._prev as { dist: number; mid: Point };
        const curDist = distance(a.pos, b.pos);
        const curMid = midpoint(a.pos, b.pos);
        const factor = curDist / Math.max(1e-6, prev.dist);
        if (isFinite(factor) && factor > 0) {
          vp.zoomAt(factor, curMid);
        }
        // Also pan by midpoint movement
        const dx = curMid.x - prev.mid.x;
        const dy = curMid.y - prev.mid.y;
        vp.translate(dx, dy);
        (onPointerMove as any)._prev = { dist: curDist, mid: curMid };
        requestRender();
      } else if (active.length === 1) {
        // Drawing or panning for single pointer
        const isMouse = e.pointerType === 'mouse';
        const spaceHeld = (e as any).getModifierState && (e as any).getModifierState('Space');
        const worldPos = vp.screenToWorld(pos);
        const st = useAppStore.getState();
        // If drawing tools active and left button is down, draw
        if (st.tool === 'pen' && (e.buttons & 1) !== 0) {
          st.addPenPoint(worldPos);
          requestRender();
          return;
        }
        if (st.tool === 'rect' && (e.buttons & 1) !== 0) {
          st.updateRect(worldPos);
          requestRender();
          return;
        }

        if (isMouse) {
          const buttons = (e as PointerEvent).buttons;
          const isPanning = spaceHeld || (buttons & 4) !== 0 || (buttons & 2) !== 0; // middle or right
          // Also pan when Pan tool is active and left button down
          const panByTool = st.tool === 'pan' && (buttons & 1) !== 0;
          if ((isPanning || panByTool) && lastPanRef.current) {
            const dx = e.clientX - lastPanRef.current.x;
            const dy = e.clientY - lastPanRef.current.y;
            viewportRef.current.translate(dx, dy);
            requestRender();
          }
          lastPanRef.current = { x: e.clientX, y: e.clientY };
        } else {
          // Touch single-finger pan
          if ((onPointerMove as any)._prevSingle == null) {
            (onPointerMove as any)._prevSingle = { x: e.clientX, y: e.clientY } as Point;
            return;
          }
          const prev = (onPointerMove as any)._prevSingle as Point;
          const dx = e.clientX - prev.x;
          const dy = e.clientY - prev.y;
          // If pen/rect active and primary touch, treat as draw when only one finger and no space
          if (st.tool === 'pen') {
            st.addPenPoint(worldPos);
          } else if (st.tool === 'rect') {
            st.updateRect(worldPos);
          } else {
            viewportRef.current.translate(dx, dy);
          }
          (onPointerMove as any)._prevSingle = { x: e.clientX, y: e.clientY } as Point;
          requestRender();
        }
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      // Finish drawings on primary pointer up
      if (e.isPrimary) {
        const st = useAppStore.getState();
        if (st.tool === 'pen') st.commitPen();
        if (st.tool === 'rect') st.commitRect();
      }
      pointersRef.current.delete(e.pointerId);
      (onPointerMove as any)._prev = undefined;
      (onPointerMove as any)._prevSingle = undefined;
      lastPanRef.current = null;
      requestRender();
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const unsubscribeStore = useAppStore.subscribe((state, prevState) => {
      if (state.draft !== prevState.draft || state.elements !== prevState.elements) {
        requestRender();
      }
    });

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('contextmenu', onContextMenu);

    return () => {
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      unsubscribeStore();
      if (animRef.current != null) cancelAnimationFrame(animRef.current);
    };
  }, []);

  const getCanvasLogicalSize = () => {
    const c = canvasRef.current!;
    const dpr = dprRef.current;
    return { w: c.width / dpr, h: c.height / dpr };
  };

  const resetView = () => {
    const { w, h } = getCanvasLogicalSize();
    const vp = viewportRef.current;
    vp.zoom = 1;
    vp.panX = w / 2;
    vp.panY = h / 2;
    requestRender();
  };

  const zoomAtCenter = (factor: number) => {
    const { w, h } = getCanvasLogicalSize();
    const pivot = { x: w / 2, y: h / 2 };
    viewportRef.current.zoomAt(factor, pivot);
    requestRender();
  };

  const zoomIn = () => zoomAtCenter(1.1);
  const zoomOut = () => zoomAtCenter(1 / 1.1);

  // Cursor style based on tool
  const cls = `infinite-canvas tool-${tool}`;

  return (
    <div className={cls}>
      <canvas ref={canvasRef} className="canvas" />
      <div className="hud">
        <div className="chip">{zoomLabel}</div>
        <div className="spacer" />
        <div className="zoom-ctrls">
          <button className="icon-btn" onClick={zoomOut} title="Zoom out">
            <Minus size={16} />
          </button>
          <button className="icon-btn" onClick={resetView} title="Fit to screen">
            <Maximize2 size={16} />
          </button>
          <button className="icon-btn" onClick={zoomIn} title="Zoom in">
            <Plus size={16} />
          </button>
        </div>
      </div>
      <div className="hint">Wheel = Zoom • Middle/Right drag or Space+Drag = Pan • Pinch to Zoom</div>
    </div>
  );
}
