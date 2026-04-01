// ─── Isometric 2.5D Engine ──────────────────────────────────────────────────
// Converts grid coords → screen coords with proper z-sorting

export const TILE_W = 64   // tile width in screen px
export const TILE_H = 32   // tile height in screen px (half of W = standard iso ratio)

export interface IsoPoint {
  gx: number  // grid x
  gy: number  // grid y
  gz?: number // grid z (height)
}

export interface ScreenPoint {
  sx: number
  sy: number
}

/** Convert isometric grid (gx, gy) → screen pixel (sx, sy) */
export function isoToScreen(gx: number, gy: number, offsetX: number, offsetY: number): ScreenPoint {
  return {
    sx: (gx - gy) * (TILE_W / 2) + offsetX,
    sy: (gx + gy) * (TILE_H / 2) + offsetY,
  }
}

/** Sort entities by depth: higher gy+gx drawn last (painter's algorithm) */
export function isoDepth(gx: number, gy: number): number {
  return gx + gy
}

// ─── Pixel drawing helpers ──────────────────────────────────────────────────

export function px(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
  color: string
) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}

export function txt(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number, y: number,
  color = '#fff1e8',
  size = 7
) {
  ctx.fillStyle = color
  ctx.font = `bold ${size + 3}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`
  ctx.fillText(text, Math.round(x), Math.round(y))
}

export function monoTxt(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number, y: number,
  color = '#fff1e8',
  size = 14
) {
  ctx.fillStyle = color
  ctx.font = `${size}px "Cascadia Code", "Consolas", "SF Mono", monospace`
  ctx.fillText(text, Math.round(x), Math.round(y))
}

// ─── Isometric tile drawing ─────────────────────────────────────────────────

/** Draw a flat diamond-shaped ground tile */
export function drawIsoTile(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  color: string,
  strokeColor?: string
) {
  const hw = TILE_W / 2
  const hh = TILE_H / 2
  ctx.beginPath()
  ctx.moveTo(sx, sy - hh)       // top
  ctx.lineTo(sx + hw, sy)       // right
  ctx.lineTo(sx, sy + hh)       // bottom
  ctx.lineTo(sx - hw, sy)       // left
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  if (strokeColor) {
    ctx.strokeStyle = strokeColor
    ctx.lineWidth = 1
    ctx.stroke()
  }
}

/** Draw an isometric box (floor + left wall + right wall) */
export function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  boxH: number,             // height in px
  topColor: string,
  leftColor: string,
  rightColor: string
) {
  const hw = TILE_W / 2
  const hh = TILE_H / 2

  // Top face
  ctx.beginPath()
  ctx.moveTo(sx, sy - hh - boxH)
  ctx.lineTo(sx + hw, sy - boxH)
  ctx.lineTo(sx, sy + hh - boxH)
  ctx.lineTo(sx - hw, sy - boxH)
  ctx.closePath()
  ctx.fillStyle = topColor
  ctx.fill()

  // Left wall
  ctx.beginPath()
  ctx.moveTo(sx - hw, sy - boxH)
  ctx.lineTo(sx, sy + hh - boxH)
  ctx.lineTo(sx, sy + hh)
  ctx.lineTo(sx - hw, sy)
  ctx.closePath()
  ctx.fillStyle = leftColor
  ctx.fill()

  // Right wall
  ctx.beginPath()
  ctx.moveTo(sx + hw, sy - boxH)
  ctx.lineTo(sx, sy + hh - boxH)
  ctx.lineTo(sx, sy + hh)
  ctx.lineTo(sx + hw, sy)
  ctx.closePath()
  ctx.fillStyle = rightColor
  ctx.fill()
}
