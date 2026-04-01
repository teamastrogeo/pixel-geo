// ─── Isometric Building Renderers (v2 — larger, more detailed) ─────────────
import { px, txt, monoTxt, drawIsoBox, TILE_W, TILE_H } from './iso'

// ─── Drill Rig ──────────────────────────────────────────────────────────────

export function drawDrillRig(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  active: boolean, frame: number
) {
  // Base platform — wide iso box
  drawIsoBox(ctx, sx, sy, 8, '#4a4a4a', '#3a3a3a', '#404040')
  drawIsoBox(ctx, sx + 30, sy - 8, 6, '#4a4a4a', '#3a3a3a', '#404040')

  // Mud tank (left)
  drawIsoBox(ctx, sx - 28, sy + 6, 22, '#2a4a5a', '#1a3a4a', '#1e3e4e')
  px(ctx, sx - 34, sy + 6 - 22 - 4, 12, 4, '#3a5a6a')  // top rim

  // ── Derrick tower ──
  const towerH = 120
  const tw = 16

  // Tower legs (pair)
  px(ctx, sx - tw / 2 - 8, sy - towerH, 5, towerH - 12, '#3a3a3a')
  px(ctx, sx + tw / 2 + 3,  sy - towerH, 5, towerH - 12, '#3a3a3a')

  // Tower body (main mast)
  px(ctx, sx - tw / 2, sy - towerH, tw, towerH - 8, '#2d2d2d')
  px(ctx, sx - tw / 2 + 2, sy - towerH + 2, tw - 4, towerH - 12, '#222')

  // Cross braces
  ctx.strokeStyle = '#444'
  ctx.lineWidth = 1
  for (let i = 0; i < 6; i++) {
    const by = sy - 22 - i * 16
    ctx.beginPath(); ctx.moveTo(sx - 10, by); ctx.lineTo(sx + 10, by - 14); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(sx + 10, by); ctx.lineTo(sx - 10, by - 14); ctx.stroke()
  }

  // Derrick crown
  px(ctx, sx - 6, sy - towerH - 10, 12, 12, '#2d2d2d')
  px(ctx, sx - 3, sy - towerH - 18, 6, 10, '#3a3a3a')

  // Warning light (flashing)
  const lightOn = active && frame % 30 < 15
  px(ctx, sx - 4, sy - towerH - 22, 8, 6, lightOn ? '#ff004d' : '#1a0010')
  if (lightOn) {
    ctx.fillStyle = 'rgba(255,0,77,0.08)'
    ctx.beginPath()
    ctx.arc(sx, sy - towerH - 19, 20, 0, Math.PI * 2)
    ctx.fill()
  }

  // Drill string (animated)
  const pulse = active ? Math.round(Math.sin(frame * 0.2) * 4) : 0
  px(ctx, sx - 1, sy - towerH + 24, 3, towerH - 34 + pulse, '#888')

  // Drill bit
  px(ctx, sx - 3, sy - 6 + pulse, 6, 8, '#ffa300')
  px(ctx, sx - 2, sy + 2 + pulse, 4, 4, '#ffec27')

  // Engine block (right)
  drawIsoBox(ctx, sx + 26, sy - 2, 18, '#555', '#444', '#4a4a4a')

  // Exhaust puff
  if (active) {
    const puffAlpha = (frame % 16 < 8) ? 0.3 : 0.1
    ctx.fillStyle = `rgba(100,100,100,${puffAlpha})`
    ctx.fillRect(sx + 34, sy - 28, 8, 8)
    ctx.fillStyle = `rgba(80,80,80,${puffAlpha * 0.5})`
    ctx.fillRect(sx + 38, sy - 38, 10, 10)
  }

  // Rod rack (neat row of rods)
  for (let i = 0; i < 6; i++) {
    px(ctx, sx + 48 + i * 3, sy - 36, 2, 36, '#666')
  }

  // Drill cuttings pile
  ctx.fillStyle = '#4a3f2f'
  ctx.beginPath()
  ctx.moveTo(sx + 10, sy + 4)
  ctx.lineTo(sx + 30, sy + 4)
  ctx.lineTo(sx + 20, sy - 8)
  ctx.closePath()
  ctx.fill()

  txt(ctx, 'DRILL RIG', sx - 26, sy + 20, '#ffa300', 7)
}

// ─── Core Shed ──────────────────────────────────────────────────────────────

