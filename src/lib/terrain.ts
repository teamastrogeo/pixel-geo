// ─── Real Terrain / Elevation Engine ────────────────────────────────────────
// Fetches real elevation data from Open-Meteo for the Kalgoorlie area
// and maps it to isometric tile heights + pixel terrain features

import { px } from './iso'

// ─── Kalgoorlie North site coordinates ──────────────────────────────────────
// Centre of drill grid: approx -30.735, 121.475
// We sample a grid spanning ~2km × 2km around the site

const SITE_LAT = -30.735
const SITE_LON = 121.475
const GRID_SIZE = 12         // 12×12 grid of elevation points (144 total, fits API limits)
const GRID_SPAN = 0.02       // ~2km in degrees at this latitude
const HALF_SPAN = GRID_SPAN / 2

// ─── Elevation data cache ───────────────────────────────────────────────────

export interface ElevationGrid {
  data: number[][]    // [row][col] elevation in metres
  minElev: number
  maxElev: number
  range: number
  loaded: boolean
  loading: boolean
}

let cachedGrid: ElevationGrid = {
  data: [],
  minElev: 360,
  maxElev: 380,
  range: 20,
  loaded: false,
  loading: false,
}

// Generate fallback elevation data based on realistic Kalgoorlie terrain
// Kalgoorlie is on the Yilgarn Craton — gently undulating with
// NW-trending ridges of BIF/greenstone, broad valleys of regolith
function generateRealisticFallback(): number[][] {
  const grid: number[][] = []
  for (let row = 0; row < GRID_SIZE; row++) {
    grid[row] = []
    for (let col = 0; col < GRID_SIZE; col++) {
      // Base elevation ~360m
      let elev = 360

      // NW-trending ridge (typical greenstone belt structure)
      const ridgeDist = Math.abs((col - row) * 0.7 - 3)
      if (ridgeDist < 3) {
        elev += (3 - ridgeDist) * 6  // ridge up to +18m
      }

      // Secondary ridge (parallel, offset)
      const ridge2Dist = Math.abs((col - row) * 0.7 - 9)
      if (ridge2Dist < 2) {
        elev += (2 - ridge2Dist) * 4  // smaller ridge +8m
      }

      // Broad valley/drainage in between
      const valleyDist = Math.abs((col + row * 0.3) - 10)
      if (valleyDist < 4) {
        elev -= (4 - valleyDist) * 1.5  // subtle valley -6m
      }

      // Small outcrop knolls (scattered)
      const knollSeed = Math.sin(col * 3.7 + row * 5.3) * Math.cos(col * 1.3 + row * 2.1)
      if (knollSeed > 0.7) {
        elev += (knollSeed - 0.7) * 25  // small knoll up to +7m
      }

      // Gentle regional slope (NE to SW dip)
      elev += (GRID_SIZE - row - col) * 0.3

      // Some noise for natural variation
      elev += Math.sin(col * 2.1 + row * 1.7) * 2
      elev += Math.cos(col * 0.8 + row * 3.2) * 1.5

      grid[row]![col] = Math.round(elev * 10) / 10
    }
  }
  return grid
}

// ─── Fetch real elevation from Open-Meteo ───────────────────────────────────

