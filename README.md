# Excalidraw-Style Infinite Canvas (Starter)

This project boots a performant infinite-canvas whiteboard foundation with:
- High-DPI aware HTML Canvas
- Smooth pan (drag: middle/right mouse or Space+Drag; one-finger on touch)
- Smooth wheel zoom (pinch to zoom supported via Pointer Events)
- Infinite grid + axes for orientation

## Scripts

```powershell
# Install deps
npm install

# Start dev server on http://localhost:5173
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Controls
- Wheel: Zoom at cursor
- Pinch: Zoom around midpoint (touch)
- Drag to Pan: Middle/Right mouse drag, or hold Space + Left drag; single-finger touch drag
- Reset view: Click "Reset"

## Next Steps
- Add drawing tools (freehand, shapes, text)
- Introduce state store (Zustand/Redux) + command history for undo/redo
- Add hit-testing and selection boxes
- Export/import, autosave, and performance optimizations

## Tech Stack
- React 18 + TypeScript + Vite
- HTML5 Canvas 2D for rendering

## Notes
- The canvas resizes to device pixel ratio for crisp rendering.
- Rendering is batched via `requestAnimationFrame` and only re-draws when needed.