export function drawCoreShed(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  frame: number
) {
  const w = 70, h = 44

  // Foundation
  drawIsoBox(ctx, sx, sy, 4, '#3a3a3a', '#2e2e2e', '#333')

  // Walls — corrugated steel container
  px(ctx, sx - w / 2, sy - h - 4, w, h, '#1a2a3a')
  px(ctx, sx - w / 2 + 2, sy - h - 2, w - 4, h - 2, '#142430')

  // Wall corrugation lines
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#162838' : '#122030'
    ctx.fillRect(sx - w / 2 + 4 + i * 8, sy - h, 6, h - 6)
  }

  // Corrugated roof
  for (let i = 0; i < 7; i++) {
    px(ctx, sx - w / 2 - 2 + i * 11, sy - h - 12, 9, 10, '#2a3a4a')
    px(ctx, sx - w / 2 + i * 11, sy - h - 14, 5, 4, '#3a4a5a')
  }
  px(ctx, sx - w / 2 - 4, sy - h - 6, w + 8, 4, '#1e2d3d')

  // Door opening (wide — for tray trolley)
  px(ctx, sx - 10, sy - 30, 20, 26, '#0a0e17')
  ctx.strokeStyle = '#1e2d3d'
  ctx.lineWidth = 2
  ctx.strokeRect(sx - 10, sy - 30, 20, 26)

  // Core trays visible inside (rows of coloured core)
  const coreColors = ['#c2b280', '#a89060', '#ffa300', '#c2b280', '#888', '#c2b280']
  coreColors.forEach((c, i) => {
    px(ctx, sx - w / 2 + 8 + i * 5, sy - 20, 4, 14, c)
  })

  // More trays on the right side
  coreColors.forEach((c, i) => {
    px(ctx, sx + 10 + i * 5, sy - 20, 4, 14, c)
  })

  // Interior warm light
  if (frame % 80 < 65) {
    ctx.fillStyle = 'rgba(255,200,80,0.04)'
    ctx.fillRect(sx - w / 2 + 4, sy - h + 2, w - 8, h - 8)
  }

  // Outdoor core trays (outside the shed)
  for (let i = 0; i < 3; i++) {
    drawIsoBox(ctx, sx - w / 2 - 12 + i * 10, sy + 12 + i * 5, 4, '#6b5a3e', '#5a4a30', '#4a3a28')
  }

  txt(ctx, 'CORE SHED', sx - 28, sy + 28, '#29adff', 7)
}

// ─── Sample Prep Area ───────────────────────────────────────────────────────

export function drawSamplePrep(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
) {
  // Concrete slab
  drawIsoBox(ctx, sx, sy, 3, '#444', '#3a3a3a', '#3e3e3e')

  // Roof support poles (4 corners)
  const pw = 28, ph = 34
  px(ctx, sx - pw, sy - ph, 3, ph, '#555')
  px(ctx, sx + pw - 3, sy - ph, 3, ph, '#555')
  px(ctx, sx - pw + 16, sy - ph, 3, ph, '#555')
  px(ctx, sx + pw - 19, sy - ph, 3, ph, '#555')

  // Tin roof (wider than base)
  px(ctx, sx - pw - 4, sy - ph - 4, (pw + 4) * 2, 6, '#3a4a5a')
  px(ctx, sx - pw - 2, sy - ph - 8, (pw + 2) * 2, 6, '#2a3a4a')

  // Cutting bench (long)
  drawIsoBox(ctx, sx, sy - 4, 12, '#6b5a3e', '#5a4a30', '#4a3a28')

  // Rock saw
  px(ctx, sx - 8, sy - 20, 10, 4, '#888')
  px(ctx, sx - 4, sy - 26, 3, 8, '#aaa')
  // Blade (spinning animation)
  px(ctx, sx - 3, sy - 28, 6, 2, '#ccc')

  // Sample bags (calico bags)
  for (let i = 0; i < 4; i++) {
    px(ctx, sx + 14 + i * 7, sy - 10 - i * 2, 6, 10, '#c2b280')
    px(ctx, sx + 15 + i * 7, sy - 12 - i * 2, 4, 3, '#888')  // tag
  }

  // Crusher
  drawIsoBox(ctx, sx - 24, sy + 2, 14, '#555', '#444', '#4a4a4a')

  // Dust (if active)
  ctx.fillStyle = 'rgba(194,178,128,0.08)'
  ctx.beginPath()
  ctx.arc(sx, sy - 10, 30, 0, Math.PI * 2)
  ctx.fill()

  txt(ctx, 'SAMPLE PREP', sx - 34, sy + 20, '#ffec27', 7)
}