export async function fetchElevation(): Promise<void> {
  if (cachedGrid.loaded || cachedGrid.loading) return
  cachedGrid.loading = true

  // Build arrays of lat/lon for the grid
  const lats: number[] = []
  const lons: number[] = []

  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const lat = SITE_LAT - HALF_SPAN + (row / (GRID_SIZE - 1)) * GRID_SPAN
      const lon = SITE_LON - HALF_SPAN + (col / (GRID_SIZE - 1)) * GRID_SPAN
      lats.push(Math.round(lat * 10000) / 10000)
      lons.push(Math.round(lon * 10000) / 10000)
    }
  }

  try {
    // Open-Meteo elevation API (free, no key needed)
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats.join(',')}&longitude=${lons.join(',')}`
    const res = await fetch(url)

    if (res.ok) {
      const json = await res.json()
      const elevations: number[] = json.elevation ?? []

      if (elevations.length === GRID_SIZE * GRID_SIZE) {
        const grid: number[][] = []
        let minE = Infinity
        let maxE = -Infinity

        for (let row = 0; row < GRID_SIZE; row++) {
          grid[row] = []
          for (let col = 0; col < GRID_SIZE; col++) {
            const e = elevations[row * GRID_SIZE + col] ?? 360
            grid[row]![col] = e
            if (e < minE) minE = e
            if (e > maxE) maxE = e
          }
        }

        cachedGrid = {
          data: grid,
          minElev: minE,
          maxElev: maxE,
          range: Math.max(maxE - minE, 1),
          loaded: true,
          loading: false,
        }
        console.log(`[Terrain] Loaded ${GRID_SIZE}×${GRID_SIZE} elevation grid: ${minE.toFixed(1)}m – ${maxE.toFixed(1)}m`)
        return
      }
    }

    // Fallback
    console.warn('[Terrain] API response invalid, using generated terrain')
    loadFallback()
  } catch (err) {
    console.warn('[Terrain] API failed, using generated terrain:', err)
    loadFallback()
  }
}

function loadFallback() {
  const grid = generateRealisticFallback()
  let minE = Infinity
  let maxE = -Infinity
  for (const row of grid) {
    for (const e of row!) {
      if (e < minE) minE = e
      if (e > maxE) maxE = e
    }
  }
  cachedGrid = {
    data: grid,
    minElev: minE,
    maxElev: maxE,
    range: Math.max(maxE - minE, 1),
    loaded: true,
    loading: false,
  }
}

// ─── Accessors ──────────────────────────────────────────────────────────────

export function getElevationGrid(): ElevationGrid {
  return cachedGrid
}

// Get elevation at a grid position (0–19, 0–19), with bilinear interpolation
export function getElevationAt(gx: number, gy: number): number {
  if (!cachedGrid.loaded || cachedGrid.data.length === 0) return 360

  // Map iso grid coords to elevation grid coords
  // Our iso grid runs gx: -5 to 20, gy: -5 to 20
  // Map to elevation grid 0–19
  const ex = ((gx + 2) / 18) * (GRID_SIZE - 1)
  const ey = ((gy + 2) / 18) * (GRID_SIZE - 1)

  const x0 = Math.floor(ex)
  const y0 = Math.floor(ey)
  const x1 = Math.min(x0 + 1, GRID_SIZE - 1)
  const y1 = Math.min(y0 + 1, GRID_SIZE - 1)

  if (x0 < 0 || y0 < 0 || x0 >= GRID_SIZE || y0 >= GRID_SIZE) {
    return cachedGrid.minElev
  }

  const fx = ex - x0
  const fy = ey - y0

  const e00 = cachedGrid.data[y0]?.[x0] ?? cachedGrid.minElev
  const e10 = cachedGrid.data[y0]?.[x1] ?? cachedGrid.minElev
  const e01 = cachedGrid.data[y1]?.[x0] ?? cachedGrid.minElev
  const e11 = cachedGrid.data[y1]?.[x1] ?? cachedGrid.minElev

  // Bilinear interpolation
  const top = e00 + (e10 - e00) * fx
  const bot = e01 + (e11 - e01) * fx
  return top + (bot - top) * fy
}

// Get normalized height (0–1) for rendering
export function getNormalizedHeight(gx: number, gy: number): number {
  const elev = getElevationAt(gx, gy)
  return (elev - cachedGrid.minElev) / cachedGrid.range
}

// Get slope at a grid position (for determining terrain features)
export function getSlopeAt(gx: number, gy: number): number {
  const e = getElevationAt(gx, gy)
  const eN = getElevationAt(gx, gy - 0.5)
  const eS = getElevationAt(gx, gy + 0.5)
  const eE = getElevationAt(gx + 0.5, gy)
  const eW = getElevationAt(gx - 0.5, gy)
  const dx = eE - eW
  const dy = eS - eN
  return Math.sqrt(dx * dx + dy * dy)
}

// ─── Terrain type classification based on elevation + slope ─────────────────

export type TerrainType = 'flat' | 'gentle_slope' | 'ridge' | 'outcrop' | 'valley' | 'hilltop'

export function getTerrainType(gx: number, gy: number): TerrainType {
  const h = getNormalizedHeight(gx, gy)
  const slope = getSlopeAt(gx, gy)

  // High + steep = outcrop/ridge
  if (h > 0.7 && slope > 3) return 'outcrop'
  if (h > 0.6 && slope > 2) return 'ridge'

  // High + flat = hilltop
  if (h > 0.7) return 'hilltop'

  // Low = valley
  if (h < 0.2) return 'valley'

  // Moderate slope
  if (slope > 1.5) return 'gentle_slope'

  return 'flat'
}

// ─── Ground color based on real elevation ───────────────────────────────────

export function getTerrainGroundColor(gx: number, gy: number): { base: string; stroke: string } {
  const h = getNormalizedHeight(gx, gy)
  const type = getTerrainType(gx, gy)

  switch (type) {
    case 'outcrop':
      return { base: '#4a3a28', stroke: '#5a4830' }  // exposed rock
    case 'ridge':
      return { base: '#3d3020', stroke: '#4a3828' }   // rocky ridge
    case 'hilltop':
      return { base: '#3a3520', stroke: '#454028' }   // laterite cap
    case 'valley':
      return { base: '#1e2810', stroke: '#263014' }   // deeper soil, more vegetation
    case 'gentle_slope':
      return { base: '#2e2818', stroke: '#383220' }   // colluvium
    default: {
      // Flat — interpolate between regolith colors based on height
      const r = Math.round(0x1e + h * 0x1e)
      const g = Math.round(0x24 + h * 0x10)
      const b = Math.round(0x10 + h * 0x0a)
      const rs = Math.round(r + 0x08)
      const gs = Math.round(g + 0x08)
      const bs = Math.round(b + 0x04)
      return {
        base: `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`,
        stroke: `#${rs.toString(16).padStart(2, '0')}${gs.toString(16).padStart(2, '0')}${bs.toString(16).padStart(2, '0')}`,
      }
    }
  }
}

