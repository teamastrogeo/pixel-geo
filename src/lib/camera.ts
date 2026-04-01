// ─── Camera System (Pan & Zoom) ─────────────────────────────────────────────

export interface Camera {
  x: number       // world offset X
  y: number       // world offset Y
  zoom: number    // 0.5 – 2.0
  targetX: number
  targetY: number
  targetZoom: number
  dragging: boolean
  dragStartX: number
  dragStartY: number
  camStartX: number
  camStartY: number
}

export function createCamera(): Camera {
  return {
    x: 0, y: 0,
    zoom: 1,
    targetX: 0, targetY: 0,
    targetZoom: 1,
    dragging: false,
    dragStartX: 0, dragStartY: 0,
    camStartX: 0, camStartY: 0,
  }
}

export function updateCamera(cam: Camera): void {
  // Smooth lerp toward target
  cam.x += (cam.targetX - cam.x) * 0.12
  cam.y += (cam.targetY - cam.y) * 0.12
  cam.zoom += (cam.targetZoom - cam.zoom) * 0.1
}

export function zoomCamera(cam: Camera, delta: number, mouseX: number, mouseY: number): void {
  const oldZoom = cam.targetZoom
  cam.targetZoom = Math.max(0.4, Math.min(2.5, cam.targetZoom - delta * 0.001))
  // Zoom toward mouse position
  const zoomRatio = cam.targetZoom / oldZoom
  cam.targetX = mouseX - (mouseX - cam.targetX) * zoomRatio
  cam.targetY = mouseY - (mouseY - cam.targetY) * zoomRatio
}

export function startDrag(cam: Camera, mx: number, my: number): void {
  cam.dragging = true
  cam.dragStartX = mx
  cam.dragStartY = my
  cam.camStartX = cam.targetX
  cam.camStartY = cam.targetY
}

export function moveDrag(cam: Camera, mx: number, my: number): void {
  if (!cam.dragging) return
  cam.targetX = cam.camStartX + (mx - cam.dragStartX)
  cam.targetY = cam.camStartY + (my - cam.dragStartY)
}

export function endDrag(cam: Camera): void {
  cam.dragging = false
}

// Convert screen coords → world coords (accounting for camera)
export function screenToWorld(cam: Camera, sx: number, sy: number): { wx: number; wy: number } {
  return {
    wx: (sx - cam.x) / cam.zoom,
    wy: (sy - cam.y) / cam.zoom,
  }
}