// ─── Site Office ────────────────────────────────────────────────────────────

export function drawSiteOffice(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  frame: number
) {
  const w = 72, h = 48

  // Foundation / stumps
  drawIsoBox(ctx, sx, sy, 6, '#3a3a3a', '#2e2e2e', '#333')

  // Walls — demountable office
  px(ctx, sx - w / 2, sy - h - 6, w, h, '#1e3040')
  px(ctx, sx - w / 2 + 2, sy - h - 4, w - 4, h - 2, '#162430')

  // Flat roof with slight overhang
  px(ctx, sx - w / 2 - 4, sy - h - 14, w + 8, 10, '#2a4060')

  // Satellite dish
  px(ctx, sx + w / 2 - 8, sy - h - 20, 8, 6, '#666')
  px(ctx, sx + w / 2 - 6, sy - h - 24, 4, 6, '#888')

  // Antenna mast
  px(ctx, sx + w / 2 - 2, sy - h - 34, 2, 22, '#888')
  px(ctx, sx + w / 2 - 4, sy - h - 34, 6, 2, '#aaa')

  // Window 1 (with screen glow)
  px(ctx, sx - w / 2 + 8, sy - h + 8, 20, 14, '#0a1828')
  const glow = 0.5 + Math.sin(frame * 0.06) * 0.15
  ctx.fillStyle = `rgba(41,173,255,${glow})`
  ctx.fillRect(sx - w / 2 + 10, sy - h + 10, 16, 10)
  ctx.strokeStyle = '#2d4a60'
  ctx.lineWidth = 1
  ctx.strokeRect(sx - w / 2 + 8, sy - h + 8, 20, 14)

  // Window 2
  px(ctx, sx + 8, sy - h + 8, 18, 14, '#0a1828')
  ctx.fillStyle = `rgba(41,173,255,${glow * 0.7})`
  ctx.fillRect(sx + 10, sy - h + 10, 14, 10)
  ctx.strokeStyle = '#2d4a60'
  ctx.strokeRect(sx + 8, sy - h + 8, 18, 14)

  // Door (with steps)
  px(ctx, sx - 6, sy - 28, 14, 22, '#0a1420')
  ctx.strokeStyle = '#2d4a60'
  ctx.lineWidth = 1
  ctx.strokeRect(sx - 6, sy - 28, 14, 22)
  px(ctx, sx + 5, sy - 18, 2, 2, '#888')
  // Steps
  drawIsoBox(ctx, sx + 2, sy + 2, 4, '#444', '#333', '#3a3a3a')

  // AC unit on roof
  drawIsoBox(ctx, sx + 18, sy - h - 12, 10, '#666', '#555', '#5a5a5a')

  // Sign on wall
  px(ctx, sx - w / 2 + 8, sy - h + 28, 24, 8, '#1a3a1a')
  txt(ctx, 'GEO', sx - w / 2 + 10, sy - h + 34, '#00e436', 6)

  txt(ctx, 'SITE OFFICE', sx - 34, sy + 20, '#00e436', 7)
}

// ─── Camp Dongas ────────────────────────────────────────────────────────────

export function drawDonga(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  label: string
) {
  const w = 54, h = 28

  // Container body
  px(ctx, sx - w / 2, sy - h, w, h, '#2a2a3a')
  px(ctx, sx - w / 2 + 2, sy - h + 2, w - 4, h - 4, '#222230')

  // Roof
  px(ctx, sx - w / 2 - 2, sy - h - 4, w + 4, 5, '#3a3a4a')

  // Door
  px(ctx, sx - 5, sy - 16, 10, 16, '#151520')
  px(ctx, sx + 3, sy - 10, 2, 2, '#666')

  // Window
  px(ctx, sx + 12, sy - h + 8, 10, 8, '#1a1a30')
  ctx.fillStyle = 'rgba(255,200,80,0.12)'
  ctx.fillRect(sx + 13, sy - h + 9, 8, 6)

  // Second window
  px(ctx, sx - w / 2 + 6, sy - h + 8, 10, 8, '#1a1a30')
  ctx.fillStyle = 'rgba(255,200,80,0.08)'
  ctx.fillRect(sx - w / 2 + 7, sy - h + 9, 8, 6)

  // AC unit
  px(ctx, sx + w / 2 - 10, sy - h - 6, 8, 6, '#555')

  txt(ctx, label, sx - 18, sy + 10, '#5f574f', 6)
}