// ─── Pixel art terrain feature renderers ────────────────────────────────────

// Rocky outcrop — bigger and more prominent based on height
export function drawTerrainOutcrop(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  height: number,  // 0-1 normalized
  frame: number
) {
  const size = 8 + Math.round(height * 16)
  const hOff = Math.round(height * 12)  // vertical offset for elevation

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.2)'
  ctx.beginPath()
  ctx.ellipse(sx + 4, sy + 2 - hOff, size * 0.8, size * 0.3, 0, 0, Math.PI * 2)
  ctx.fill()

  // Main rock body
  ctx.fillStyle = '#5a4a38'
  ctx.beginPath()
  ctx.moveTo(sx - size * 0.5, sy - hOff)
  ctx.lineTo(sx - size * 0.3, sy - size * 0.7 - hOff)
  ctx.lineTo(sx + size * 0.1, sy - size * 0.9 - hOff)
  ctx.lineTo(sx + size * 0.5, sy - size * 0.6 - hOff)
  ctx.lineTo(sx + size * 0.6, sy - hOff)
  ctx.closePath()
  ctx.fill()

  // Light face
  ctx.fillStyle = '#6a5a48'
  ctx.beginPath()
  ctx.moveTo(sx + size * 0.1, sy - size * 0.9 - hOff)
  ctx.lineTo(sx + size * 0.5, sy - size * 0.6 - hOff)
  ctx.lineTo(sx + size * 0.6, sy - hOff)
  ctx.lineTo(sx + size * 0.2, sy - size * 0.2 - hOff)
  ctx.closePath()
  ctx.fill()

  // Quartz veins (white streaks)
  if (height > 0.5) {
    ctx.strokeStyle = '#ddd8c8'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(sx - size * 0.2, sy - size * 0.3 - hOff)
    ctx.lineTo(sx + size * 0.3, sy - size * 0.5 - hOff)
    ctx.stroke()
  }

  // Iron staining (orange patches on rock)
  if (height > 0.3) {
    px(ctx, sx - 2, sy - size * 0.4 - hOff, 4, 3, '#8b4513')
    px(ctx, sx + 4, sy - size * 0.6 - hOff, 3, 2, '#a0522d')
  }
}

// Ridge line — elongated rocky spine
export function drawTerrainRidge(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  height: number
) {
  const hOff = Math.round(height * 10)

  // Ridge spine
  ctx.fillStyle = '#4a3a2a'
  ctx.beginPath()
  ctx.moveTo(sx - 16, sy - 2 - hOff)
  ctx.lineTo(sx - 8, sy - 8 - hOff)
  ctx.lineTo(sx, sy - 10 - hOff)
  ctx.lineTo(sx + 8, sy - 7 - hOff)
  ctx.lineTo(sx + 16, sy - 2 - hOff)
  ctx.lineTo(sx + 16, sy - hOff)
  ctx.lineTo(sx - 16, sy - hOff)
  ctx.closePath()
  ctx.fill()

  // Highlight
  ctx.fillStyle = '#5a4a38'
  ctx.beginPath()
  ctx.moveTo(sx - 8, sy - 8 - hOff)
  ctx.lineTo(sx, sy - 10 - hOff)
  ctx.lineTo(sx + 8, sy - 7 - hOff)
  ctx.lineTo(sx + 4, sy - 4 - hOff)
  ctx.lineTo(sx - 4, sy - 5 - hOff)
  ctx.closePath()
  ctx.fill()

  // Laterite rubble at base
  for (let i = -12; i < 14; i += 4) {
    px(ctx, sx + i, sy - 1 - hOff, 2, 1, '#3a2a1a')
  }
}