// ─── Mess Hall ──────────────────────────────────────────────────────────────

export function drawMessHall(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  frame: number
) {
  const w = 64, h = 36

  // Container
  px(ctx, sx - w / 2, sy - h, w, h, '#2a2a20')
  px(ctx, sx - w / 2 + 2, sy - h + 2, w - 4, h - 4, '#222218')

  // Roof
  px(ctx, sx - w / 2 - 3, sy - h - 6, w + 6, 8, '#3a3a2a')

  // Chimney + smoke
  px(ctx, sx + 14, sy - h - 14, 8, 10, '#444')
  if (frame % 40 < 30) {
    ctx.fillStyle = 'rgba(100,100,100,0.25)'
    ctx.fillRect(sx + 15, sy - h - 22, 6, 6)
    ctx.fillStyle = 'rgba(80,80,80,0.12)'
    ctx.fillRect(sx + 16, sy - h - 32, 8, 8)
    ctx.fillStyle = 'rgba(60,60,60,0.06)'
    ctx.fillRect(sx + 18, sy - h - 42, 10, 10)
  }

  // Wide door
  px(ctx, sx - 6, sy - 22, 14, 22, '#151510')

  // Menu board
  px(ctx, sx - w / 2 + 6, sy - h + 6, 14, 10, '#c2b280')
  txt(ctx, 'MENU', sx - w / 2 + 7, sy - h + 14, '#333', 4)

  // Outdoor table (picnic benches for smoko)
  drawIsoBox(ctx, sx + w / 2 + 10, sy + 4, 6, '#6b5a3e', '#5a4a30', '#4a3a28')
  drawIsoBox(ctx, sx + w / 2 + 26, sy + 4, 6, '#6b5a3e', '#5a4a30', '#4a3a28')

  txt(ctx, 'MESS HALL', sx - 28, sy + 18, '#ffa300', 7)
}

// ─── Generator ──────────────────────────────────────────────────────────────

export function drawGenerator(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  frame: number
) {
  // Concrete pad
  drawIsoBox(ctx, sx, sy, 3, '#444', '#3a3a3a', '#3e3e3e')

  // Gen-set body
  drawIsoBox(ctx, sx, sy - 3, 20, '#3a5a3a', '#2a4a2a', '#2e4e2e')

  // Control panel
  px(ctx, sx - 12, sy - 30, 8, 10, '#222')
  px(ctx, sx - 11, sy - 29, 2, 2, '#00e436')  // green LED
  px(ctx, sx - 8, sy - 29, 2, 2, '#ff004d')   // red LED

  // Exhaust stack
  px(ctx, sx + 4, sy - 38, 5, 16, '#555')

  // Smoke puffs (always running)
  const puffFrame = frame % 30
  if (puffFrame < 20) {
    ctx.fillStyle = 'rgba(100,100,100,0.2)'
    ctx.fillRect(sx + 5, sy - 44 - puffFrame * 0.5, 4, 4)
    ctx.fillStyle = 'rgba(80,80,80,0.1)'
    ctx.fillRect(sx + 6, sy - 52 - puffFrame * 0.3, 6, 6)
  }

  // Fuel tanks (two red drums)
  drawIsoBox(ctx, sx + 30, sy - 2, 14, '#5a2a2a', '#4a1a1a', '#4e1e1e')
  drawIsoBox(ctx, sx + 44, sy - 2, 14, '#5a2a2a', '#4a1a1a', '#4e1e1e')
  txt(ctx, 'DIESEL', sx + 26, sy + 14, '#ff004d', 5)

  // Safety bund (yellow/black)
  ctx.strokeStyle = '#ffec27'
  ctx.lineWidth = 2
  ctx.setLineDash([4, 4])
  ctx.strokeRect(sx + 22, sy - 18, 32, 22)
  ctx.setLineDash([])

  txt(ctx, 'GEN-SET', sx - 22, sy + 14, '#00e436', 7)
}

// ─── Water Tanks ────────────────────────────────────────────────────────────

export function drawWaterTanks(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
) {
  // Two poly tanks on stands
  for (let i = 0; i < 2; i++) {
    const tx = sx + i * 32

    // Stand
    px(ctx, tx - 6, sy - 6, 4, 6, '#444')
    px(ctx, tx + 2, sy - 6, 4, 6, '#444')

    // Tank body
    px(ctx, tx - 10, sy - 30, 20, 24, '#2a4a5a')
    px(ctx, tx - 8, sy - 28, 16, 20, '#1a3a4a')

    // Tank top (ellipse)
    ctx.fillStyle = '#3a5a6a'
    ctx.beginPath()
    ctx.ellipse(tx, sy - 30, 10, 5, 0, 0, Math.PI * 2)
    ctx.fill()

    // Water level indicator
    px(ctx, tx + 10, sy - 26, 3, 20, '#333')
    const level = i === 0 ? 14 : 8
    px(ctx, tx + 10, sy - 12, 3, level, '#29adff')

    // Pipe out
    px(ctx, tx - 10, sy - 14, 4, 2, '#666')
    px(ctx, tx - 14, sy - 14, 2, 8, '#666')
  }

  txt(ctx, 'WATER', sx - 4, sy + 12, '#29adff', 7)
}

// ─── Access Track ───────────────────────────────────────────────────────────

export function drawTrackSegment(
  ctx: CanvasRenderingContext2D,
  x1: number, y1: number,
  x2: number, y2: number,
) {
  // Wider graded road
  ctx.strokeStyle = '#3d3018'
  ctx.lineWidth = 14
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()

  // Road edges
  ctx.strokeStyle = '#4a3f2f'
  ctx.lineWidth = 1
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const perpX = Math.sin(angle) * 6
  const perpY = -Math.cos(angle) * 6
  ctx.beginPath()
  ctx.moveTo(x1 + perpX, y1 + perpY)
  ctx.lineTo(x2 + perpX, y2 + perpY)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x1 - perpX, y1 - perpY)
  ctx.lineTo(x2 - perpX, y2 - perpY)
  ctx.stroke()

  // Tyre tracks
  ctx.strokeStyle = '#2d2410'
  ctx.lineWidth = 2
  ctx.setLineDash([6, 6])
  ctx.beginPath()
  ctx.moveTo(x1 + perpX * 0.4, y1 + perpY * 0.4)
  ctx.lineTo(x2 + perpX * 0.4, y2 + perpY * 0.4)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x1 - perpX * 0.4, y1 - perpY * 0.4)
  ctx.lineTo(x2 - perpX * 0.4, y2 - perpY * 0.4)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.lineCap = 'butt'
}

// ─── Terrain Features ───────────────────────────────────────────────────────

export function drawRockOutcrop(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  size: number
) {
  // Main rock body
  ctx.fillStyle = '#4a3f2f'
  ctx.beginPath()
  ctx.moveTo(sx - size, sy)
  ctx.lineTo(sx - size * 0.6, sy - size * 0.8)
  ctx.lineTo(sx, sy - size)
  ctx.lineTo(sx + size * 0.5, sy - size * 0.7)
  ctx.lineTo(sx + size, sy)
  ctx.closePath()
  ctx.fill()

  // Highlight
  ctx.fillStyle = '#6b5a3e'
  ctx.beginPath()
  ctx.moveTo(sx - size * 0.4, sy - size * 0.3)
  ctx.lineTo(sx, sy - size)
  ctx.lineTo(sx + size * 0.3, sy - size * 0.5)
  ctx.lineTo(sx, sy - size * 0.2)
  ctx.closePath()
  ctx.fill()
}

export function drawBush(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  size: number
) {
  // Trunk
  px(ctx, sx - 1, sy - size * 0.3, 2, size * 0.3, '#3d2d1d')

  // Foliage (sparse Australian bush)
  ctx.fillStyle = '#1a3a1a'
  ctx.beginPath()
  ctx.arc(sx, sy - size * 0.5, size * 0.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#224422'
  ctx.beginPath()
  ctx.arc(sx + size * 0.2, sy - size * 0.6, size * 0.3, 0, Math.PI * 2)
  ctx.fill()
}

export function drawSpinifex(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
) {
  // Spinifex grass clump
  const spines = [[-4, -8], [-2, -12], [0, -10], [2, -14], [4, -9], [6, -11]]
  spines.forEach(([dx, dy]) => {
    ctx.strokeStyle = '#3a5a1a'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.lineTo(sx + (dx ?? 0), sy + (dy ?? 0))
    ctx.stroke()
  })
  // Base
  ctx.fillStyle = '#2a4a12'
  ctx.beginPath()
  ctx.ellipse(sx, sy, 6, 3, 0, 0, Math.PI * 2)
  ctx.fill()
}