// Hill / elevated terrain with mulga scrub
export function drawTerrainHill(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  height: number
) {
  const hOff = Math.round(height * 8)

  // Gentle mound
  ctx.fillStyle = '#343020'
  ctx.beginPath()
  ctx.ellipse(sx, sy - 3 - hOff, 14, 5, 0, 0, Math.PI * 2)
  ctx.fill()

  // Scrubby vegetation on top
  ctx.fillStyle = '#2a3a18'
  ctx.beginPath()
  ctx.arc(sx - 4, sy - 6 - hOff, 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1e3010'
  ctx.beginPath()
  ctx.arc(sx + 4, sy - 5 - hOff, 3, 0, Math.PI * 2)
  ctx.fill()
}

// Valley / drainage — darker soil, some mulga trees
export function drawTerrainValley(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number
) {
  // Darker ground patch (alluvial)
  ctx.fillStyle = 'rgba(20,30,10,0.3)'
  ctx.beginPath()
  ctx.ellipse(sx, sy, 12, 5, 0.3, 0, Math.PI * 2)
  ctx.fill()

  // Small mulga tree
  // Trunk
  px(ctx, sx - 1, sy - 8, 2, 8, '#3a2a18')
  // Canopy
  ctx.fillStyle = '#1e3810'
  ctx.beginPath()
  ctx.arc(sx, sy - 11, 5, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#264414'
  ctx.beginPath()
  ctx.arc(sx + 2, sy - 9, 4, 0, Math.PI * 2)
  ctx.fill()
}

// ─── Elevation contour lines ────────────────────────────────────────────────

export function drawContourHint(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  elevation: number,
  minElev: number,
  interval: number
) {
  // Draw a subtle contour line hint every `interval` metres
  const relElev = elevation - minElev
  const distToContour = relElev % interval
  if (distToContour < 0.5 || distToContour > interval - 0.5) {
    ctx.strokeStyle = 'rgba(255,200,100,0.08)'
    ctx.lineWidth = 1
    // Small dash on tile
    ctx.beginPath()
    ctx.moveTo(sx - 10, sy)
    ctx.lineTo(sx + 10, sy)
    ctx.stroke()
  }
}

// ─── Elevation HUD ──────────────────────────────────────────────────────────

export function drawElevationHUD(
  ctx: CanvasRenderingContext2D,
  W: number,
  grid: ElevationGrid
) {
  if (!grid.loaded) return

  const panelW = 120
  const panelH = 50
  const panelX = W - panelW - 10
  const panelY = 160  // below weather HUD

  ctx.fillStyle = 'rgba(6,8,15,0.85)'
  ctx.fillRect(panelX, panelY, panelW, panelH)
  ctx.strokeStyle = '#1e2d3d'
  ctx.lineWidth = 1
  ctx.strokeRect(panelX, panelY, panelW, panelH)

  // Accent
  px(ctx, panelX, panelY, 3, panelH, '#8b6914')

  // Title
  ctx.font = 'bold 9px "Segoe UI", "Helvetica Neue", Arial, sans-serif'
  ctx.fillStyle = '#8b6914'
  ctx.fillText('ELEVATION', panelX + 8, panelY + 12)

  // Range
  ctx.font = '10px "Cascadia Code", "Consolas", "SF Mono", monospace'
  ctx.fillStyle = '#aaa'
  ctx.fillText(`${grid.minElev.toFixed(0)}m – ${grid.maxElev.toFixed(0)}m`, panelX + 8, panelY + 26)

  // Mini elevation gradient bar
  const barX = panelX + 8
  const barY = panelY + 32
  const barW = panelW - 16
  const barH = 8
  for (let i = 0; i < barW; i++) {
    const t = i / barW
    const r = Math.round(0x1e + t * 0x3c)
    const g = Math.round(0x24 + t * 0x20)
    const b = Math.round(0x10 + t * 0x10)
    ctx.fillStyle = `rgb(${r},${g},${b})`
    ctx.fillRect(barX + i, barY, 1, barH)
  }
  ctx.strokeStyle = '#444'
  ctx.lineWidth = 0.5
  ctx.strokeRect(barX, barY, barW, barH)

  // Labels
  ctx.font = '7px "Cascadia Code", "Consolas", "SF Mono", monospace'
  ctx.fillStyle = '#5f574f'
  ctx.fillText('LOW', barX, barY + barH + 8)
  ctx.fillText('HIGH', barX + barW - 20, barY + barH + 8)
}
