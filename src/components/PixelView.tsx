'use client'

import { useEffect, useRef, useCallback, useState } from 'react'
import type { Task } from '@/lib/types'
import { px, txt, monoTxt, isoToScreen, drawIsoTile, TILE_W, TILE_H } from '@/lib/iso'
import {
  drawDrillRig, drawCoreShed, drawSamplePrep,
  drawSiteOffice, drawDonga, drawMessHall,
  drawGenerator, drawWaterTanks, drawTrackSegment,
  drawRockOutcrop, drawBush, drawSpinifex,
} from '@/lib/buildings'
import {
  createCharacter, updateCharacter, moveCharacterTo,
  drawCharacter as drawChar, drawSpeechBubble,
  type Character,
} from '@/lib/characters'
import {
  getTimeState, drawDayNightSky, drawAmbientOverlay, drawTimeHUD,
} from '@/lib/daynight'
import {
  getWeather, drawWeatherEffects, drawWeatherHUD,
} from '@/lib/weather'
import {
  createCamera, updateCamera, zoomCamera,
  startDrag, moveDrag, endDrag, screenToWorld,
  type Camera,
} from '@/lib/camera'
import {
  drawToasts, spawnDemoNotifications, checkTaskNotifications,
} from '@/lib/notifications'
import {
  fetchElevation, getElevationGrid, getElevationAt,
  getNormalizedHeight, getTerrainType, getTerrainGroundColor,
  drawTerrainOutcrop, drawTerrainRidge, drawTerrainHill,
  drawTerrainValley, drawContourHint, drawElevationHUD,
} from '@/lib/terrain'
import {
  getShiftState, getActiveCrew, drawShiftHUD, drawCrewRoster,
} from '@/lib/shifts'
import {
  createBuilderState, drawSidebar, drawPlacedItem, drawPlacementGhost, drawMoveGhost,
  hitTestSidebar, hitTestPlacedItems, screenToGrid,
  type BuilderState, type ItemCategory, ITEM_CATALOG,
} from '@/lib/sitebuilder'
import {
  detectWorkflowGaps, compareScenarios, drawOrgChartHUD,
  drawFlowHUD, drawGapHUD, drawScenarioHUD,
} from '@/lib/workflow'
import type { OrgRole, WorkflowGap, ResourceScenario } from '@/lib/types'

interface Props {
  tasks: Task[]
}

// ─── Overlay modes ──────────────────────────────────────────────────────────

type OverlayMode = 'normal' | 'budget' | 'progress' | 'risk' | 'workflow'

// ─── Site Layout ────────────────────────────────────────────────────────────

interface SiteZone {
  id: string
  gx: number
  gy: number
  charOffX: number
  charOffY: number
  draw: (ctx: CanvasRenderingContext2D, sx: number, sy: number, frame: number) => void
}

const SITE_ZONES: SiteZone[] = [
  { id: 'drill',      gx: 10, gy: 2,  charOffX: -40, charOffY: -6,
    draw: (ctx, sx, sy, f) => drawDrillRig(ctx, sx, sy, true, f) },
  { id: 'coreShed',   gx: 7,  gy: 5,  charOffX: 40,  charOffY: -8,
    draw: (ctx, sx, sy, f) => drawCoreShed(ctx, sx, sy, f) },
  { id: 'samplePrep', gx: 5,  gy: 4,  charOffX: -36, charOffY: 0,
    draw: (ctx, sx, sy) => drawSamplePrep(ctx, sx, sy) },
  { id: 'siteOffice', gx: 4,  gy: 8,  charOffX: 36,  charOffY: -4,
    draw: (ctx, sx, sy, f) => drawSiteOffice(ctx, sx, sy, f) },
  { id: 'donga1',     gx: 1,  gy: 9,  charOffX: 0,   charOffY: 0,
    draw: (ctx, sx, sy) => drawDonga(ctx, sx, sy, 'DONGA A') },
  { id: 'donga2',     gx: 1,  gy: 11, charOffX: 0,   charOffY: 0,
    draw: (ctx, sx, sy) => drawDonga(ctx, sx, sy, 'DONGA B') },
  { id: 'messHall',   gx: 2,  gy: 13, charOffX: 30,  charOffY: -8,
    draw: (ctx, sx, sy, f) => drawMessHall(ctx, sx, sy, f) },
  { id: 'genset',     gx: 10, gy: 8,  charOffX: 0,   charOffY: 0,
    draw: (ctx, sx, sy, f) => drawGenerator(ctx, sx, sy, f) },
  { id: 'waterTanks', gx: 11, gy: 5,  charOffX: 0,   charOffY: 0,
    draw: (ctx, sx, sy) => drawWaterTanks(ctx, sx, sy) },
]

// ─── Task → Zone + Role mapping ─────────────────────────────────────────────

const PHASE_ZONE: Record<string, string> = {
  'Drilling':       'drill',
  'Core Logging':   'coreShed',
  'Sampling':       'samplePrep',
  'Assay QA/QC':    'samplePrep',
  'Interpretation': 'siteOffice',
  'Reporting':      'siteOffice',
}

const PHASE_ROLE: Record<string, 'geologist' | 'driller' | 'offsider' | 'coreTech' | 'fieldAssist' | 'cp' | 'cook'> = {
  'Drilling':       'driller',
  'Core Logging':   'geologist',
  'Sampling':       'coreTech',
  'Assay QA/QC':    'coreTech',
  'Interpretation': 'geologist',
  'Reporting':      'cp',
}

// ─── Ground zone colours ────────────────────────────────────────────────────

function getGroundColor(gx: number, gy: number): { base: string; stroke: string } {
  if (gx >= 9 && gy <= 4) return { base: '#3d2018', stroke: '#4a2a20' }
  if (gx >= 4 && gx <= 8 && gy >= 3 && gy <= 9) return { base: '#2e2a1a', stroke: '#3a3420' }
  if (gx <= 3 && gy >= 8) return { base: '#28281e', stroke: '#343428' }
  if (gx >= 9 && gy >= 5) return { base: '#2a2a1a', stroke: '#363620' }
  return { base: '#1e2410', stroke: '#262e16' }
}

// ─── Terrain decoration ─────────────────────────────────────────────────────

interface TerrainFeature {
  gx: number; gy: number
  type: 'rock' | 'bush' | 'spinifex'
  size?: number
}

const TERRAIN: TerrainFeature[] = [
  { gx: 12, gy: 1, type: 'rock', size: 14 },
  { gx: 13, gy: 3, type: 'rock', size: 10 },
  { gx: 11, gy: 0, type: 'rock', size: 18 },
  { gx: 0,  gy: 8, type: 'bush', size: 16 },
  { gx: 0,  gy: 12, type: 'bush', size: 12 },
  { gx: 0,  gy: 14, type: 'bush', size: 14 },
  { gx: 3,  gy: 2,  type: 'spinifex' },
  { gx: 6,  gy: 1,  type: 'spinifex' },
  { gx: 8,  gy: 0,  type: 'spinifex' },
  { gx: 12, gy: 6,  type: 'spinifex' },
  { gx: 13, gy: 9,  type: 'spinifex' },
  { gx: 1,  gy: 3,  type: 'spinifex' },
  { gx: 2,  gy: 1,  type: 'spinifex' },
  { gx: 13, gy: 12, type: 'spinifex' },
  { gx: 14, gy: 2,  type: 'bush', size: 10 },
  { gx: 14, gy: 7,  type: 'bush', size: 12 },
  { gx: 5,  gy: 0,  type: 'bush', size: 8  },
  { gx: 0,  gy: 5,  type: 'bush', size: 10 },
]

const WORK_MSG = ['ON IT!', 'LOGGING...', 'GOOD CORE!', 'INTERCEPT!', 'ASSAYING...', 'SAMPLING']
const BLOCK_MSG = ['WAITING...', 'NEED DATA', 'ON HOLD', 'LAB DELAY']

// ─── Drill Holes ────────────────────────────────────────────────────────────

type DrillHoleStatus = 'completed' | 'in_progress' | 'pending'

interface DrillHole {
  id: string
  gx: number      // iso grid position (fractional for sub-tile placement)
  gy: number
  plannedDepth: number   // metres
  actualDepth: number    // metres drilled so far
  status: DrillHoleStatus
  azimuth: number        // degrees (for display)
  dip: number            // degrees
  lithology?: string     // brief rock type
}

// 20 RC drill holes spread across the operations zone (gx 8-16, gy -2 to 6)
const DRILL_HOLES: DrillHole[] = [
  // Line 1 — Northern traverse (E-W)
  { id: 'KNRC001', gx: 8.5,  gy: -1.5, plannedDepth: 150, actualDepth: 150, status: 'completed', azimuth: 0,   dip: -60, lithology: 'Basalt → BIF' },
  { id: 'KNRC002', gx: 9.5,  gy: -1.5, plannedDepth: 120, actualDepth: 120, status: 'completed', azimuth: 0,   dip: -60, lithology: 'Dolerite → Shear' },
  { id: 'KNRC003', gx: 10.5, gy: -1.5, plannedDepth: 180, actualDepth: 180, status: 'completed', azimuth: 0,   dip: -55, lithology: 'BIF → Quartz vein' },
  { id: 'KNRC004', gx: 11.5, gy: -1.5, plannedDepth: 160, actualDepth: 142, status: 'in_progress', azimuth: 0, dip: -60, lithology: 'Basalt → BIF' },
  { id: 'KNRC005', gx: 12.5, gy: -1.5, plannedDepth: 140, actualDepth: 0,   status: 'pending',  azimuth: 0,   dip: -60 },

  // Line 2 — Second traverse
  { id: 'KNRC006', gx: 8.5,  gy: -0.2, plannedDepth: 130, actualDepth: 130, status: 'completed', azimuth: 0,   dip: -60, lithology: 'Felsic volc.' },
  { id: 'KNRC007', gx: 9.5,  gy: -0.2, plannedDepth: 150, actualDepth: 150, status: 'completed', azimuth: 0,   dip: -55, lithology: 'Shear zone Au' },
  { id: 'KNRC008', gx: 10.5, gy: -0.2, plannedDepth: 200, actualDepth: 168, status: 'in_progress', azimuth: 0, dip: -60, lithology: 'Dolerite contact' },
  { id: 'KNRC009', gx: 11.5, gy: -0.2, plannedDepth: 170, actualDepth: 0,   status: 'pending',  azimuth: 0,   dip: -60 },
  { id: 'KNRC010', gx: 12.5, gy: -0.2, plannedDepth: 150, actualDepth: 0,   status: 'pending',  azimuth: 0,   dip: -60 },

  // Line 3 — Through drill pad area
  { id: 'KNRC011', gx: 8.5,  gy: 1.2,  plannedDepth: 180, actualDepth: 180, status: 'completed', azimuth: 0,   dip: -60, lithology: 'BIF Au zone' },
  { id: 'KNRC012', gx: 9.5,  gy: 1.2,  plannedDepth: 160, actualDepth: 160, status: 'completed', azimuth: 0,   dip: -60, lithology: 'Shear + sulph' },
  { id: 'KNRC013', gx: 11.5, gy: 1.2,  plannedDepth: 200, actualDepth: 76,  status: 'in_progress', azimuth: 0, dip: -55, lithology: 'Mafic → contact' },
  { id: 'KNRC014', gx: 12.5, gy: 1.2,  plannedDepth: 180, actualDepth: 0,   status: 'pending',  azimuth: 0,   dip: -60 },
  { id: 'KNRC015', gx: 13.5, gy: 1.2,  plannedDepth: 150, actualDepth: 0,   status: 'pending',  azimuth: 0,   dip: -60 },

  // Line 4 — Southern extension
  { id: 'KNRC016', gx: 9.0,  gy: 3.0,  plannedDepth: 140, actualDepth: 140, status: 'completed', azimuth: 0,   dip: -60, lithology: 'Basalt + qtz' },
  { id: 'KNRC017', gx: 10.5, gy: 3.0,  plannedDepth: 160, actualDepth: 160, status: 'completed', azimuth: 0,   dip: -55, lithology: 'BIF → Shear' },
  { id: 'KNRC018', gx: 12.0, gy: 3.0,  plannedDepth: 180, actualDepth: 0,   status: 'pending',  azimuth: 0,   dip: -60 },
  { id: 'KNRC019', gx: 13.5, gy: 3.0,  plannedDepth: 150, actualDepth: 0,   status: 'pending',  azimuth: 0,   dip: -60 },
  { id: 'KNRC020', gx: 15.0, gy: 3.0,  plannedDepth: 200, actualDepth: 0,   status: 'pending',  azimuth: 0,   dip: -60 },
]

// ─── Drill Hole Renderer ────────────────────────────────────────────────────

function drawDrillHoleCollar(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  hole: DrillHole,
  frame: number
) {
  const statusColor = hole.status === 'completed' ? '#00e436'
    : hole.status === 'in_progress' ? '#ffec27'
    : '#5f574f'

  // Ground disturbance circle (collar pad)
  ctx.fillStyle = hole.status === 'pending' ? '#2a2218' : '#3a3020'
  ctx.beginPath()
  ctx.ellipse(sx, sy, 10, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = statusColor
  ctx.lineWidth = 1
  ctx.stroke()

  // Collar pipe (PVC casing sticking out)
  if (hole.status !== 'pending') {
    px(ctx, sx - 2, sy - 8, 4, 8, '#ddd')
    px(ctx, sx - 3, sy - 9, 6, 2, '#eee') // cap
    // Core tray / sample bucket next to completed hole
    if (hole.status === 'completed') {
      px(ctx, sx + 6, sy - 3, 8, 4, '#8b6914')
      px(ctx, sx + 7, sy - 4, 6, 1, '#a08020')
    }
  } else {
    // Pending: just a survey peg
    px(ctx, sx - 1, sy - 6, 2, 6, '#ff004d')
    px(ctx, sx - 3, sy - 8, 6, 2, '#ff004d')
  }

  // Planned vs Actual mini bar
  const barW = 24
  const barH = 3
  const barX = sx - barW / 2
  const barY = sy - 16

  // Background
  ctx.fillStyle = 'rgba(6,8,15,0.7)'
  ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2)

  // Planned (full bar outline)
  ctx.fillStyle = '#222'
  ctx.fillRect(barX, barY, barW, barH)

  // Actual fill
  const pct = hole.plannedDepth > 0 ? hole.actualDepth / hole.plannedDepth : 0
  ctx.fillStyle = statusColor
  ctx.fillRect(barX, barY, Math.floor(barW * pct), barH)

  // Border
  ctx.strokeStyle = '#444'
  ctx.lineWidth = 0.5
  ctx.strokeRect(barX, barY, barW, barH)

  // Hole ID label
  const shortId = hole.id.replace('KNRC0', '')
  monoTxt(ctx, shortId, sx - 6, sy - 20, statusColor, 7)

  // Animated drilling indicator for in-progress holes
  if (hole.status === 'in_progress') {
    const pulse = Math.sin(frame * 0.12) * 0.5 + 0.5
    ctx.fillStyle = `rgba(255,236,39,${0.15 * pulse})`
    ctx.beginPath()
    ctx.ellipse(sx, sy, 14, 7, 0, 0, Math.PI * 2)
    ctx.fill()

    // Depth readout
    const depthStr = `${hole.actualDepth}/${hole.plannedDepth}m`
    ctx.fillStyle = 'rgba(6,8,15,0.8)'
    ctx.fillRect(sx - 26, sy + 4, depthStr.length * 5 + 4, 10)
    monoTxt(ctx, depthStr, sx - 24, sy + 12, '#ffec27', 8)
  }
}

// ─── Drill Holes Summary HUD ───────────────────────────────────────────────

function drawDrillHoleHUD(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const completed = DRILL_HOLES.filter(h => h.status === 'completed').length
  const inProgress = DRILL_HOLES.filter(h => h.status === 'in_progress').length
  const pending = DRILL_HOLES.filter(h => h.status === 'pending').length
  const totalPlanned = DRILL_HOLES.reduce((s, h) => s + h.plannedDepth, 0)
  const totalActual = DRILL_HOLES.reduce((s, h) => s + h.actualDepth, 0)
  const pct = totalPlanned > 0 ? Math.round(totalActual / totalPlanned * 100) : 0

  const panelW = 170
  const panelH = 82
  const panelX = W - panelW - 10
  const panelY = H - 26 - panelH - 10

  // Background
  ctx.fillStyle = 'rgba(6,8,15,0.9)'
  ctx.fillRect(panelX, panelY, panelW, panelH)
  ctx.strokeStyle = '#1e2d3d'
  ctx.lineWidth = 1
  ctx.strokeRect(panelX, panelY, panelW, panelH)

  // Accent bar
  px(ctx, panelX, panelY, 3, panelH, '#ffa300')

  // Title
  txt(ctx, '⛏ DRILL HOLES', panelX + 8, panelY + 12, '#ffa300', 6)

  // Counts
  const cy1 = panelY + 24
  px(ctx, panelX + 8, cy1, 6, 6, '#00e436')
  monoTxt(ctx, `${completed} Done`, panelX + 18, cy1 + 6, '#aaa', 10)

  px(ctx, panelX + 70, cy1, 6, 6, '#ffec27')
  monoTxt(ctx, `${inProgress} Active`, panelX + 80, cy1 + 6, '#aaa', 10)

  px(ctx, panelX + 140, cy1, 6, 6, '#5f574f')
  monoTxt(ctx, `${pending}`, panelX + 150, cy1 + 6, '#aaa', 10)

  // Total metres progress
  const cy2 = panelY + 38
  monoTxt(ctx, 'METRES:', panelX + 8, cy2 + 8, '#5f574f', 9)
  monoTxt(ctx, `${totalActual.toLocaleString()} / ${totalPlanned.toLocaleString()}m`, panelX + 52, cy2 + 8, '#fff', 10)

  // Overall progress bar
  const barX = panelX + 8
  const barY = panelY + 52
  const barW = panelW - 16
  const barH = 8
  ctx.fillStyle = '#111'
  ctx.fillRect(barX, barY, barW, barH)
  // Planned reference line at 100%
  ctx.fillStyle = '#00e436'
  ctx.fillRect(barX, barY, Math.floor(barW * pct / 100), barH)
  ctx.strokeStyle = '#444'
  ctx.lineWidth = 1
  ctx.strokeRect(barX, barY, barW, barH)
  monoTxt(ctx, `${pct}%`, barX + barW + 4, barY + 8, pct >= 50 ? '#00e436' : '#ffec27', 10)

  // Planned vs actual label
  const cy3 = panelY + 68
  px(ctx, panelX + 8, cy3, 8, 3, '#29adff')
  monoTxt(ctx, 'Planned', panelX + 20, cy3 + 3, '#5f574f', 8)
  px(ctx, panelX + 70, cy3, 8, 3, '#00e436')
  monoTxt(ctx, 'Actual', panelX + 82, cy3 + 3, '#5f574f', 8)
}

// ─── Hit test drill holes ───────────────────────────────────────────────────

function hitTestDrillHoles(
  wx: number, wy: number,
  offX: number, offY: number
): HitInfo | null {
  for (const hole of DRILL_HOLES) {
    const { sx, sy } = isoToScreen(hole.gx, hole.gy, offX, offY)
    if (Math.abs(wx - sx) < 14 && Math.abs(wy - sy) < 10) {
      const pct = hole.plannedDepth > 0 ? Math.round(hole.actualDepth / hole.plannedDepth * 100) : 0
      return {
        type: 'building',
        x: sx, y: sy - 40,
        label: hole.id,
        details: [
          `Status: ${hole.status.toUpperCase()}`,
          `Depth: ${hole.actualDepth}m / ${hole.plannedDepth}m (${pct}%)`,
          `Dip: ${hole.dip}° | Az: ${hole.azimuth}°`,
          hole.lithology ? `Litho: ${hole.lithology}` : '',
        ].filter(Boolean),
      }
    }
  }
  return null
}

// ─── Sample flow particles ──────────────────────────────────────────────────

interface SampleDot {
  t: number       // 0-1 progress along path
  pathIdx: number // which path segment
  speed: number
  color: string
}

// Paths: drill→coreShed→samplePrep→siteOffice (sample journey)
const SAMPLE_PATHS = [
  { from: { gx: 10, gy: 2 }, to: { gx: 10, gy: 7 } },  // drill → main road
  { from: { gx: 10, gy: 7 }, to: { gx: 7, gy: 7 } },    // along road
  { from: { gx: 7, gy: 7 }, to: { gx: 7, gy: 5 } },     // up to core shed
  { from: { gx: 7, gy: 5 }, to: { gx: 5, gy: 4 } },     // core shed → sample prep
  { from: { gx: 5, gy: 4 }, to: { gx: 5, gy: 7 } },     // sample prep → road
  { from: { gx: 5, gy: 7 }, to: { gx: 4, gy: 8 } },     // road → site office
]

function createSampleDots(): SampleDot[] {
  const dots: SampleDot[] = []
  for (let i = 0; i < 8; i++) {
    dots.push({
      t: Math.random(),
      pathIdx: Math.floor(Math.random() * SAMPLE_PATHS.length),
      speed: 0.002 + Math.random() * 0.002,
      color: i < 4 ? '#ffec27' : '#29adff',
    })
  }
  return dots
}

// ─── Hit testing ────────────────────────────────────────────────────────────

interface HitInfo {
  type: 'building' | 'character'
  x: number
  y: number
  label: string
  details: string[]
}

function hitTestBuildings(
  wx: number, wy: number,
  offX: number, offY: number,
  tasks: Task[]
): HitInfo | null {
  for (const zone of SITE_ZONES) {
    const { sx, sy } = isoToScreen(zone.gx, zone.gy, offX, offY)
    // Hit box centered on building
    if (Math.abs(wx - sx) < 40 && wy > sy - 80 && wy < sy + 10) {
      const relatedTasks = tasks.filter(t => PHASE_ZONE[t.phase] === zone.id)
      const details = relatedTasks.length > 0
        ? relatedTasks.map(t => `${t.title}: ${t.progress}% [${t.status}]`)
        : ['No active tasks']
      return {
        type: 'building',
        x: sx, y: sy - 90,
        label: zone.id.toUpperCase(),
        details,
      }
    }
  }
  return null
}

function hitTestCharacters(
  wx: number, wy: number,
  chars: Character[]
): HitInfo | null {
  for (const char of chars) {
    if (Math.abs(wx - char.x) < 16 && Math.abs(wy - char.y) < 30) {
      return {
        type: 'character',
        x: char.x, y: char.y - 60,
        label: char.name,
        details: [
          `Role: ${char.role}`,
          `Activity: ${char.activity}`,
          char.taskLabel ? `Task: ${char.taskLabel}` : '',
        ].filter(Boolean),
      }
    }
  }
  return null
}

// ─── Ground ─────────────────────────────────────────────────────────────────

function drawGround(
  ctx: CanvasRenderingContext2D,
  W: number, H: number,
  offX: number, offY: number,
  cam?: { x: number; y: number; zoom: number },
  useRealTerrain?: boolean
) {
  // Fill entire visible area with base ground color so no black void shows
  const z = cam?.zoom ?? 1
  const viewW = W / z + 200
  const viewH = H / z + 200
  const cx = cam ? -cam.x / z : 0
  const cy = cam ? -cam.y / z : 0
  ctx.fillStyle = '#1a2010' // base bush/outback color
  ctx.fillRect(cx - 100, cy - 100, viewW, viewH)

  const elevGrid = getElevationGrid()
  const hasElev = useRealTerrain && elevGrid.loaded

  // Draw iso tiles over a wider range (-5 to 20) for full coverage when panned
  for (let gx = -5; gx < 21; gx++) {
    for (let gy = -5; gy < 21; gy++) {
      // Get elevation-based height offset
      const heightNorm = hasElev ? getNormalizedHeight(gx, gy) : 0
      const heightPx = Math.round(heightNorm * 20)  // max 20px vertical offset

      const { sx, sy: baseSy } = isoToScreen(gx, gy, offX, offY)
      const sy = baseSy - heightPx  // lift tile by elevation

      // Wider culling bounds to account for camera
      if (sx < cx - TILE_W * 3 || sx > cx + viewW + TILE_W * 3 ||
          sy < cy - TILE_H * 3 || sy > cy + viewH + TILE_H * 3) continue

      // Use terrain-aware ground color or zone-based fallback
      let base: string, stroke: string
      if (hasElev) {
        // Zone-specific areas still override (drill pad, camp, etc)
        if (gx >= 9 && gy <= 4) {
          // Drill pad area — compacted earth, but elevated
          base = '#3d2018'; stroke = '#4a2a20'
        } else if (gx >= 4 && gx <= 8 && gy >= 3 && gy <= 9) {
          // Technical zone
          base = '#2e2a1a'; stroke = '#3a3420'
        } else if (gx <= 3 && gy >= 8) {
          // Camp zone
          base = '#28281e'; stroke = '#343428'
        } else if (gx >= 9 && gy >= 5) {
          // Support zone
          base = '#2a2a1a'; stroke = '#363620'
        } else {
          // Natural terrain colored by real elevation
          const tc = getTerrainGroundColor(gx, gy)
          base = tc.base; stroke = tc.stroke
        }
      } else {
        const c = getGroundColor(gx, gy)
        base = c.base; stroke = c.stroke
      }

      drawIsoTile(ctx, sx, sy, base, stroke)

      // Draw vertical "cliff face" if there's a height difference with neighbor
      if (hasElev && heightPx > 2) {
        const neighborH = Math.round(getNormalizedHeight(gx + 1, gy) * 20)
        const neighborH2 = Math.round(getNormalizedHeight(gx, gy + 1) * 20)
        const diff1 = heightPx - neighborH
        const diff2 = heightPx - neighborH2

        // Right face shadow (shows elevation change)
        if (diff1 > 2) {
          ctx.fillStyle = `rgba(30,20,10,${Math.min(diff1 * 0.08, 0.4)})`
          ctx.beginPath()
          ctx.moveTo(sx, sy + TILE_H / 2)
          ctx.lineTo(sx + TILE_W / 2, sy)
          ctx.lineTo(sx + TILE_W / 2, sy + diff1)
          ctx.lineTo(sx, sy + TILE_H / 2 + diff1)
          ctx.closePath()
          ctx.fill()
        }

        // Left face shadow
        if (diff2 > 2) {
          ctx.fillStyle = `rgba(20,15,8,${Math.min(diff2 * 0.06, 0.3)})`
          ctx.beginPath()
          ctx.moveTo(sx, sy + TILE_H / 2)
          ctx.lineTo(sx - TILE_W / 2, sy)
          ctx.lineTo(sx - TILE_W / 2, sy + diff2)
          ctx.lineTo(sx, sy + TILE_H / 2 + diff2)
          ctx.closePath()
          ctx.fill()
        }
      }

      // Contour hints
      if (hasElev) {
        const elev = getElevationAt(gx, gy)
        drawContourHint(ctx, sx, sy, elev, elevGrid.minElev, 5)
      }
    }
  }
}

// ─── HUD ────────────────────────────────────────────────────────────────────

function drawHUD(ctx: CanvasRenderingContext2D, W: number, tasks: Task[], frame: number) {
  const h = 54
  ctx.fillStyle = 'rgba(6,8,15,0.92)'
  ctx.fillRect(0, 0, W, h)
  ctx.strokeStyle = '#1e2d3d'
  ctx.lineWidth = 2
  ctx.strokeRect(0, 0, W, h)

  txt(ctx, '⛏  KALGOORLIE NORTH  —  FIELD SITE', 12, 14, '#ffa300', 7)

  const tw = Math.min((W - 20) / tasks.length, 140)
  tasks.forEach((task, i) => {
    const tx = 10 + i * tw
    const ty = 22
    const sc = task.status === 'complete' ? '#00e436'
      : task.status === 'in_progress' ? '#ffec27'
      : task.status === 'blocked' ? '#ff004d' : '#29adff'
    if (task.status !== 'in_progress' || frame % 30 < 20) px(ctx, tx, ty, 6, 6, sc)
    const label = task.title.length > 13 ? task.title.slice(0, 12) + '…' : task.title
    monoTxt(ctx, label, tx + 10, ty + 8, '#bbb', 11)
    const bw = Math.max(tw - 14, 30)
    px(ctx, tx + 10, ty + 12, bw, 4, '#111')
    if (task.progress > 0) px(ctx, tx + 10, ty + 12, Math.floor(bw * task.progress / 100), 4, sc)
    ctx.strokeStyle = '#222'
    ctx.lineWidth = 1
    ctx.strokeRect(tx + 10, ty + 12, bw, 4)
    monoTxt(ctx, `${task.progress}%`, tx + 12 + bw, ty + 16, '#5f574f', 10)
  })
}

// ─── Legend ──────────────────────────────────────────────────────────────────

function drawLegend(ctx: CanvasRenderingContext2D, W: number, H: number, frame: number) {
  ctx.fillStyle = 'rgba(6,8,15,0.88)'
  ctx.fillRect(0, H - 26, W, 26)
  const items = [
    { c: '#00e436', l: 'Complete' },
    { c: '#ffec27', l: 'In Progress' },
    { c: '#ff004d', l: 'Blocked' },
    { c: '#29adff', l: 'Planned' },
  ]
  items.forEach((it, i) => {
    px(ctx, 14 + i * 130, H - 18, 10, 10, it.c)
    monoTxt(ctx, it.l, 28 + i * 130, H - 9, '#5f574f', 13)
  })
  if (frame % 60 < 40) txt(ctx, '▮ LIVE', W - 70, H - 10, '#ff004d', 7)
  const now = new Date().toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' })
  monoTxt(ctx, now, W - 180, H - 10, '#3a3a4a', 12)
}

// ─── Ute ────────────────────────────────────────────────────────────────────

function drawUte(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number, dir: number) {
  const bounce = Math.round(Math.sin(frame * 0.15) * 1)
  ctx.save()
  ctx.translate(x, y)
  if (dir < 0) ctx.scale(-1, 1)
  ctx.fillStyle = 'rgba(0,0,0,0.25)'
  ctx.beginPath()
  ctx.ellipse(0, 6, 18, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  px(ctx, -16, -12 + bounce, 32, 10, '#e8e0d0')
  px(ctx, -16, -18 + bounce, 16, 8, '#e8e0d0')
  px(ctx, -14, -16 + bounce, 12, 5, '#1a3a5a')
  px(ctx, 0, -16 + bounce, 2, 5, '#1a3a5a')
  px(ctx, -18, -12 + bounce, 2, 6, '#888')
  px(ctx, -12, -3, 6, 6, '#1a1a1a')
  px(ctx, 8, -3, 6, 6, '#1a1a1a')
  px(ctx, -14, -20 + bounce, 14, 2, '#888')
  const lightOn = frame % 50 < 25
  px(ctx, -12, -22 + bounce, 4, 3, lightOn ? '#ffa300' : '#555')
  if (frame % 8 < 5) {
    ctx.fillStyle = 'rgba(80,70,50,0.15)'
    ctx.fillRect(14, -4, 12, 8)
    ctx.fillStyle = 'rgba(80,70,50,0.08)'
    ctx.fillRect(24, -6, 16, 12)
  }
  ctx.restore()
}

// ─── Zone glow ──────────────────────────────────────────────────────────────

function drawZoneGlow(
  ctx: CanvasRenderingContext2D,
  sx: number, sy: number,
  color: string,
  radius: number
) {
  const gradient = ctx.createRadialGradient(sx, sy - 20, 0, sx, sy - 20, radius)
  gradient.addColorStop(0, color)
  gradient.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(sx - radius, sy - 20 - radius, radius * 2, radius * 2)
}

// ─── Info popup ─────────────────────────────────────────────────────────────

function drawInfoPopup(ctx: CanvasRenderingContext2D, hit: HitInfo) {
  const lineH = 14
  const padX = 10
  const padY = 8
  const w = 200
  const h = padY * 2 + lineH + hit.details.length * lineH
  const x = hit.x - w / 2
  const y = hit.y - h

  // Background
  ctx.fillStyle = 'rgba(6,8,15,0.95)'
  ctx.fillRect(x, y, w, h)
  // Border
  ctx.strokeStyle = hit.type === 'building' ? '#ffa300' : '#29adff'
  ctx.lineWidth = 2
  ctx.strokeRect(x, y, w, h)
  // Accent bar
  px(ctx, x, y, 4, h, hit.type === 'building' ? '#ffa300' : '#29adff')
  // Arrow
  ctx.fillStyle = 'rgba(6,8,15,0.95)'
  ctx.beginPath()
  ctx.moveTo(hit.x - 6, y + h)
  ctx.lineTo(hit.x + 6, y + h)
  ctx.lineTo(hit.x, y + h + 8)
  ctx.fill()

  // Title
  txt(ctx, hit.label, x + padX + 4, y + padY + 8, '#fff', 7)
  // Details
  hit.details.forEach((line, i) => {
    monoTxt(ctx, line, x + padX + 4, y + padY + 8 + lineH + i * lineH, '#83769c', 11)
  })
}

// ─── Minimap ────────────────────────────────────────────────────────────────

function drawMinimap(
  ctx: CanvasRenderingContext2D,
  W: number, H: number,
  cam: Camera,
  tasks: Task[],
  offX: number, offY: number
) {
  const mmW = 160
  const mmH = 100
  const mmX = 10
  const mmY = H - 26 - mmH - 10

  // Background
  ctx.fillStyle = 'rgba(6,8,15,0.85)'
  ctx.fillRect(mmX, mmY, mmW, mmH)
  ctx.strokeStyle = '#1e2d3d'
  ctx.lineWidth = 1
  ctx.strokeRect(mmX, mmY, mmW, mmH)

  // Label
  txt(ctx, 'MAP', mmX + 4, mmY + 10, '#5f574f', 6)

  // Scale from world to minimap
  const worldW = 16 * TILE_W
  const worldH = 16 * TILE_H
  const scaleX = (mmW - 10) / worldW
  const scaleY = (mmH - 16) / worldH

  // Draw zones as colored dots
  SITE_ZONES.forEach(zone => {
    const { sx, sy } = isoToScreen(zone.gx, zone.gy, offX, offY)
    const mx = mmX + 5 + (sx) * scaleX
    const my = mmY + 14 + (sy) * scaleY

    // Color by activity
    const hasActive = tasks.some(t => {
      const zId = PHASE_ZONE[t.phase]
      return zId === zone.id && t.status === 'in_progress'
    })
    const hasBlocked = tasks.some(t => {
      const zId = PHASE_ZONE[t.phase]
      return zId === zone.id && t.status === 'blocked'
    })
    const color = hasBlocked ? '#ff004d' : hasActive ? '#ffec27' : '#29adff'

    ctx.fillStyle = color
    ctx.fillRect(Math.round(mx) - 2, Math.round(my) - 2, 4, 4)
  })

  // Draw drill holes on minimap
  DRILL_HOLES.forEach(hole => {
    const { sx, sy } = isoToScreen(hole.gx, hole.gy, offX, offY)
    const mx = mmX + 5 + (sx) * scaleX
    const my = mmY + 14 + (sy) * scaleY
    const color = hole.status === 'completed' ? '#00e436'
      : hole.status === 'in_progress' ? '#ffec27' : '#5f574f'
    ctx.fillStyle = color
    ctx.fillRect(Math.round(mx), Math.round(my), 2, 2)
  })

  // Draw viewport rectangle
  const vpX = mmX + 5 + (-cam.x / cam.zoom) * scaleX
  const vpY = mmY + 14 + (-cam.y / cam.zoom) * scaleY
  const vpW = (W / cam.zoom) * scaleX
  const vpH = (H / cam.zoom) * scaleY

  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 1
  ctx.globalAlpha = 0.6
  ctx.strokeRect(vpX, vpY, vpW, vpH)
  ctx.globalAlpha = 1
}

// ─── Overlay rendering ──────────────────────────────────────────────────────

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  mode: OverlayMode,
  offX: number, offY: number,
  tasks: Task[]
) {
  if (mode === 'normal') return

  SITE_ZONES.forEach(zone => {
    const relatedTasks = tasks.filter(t => PHASE_ZONE[t.phase] === zone.id)
    if (relatedTasks.length === 0) return

    const { sx, sy } = isoToScreen(zone.gx, zone.gy, offX, offY)

    if (mode === 'progress') {
      // Progress bars above buildings
      const avgProgress = relatedTasks.reduce((s, t) => s + t.progress, 0) / relatedTasks.length
      const bw = 50
      const bx = sx - bw / 2
      const by = sy - 100
      ctx.fillStyle = 'rgba(6,8,15,0.8)'
      ctx.fillRect(bx - 2, by - 2, bw + 4, 12)
      ctx.fillStyle = '#111'
      ctx.fillRect(bx, by, bw, 8)
      const fill = avgProgress > 0 ? '#00e436' : '#333'
      ctx.fillStyle = fill
      ctx.fillRect(bx, by, Math.floor(bw * avgProgress / 100), 8)
      ctx.strokeStyle = '#444'
      ctx.lineWidth = 1
      ctx.strokeRect(bx, by, bw, 8)
      monoTxt(ctx, `${Math.round(avgProgress)}%`, bx + bw + 4, by + 8, '#fff', 10)
    }

    if (mode === 'budget') {
      // Budget indicators
      const totalBudget = relatedTasks.reduce((s, t) => s + (t.budget ?? 0), 0)
      if (totalBudget > 0) {
        const label = `$${(totalBudget / 1000).toFixed(0)}k`
        const bx = sx - 20
        const by = sy - 100
        ctx.fillStyle = 'rgba(6,8,15,0.8)'
        ctx.fillRect(bx - 2, by - 2, label.length * 8 + 8, 16)
        monoTxt(ctx, label, bx + 2, by + 10, '#00e436', 12)
      }
    }

    if (mode === 'risk') {
      // Risk heat: blocked = red glow, in_progress = yellow, else green
      const hasBlocked = relatedTasks.some(t => t.status === 'blocked')
      const hasInProgress = relatedTasks.some(t => t.status === 'in_progress')
      const color = hasBlocked ? 'rgba(255,0,77,0.15)'
        : hasInProgress ? 'rgba(255,236,39,0.08)'
        : 'rgba(0,228,54,0.06)'
      const gradient = ctx.createRadialGradient(sx, sy - 20, 0, sx, sy - 20, 80)
      gradient.addColorStop(0, color)
      gradient.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = gradient
      ctx.fillRect(sx - 80, sy - 100, 160, 160)

      // Risk label
      const riskLabel = hasBlocked ? 'HIGH' : hasInProgress ? 'MED' : 'LOW'
      const riskColor = hasBlocked ? '#ff004d' : hasInProgress ? '#ffec27' : '#00e436'
      ctx.fillStyle = 'rgba(6,8,15,0.7)'
      ctx.fillRect(sx - 16, sy - 98, 32, 12)
      monoTxt(ctx, riskLabel, sx - 12, sy - 88, riskColor, 10)
    }
  })
}

// ─── Overlay mode buttons ───────────────────────────────────────────────────

function drawOverlayButtons(
  ctx: CanvasRenderingContext2D,
  W: number,
  current: OverlayMode
) {
  const modes: { mode: OverlayMode; label: string; icon: string }[] = [
    { mode: 'normal',   label: 'NRM', icon: '◈' },
    { mode: 'budget',   label: 'BDG', icon: '$' },
    { mode: 'progress', label: 'PRG', icon: '▰' },
    { mode: 'risk',     label: 'RSK', icon: '⚠' },
    { mode: 'workflow', label: 'WRK', icon: '⛓' },
  ]

  const btnW = 44
  const btnH = 20
  const gap = 4
  const startX = W - (modes.length * (btnW + gap)) - 10
  const startY = 90

  modes.forEach((m, i) => {
    const x = startX + i * (btnW + gap)
    const active = current === m.mode
    ctx.fillStyle = active ? 'rgba(255,163,0,0.9)' : 'rgba(6,8,15,0.8)'
    ctx.fillRect(x, startY, btnW, btnH)
    ctx.strokeStyle = active ? '#ffa300' : '#1e2d3d'
    ctx.lineWidth = 1
    ctx.strokeRect(x, startY, btnW, btnH)
    const textColor = active ? '#06080f' : '#5f574f'
    txt(ctx, m.icon, x + 4, startY + 13, textColor, 6)
    monoTxt(ctx, m.label, x + 16, startY + 14, textColor, 10)
  })
}

// Returns which overlay button was clicked, or null
function hitTestOverlayButtons(
  mx: number, _my: number,
  W: number
): OverlayMode | null {
  const modes: OverlayMode[] = ['normal', 'budget', 'progress', 'risk', 'workflow']
  const btnW = 44
  const gap = 4
  const startX = W - (modes.length * (btnW + gap)) - 10
  const startY = 90
  const btnH = 20

  for (let i = 0; i < modes.length; i++) {
    const x = startX + i * (btnW + gap)
    if (mx >= x && mx <= x + btnW && _my >= startY && _my <= startY + btnH) {
      return modes[i]!
    }
  }
  return null
}

// ─── Sample flow animation ──────────────────────────────────────────────────

function drawSampleFlow(
  ctx: CanvasRenderingContext2D,
  dots: SampleDot[],
  offX: number, offY: number,
  frame: number
) {
  dots.forEach(dot => {
    const path = SAMPLE_PATHS[dot.pathIdx]!
    const fromS = isoToScreen(path.from.gx, path.from.gy, offX, offY)
    const toS = isoToScreen(path.to.gx, path.to.gy, offX, offY)

    const x = fromS.sx + (toS.sx - fromS.sx) * dot.t
    const y = fromS.sy + (toS.sy - fromS.sy) * dot.t

    // Pulsing glow
    const pulse = 0.6 + 0.4 * Math.sin(frame * 0.1 + dot.pathIdx)
    ctx.globalAlpha = pulse
    ctx.fillStyle = dot.color
    ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4)
    // Glow
    ctx.globalAlpha = pulse * 0.3
    ctx.fillRect(Math.round(x) - 4, Math.round(y) - 4, 8, 8)
    ctx.globalAlpha = 1

    // Advance
    dot.t += dot.speed
    if (dot.t >= 1) {
      dot.t = 0
      dot.pathIdx = (dot.pathIdx + 1) % SAMPLE_PATHS.length
    }
  })
}

// ─── Component ──────────────────────────────────────────────────────────────

export function PixelView({ tasks }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frameRef = useRef(0)
  const rafRef = useRef<number | null>(null)
  const charsRef = useRef<Character[]>([])
  const initRef = useRef(false)
  const camRef = useRef<Camera>(createCamera())
  const sampleDotsRef = useRef<SampleDot[]>(createSampleDots())
  const hitRef = useRef<HitInfo | null>(null)
  const demoRef = useRef(false)
  const builderRef = useRef<BuilderState>(createBuilderState())

  const [overlay, setOverlay] = useState<OverlayMode>('normal')
  const overlayRef = useRef<OverlayMode>('normal')
  overlayRef.current = overlay

  // Workflow state
  const workflowGapsRef = useRef<WorkflowGap[]>([])
  const scenariosRef = useRef<ResourceScenario[]>([])
  const gapScrollRef = useRef(0)

  const initChars = useCallback((W: number, H: number) => {
    const offX = W * 0.48
    const offY = H * 0.16
    const shift = getShiftState()
    const activeCrew = getActiveCrew(shift.currentShift)

    const chars: Character[] = []
    const zoneOccupancy: Record<string, number> = {}

    // Place task-based characters using active shift crew names
    tasks.forEach((task) => {
      const zoneId = PHASE_ZONE[task.phase] ?? 'siteOffice'
      const zone = SITE_ZONES.find(z => z.id === zoneId) ?? SITE_ZONES[0]!
      const role = PHASE_ROLE[task.phase] ?? 'geologist'
      const hOff = Math.round(getNormalizedHeight(zone.gx, zone.gy) * 20)
      const { sx, sy: baseSy } = isoToScreen(zone.gx, zone.gy, offX, offY)
      const sy = baseSy - hOff
      const count = zoneOccupancy[zoneId] ?? 0
      zoneOccupancy[zoneId] = count + 1
      const spreadX = zone.charOffX + count * 22
      const spreadY = zone.charOffY + count * 6

      // Try to assign a real crew member name
      const crewMatch = activeCrew.find(c => c.role === role && !chars.some(ch => ch.name === c.name))
      const name = crewMatch?.name ?? task.assignee ?? task.phase.slice(0, 8)

      const char = createCharacter(
        task.id, role, name,
        sx + spreadX,
        sy + spreadY - 10
      )
      char.activity = task.status === 'blocked' ? 'blocked'
        : task.status === 'in_progress' ? 'working'
        : 'idle'
      char.taskLabel = task.title
      chars.push(char)
    })

    // Ambient: cook at mess hall
    const mess = SITE_ZONES.find(z => z.id === 'messHall')!
    const messH = Math.round(getNormalizedHeight(mess.gx, mess.gy) * 20)
    const { sx: msx, sy: msy } = isoToScreen(mess.gx, mess.gy, offX, offY)
    const cookCrew = activeCrew.find(c => c.role === 'cook')
    const cook = createCharacter('cook-01', 'cook', cookCrew?.name ?? 'Cookie', msx + mess.charOffX, msy - messH - 10)
    cook.activity = 'working'
    chars.push(cook)

    // Ambient: field assistant patrol
    const sp = SITE_ZONES.find(z => z.id === 'samplePrep')!
    const spH = Math.round(getNormalizedHeight(sp.gx, sp.gy) * 20)
    const { sx: spx, sy: spy } = isoToScreen(sp.gx, sp.gy, offX, offY)
    const faCrew = activeCrew.find(c => c.role === 'fieldAssist')
    const fa = createCharacter('fa-01', 'fieldAssist', faCrew?.name ?? 'Field Asst', spx + 40, spy - spH)
    fa.activity = 'walking'
    chars.push(fa)

    // Ambient: offsider at drill
    const drill = SITE_ZONES.find(z => z.id === 'drill')!
    const drillH = Math.round(getNormalizedHeight(drill.gx, drill.gy) * 20)
    const { sx: dsx, sy: dsy } = isoToScreen(drill.gx, drill.gy, offX, offY)
    const offCrew = activeCrew.find(c => c.role === 'offsider')
    const off = createCharacter('off-01', 'offsider', offCrew?.name ?? 'Offsider', dsx + 30, dsy - drillH - 6)
    off.activity = 'working'
    chars.push(off)

    // Night shift: add supervisor doing site walk
    if (shift.currentShift === 'night') {
      const supCrew = activeCrew.find(c => c.role === 'supervisor')
      if (supCrew) {
        const office = SITE_ZONES.find(z => z.id === 'siteOffice')!
        const offH = Math.round(getNormalizedHeight(office.gx, office.gy) * 20)
        const { sx: osx, sy: osy } = isoToScreen(office.gx, office.gy, offX, offY)
        const sup = createCharacter('sup-01', 'geologist', supCrew.name, osx + 50, osy - offH - 10)
        sup.activity = 'walking'
        chars.push(sup)
      }
    }

    charsRef.current = chars
    initRef.current = true
  }, [tasks])

  // ─── Mouse event handlers ─────────────────────

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const cam = camRef.current

    let uiHandled = false

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      zoomCamera(cam, e.deltaY, e.offsetX, e.offsetY)
    }

    const onMouseDown = (e: MouseEvent) => {
      uiHandled = false
      if (e.button === 0) {
        const W = canvas.width
        const H = canvas.height
        const builder = builderRef.current

        // Check sidebar first (screen space)
        const sidebarHit = hitTestSidebar(e.offsetX, e.offsetY, W, H, builder)
        if (sidebarHit.type !== 'none') {
          uiHandled = true
          if (sidebarHit.type === 'toggle') {
            builder.sidebarOpen = !builder.sidebarOpen
            builder.placementMode = false
            builder.deleteMode = false
            builder.selectedItem = null
          } else if (sidebarHit.type === 'close') {
            builder.sidebarOpen = false
            builder.placementMode = false
            builder.deleteMode = false
            builder.selectedItem = null
          } else if (sidebarHit.type === 'category') {
            builder.activeCategory = sidebarHit.value as ItemCategory
            builder.selectedItem = null
            builder.placementMode = false
          } else if (sidebarHit.type === 'item') {
            if (builder.selectedItem === sidebarHit.value) {
              // Deselect
              builder.selectedItem = null
              builder.placementMode = false
            } else {
              builder.selectedItem = sidebarHit.value!
              builder.placementMode = true
              builder.deleteMode = false
            }
          } else if (sidebarHit.type === 'move_toggle') {
            builder.moveMode = !builder.moveMode
            builder.movingItem = null
            builder.deleteMode = false
            builder.placementMode = false
            builder.selectedItem = null
          } else if (sidebarHit.type === 'rotate') {
            // Rotate: if moving an item, rotate it. If last placed, rotate last placed.
            if (builder.movingItem) {
              builder.movingItem.rotation = ((builder.movingItem.rotation || 0) + 90) % 360
            } else if (builder.placedItems.length > 0) {
              const last = builder.placedItems[builder.placedItems.length - 1]!
              last.rotation = ((last.rotation || 0) + 90) % 360
            }
          } else if (sidebarHit.type === 'delete_toggle') {
            builder.deleteMode = !builder.deleteMode
            builder.moveMode = false
            builder.movingItem = null
            builder.placementMode = false
            builder.selectedItem = null
          }
          return
        }

        // Check overlay buttons
        const overlayHit = hitTestOverlayButtons(e.offsetX, e.offsetY, W)
        if (overlayHit) {
          setOverlay(overlayHit)
          uiHandled = true
          return
        }
        startDrag(cam, e.offsetX, e.offsetY)
      }
    }

    const onMouseMove = (e: MouseEvent) => {
      moveDrag(cam, e.offsetX, e.offsetY)

      // Update hovered grid position for placement ghost
      const builder = builderRef.current
      if (builder.placementMode || builder.deleteMode) {
        const W = canvas.width
        const offX = W * 0.48
        const offY = canvas.height * 0.16
        const { wx, wy } = screenToWorld(cam, e.offsetX, e.offsetY)
        const grid = screenToGrid(wx, wy, offX, offY)
        builder.hoveredGrid = grid
      }
    }

    const onMouseUp = (e: MouseEvent) => {
      const wasDragging = cam.dragging
      const dx = Math.abs(e.offsetX - cam.dragStartX)
      const dy = Math.abs(e.offsetY - cam.dragStartY)
      endDrag(cam)

      // Skip if UI was handled in mousedown
      if (uiHandled) { uiHandled = false; return }

      // If it was a click (not drag), do hit testing
      if (!wasDragging || (dx < 5 && dy < 5)) {
        const W = canvas.width
        const H = canvas.height
        const offX = W * 0.48
        const offY = H * 0.16
        const { wx, wy } = screenToWorld(cam, e.offsetX, e.offsetY)
        const builder = builderRef.current

        // Check sidebar area — don't process map clicks there
        const sidebarHit = hitTestSidebar(e.offsetX, e.offsetY, W, H, builder)
        if (sidebarHit.type !== 'none') return

        // Move mode — pick up or drop items
        if (builder.moveMode) {
          if (builder.movingItem) {
            // Second click — drop item at new location
            if (builder.hoveredGrid) {
              const { gx, gy } = builder.hoveredGrid
              if (gx >= -3 && gx <= 18 && gy >= -3 && gy <= 18) {
                const idx = builder.placedItems.findIndex(p => p.uid === builder.movingItem!.uid)
                if (idx >= 0) {
                  builder.placedItems[idx]!.gx = gx
                  builder.placedItems[idx]!.gy = gy
                  builder.placedItems[idx]!.rotation = builder.movingItem.rotation
                }
              }
              builder.movingItem = null
            }
          } else {
            // First click — pick up item
            const placedHit = hitTestPlacedItems(wx, wy, offX, offY, builder.placedItems)
            if (placedHit) {
              builder.movingItem = { ...placedHit }
            }
          }
          return
        }

        // Placement mode — place item on map
        if (builder.placementMode && builder.selectedItem && builder.hoveredGrid) {
          const { gx, gy } = builder.hoveredGrid
          // Check valid range
          if (gx >= -3 && gx <= 18 && gy >= -3 && gy <= 18) {
            builder.placedItems.push({
              uid: `placed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              defId: builder.selectedItem,
              gx,
              gy,
              rotation: 0,
              placedAt: Date.now(),
            })
          }
          return
        }

        // Delete mode — remove placed item
        if (builder.deleteMode) {
          const placedHit = hitTestPlacedItems(wx, wy, offX, offY, builder.placedItems)
          if (placedHit) {
            builder.placedItems = builder.placedItems.filter(p => p.uid !== placedHit.uid)
          }
          return
        }

        // Normal hit testing: drill holes → placed items → buildings → characters
        const drillHit = hitTestDrillHoles(wx, wy, offX, offY)
        if (drillHit) {
          hitRef.current = drillHit
          return
        }

        // Hit test placed items for info
        const placedHit = hitTestPlacedItems(wx, wy, offX, offY, builder.placedItems)
        if (placedHit) {
          const def = ITEM_CATALOG.find(d => d.id === placedHit.defId)
          if (def) {
            hitRef.current = {
              type: 'building',
              x: wx, y: wy - 40,
              label: def.name,
              details: [def.description, `Cost: $${def.cost}/day`],
            }
          }
          return
        }

        const buildingHit = hitTestBuildings(wx, wy, offX, offY, tasks)
        if (buildingHit) {
          hitRef.current = buildingHit
          return
        }
        const charHit = hitTestCharacters(wx, wy, charsRef.current)
        if (charHit) {
          hitRef.current = charHit
          return
        }
        // Click on empty = dismiss popup
        hitRef.current = null
      }
    }

    // Keyboard handler for rotate (R) and cancel (Escape)
    const onKeyDown = (e: KeyboardEvent) => {
      const builder = builderRef.current
      if (e.key === 'r' || e.key === 'R') {
        // Rotate: moving item, or last placed item
        if (builder.movingItem) {
          builder.movingItem.rotation = ((builder.movingItem.rotation || 0) + 90) % 360
        } else if (builder.placedItems.length > 0) {
          const last = builder.placedItems[builder.placedItems.length - 1]!
          last.rotation = ((last.rotation || 0) + 90) % 360
        }
      } else if (e.key === 'Escape') {
        // Cancel current mode
        if (builder.movingItem) {
          builder.movingItem = null  // drop without moving
        } else if (builder.moveMode) {
          builder.moveMode = false
        } else if (builder.placementMode) {
          builder.placementMode = false
          builder.selectedItem = null
        } else if (builder.deleteMode) {
          builder.deleteMode = false
        }
      }
    }

    // Right-click to rotate during placement/move
    const onContextMenu = (e: MouseEvent) => {
      const builder = builderRef.current
      if (builder.placementMode || builder.movingItem) {
        e.preventDefault()
        if (builder.movingItem) {
          builder.movingItem.rotation = ((builder.movingItem.rotation || 0) + 90) % 360
        } else if (builder.placedItems.length > 0) {
          const last = builder.placedItems[builder.placedItems.length - 1]!
          last.rotation = ((last.rotation || 0) + 90) % 360
        }
      }
    }

    canvas.addEventListener('wheel', onWheel, { passive: false })
    canvas.addEventListener('mousedown', onMouseDown)
    canvas.addEventListener('mousemove', onMouseMove)
    canvas.addEventListener('mouseup', onMouseUp)
    canvas.addEventListener('contextmenu', onContextMenu)
    window.addEventListener('keydown', onKeyDown)

    return () => {
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('mousedown', onMouseDown)
      canvas.removeEventListener('mousemove', onMouseMove)
      canvas.removeEventListener('mouseup', onMouseUp)
      canvas.removeEventListener('contextmenu', onContextMenu)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [tasks])

  // ─── Render ─────────────────────────────────

  const render = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false

    const W = canvas.width
    const H = canvas.height
    const frame = frameRef.current
    const cam = camRef.current

    if (!initRef.current) initChars(W, H)

    // Fetch elevation data once
    if (!demoRef.current) {
      fetchElevation()
    }

    // Spawn demo notifications once
    if (!demoRef.current) {
      demoRef.current = true
      spawnDemoNotifications(tasks)
    }
    checkTaskNotifications(tasks)

    // Update camera smoothly
    updateCamera(cam)

    const offX = W * 0.48
    const offY = H * 0.16

    // ── Time state + sky (screen space, before camera) ──
    const time = getTimeState()
    const shift = getShiftState()
    px(ctx, 0, 0, W, H, time.skyColors[0] ?? '#06080f')
    drawDayNightSky(ctx, W, H, time, frame)

    // ── Apply camera transform ──────────────────
    ctx.save()
    ctx.translate(cam.x, cam.y)
    ctx.scale(cam.zoom, cam.zoom)

    // ── Ground tiles ──────────────────────────────
    drawGround(ctx, W, H, offX, offY, cam, true)

    // ── Access tracks (following terrain elevation) ─
    const trackPt = (gx: number, gy: number) => {
      const p = isoToScreen(gx, gy, offX, offY)
      const h = Math.round(getNormalizedHeight(gx, gy) * 20)
      return { sx: p.sx, sy: p.sy - h }
    }
    for (let gx = 1; gx < 11; gx++) {
      const p1 = trackPt(gx, 7)
      const p2 = trackPt(gx + 1, 7)
      drawTrackSegment(ctx, p1.sx, p1.sy, p2.sx, p2.sy)
    }
    for (let gy = 2; gy < 7; gy++) {
      const p1 = trackPt(10, gy)
      const p2 = trackPt(10, gy + 1)
      drawTrackSegment(ctx, p1.sx, p1.sy, p2.sx, p2.sy)
    }
    for (let gx = 5; gx < 7; gx++) {
      const p1 = trackPt(gx, 5)
      const p2 = trackPt(gx + 1, 5)
      drawTrackSegment(ctx, p1.sx, p1.sy, p2.sx, p2.sy)
    }
    for (let gx = 1; gx < 4; gx++) {
      const p1 = trackPt(gx, 10)
      const p2 = trackPt(gx + 1, 10)
      drawTrackSegment(ctx, p1.sx, p1.sy, p2.sx, p2.sy)
    }

    // ── Sample flow animation ─────────────────────
    drawSampleFlow(ctx, sampleDotsRef.current, offX, offY, frame)

    // ── Depth-sorted rendering ────────────────────
    interface Drawable { depth: number; draw: () => void }
    const drawables: Drawable[] = []

    // Static terrain decorations
    TERRAIN.forEach(t => {
      const { sx, sy: baseSy } = isoToScreen(t.gx, t.gy, offX, offY)
      const hOff = Math.round(getNormalizedHeight(t.gx, t.gy) * 20)
      const sy = baseSy - hOff
      drawables.push({
        depth: t.gx + t.gy - 0.5,
        draw: () => {
          if (t.type === 'rock') drawRockOutcrop(ctx, sx, sy, t.size ?? 12)
          else if (t.type === 'bush') drawBush(ctx, sx, sy, t.size ?? 10)
          else drawSpinifex(ctx, sx, sy)
        },
      })
    })

    // Elevation-based terrain features (outcrops, ridges, hills, valleys)
    const elevGrid = getElevationGrid()
    if (elevGrid.loaded) {
      for (let gx = -2; gx < 18; gx += 2) {
        for (let gy = -2; gy < 18; gy += 2) {
          // Skip developed zones (buildings already there)
          if (gx >= 4 && gx <= 12 && gy >= 1 && gy <= 13) continue

          const tType = getTerrainType(gx, gy)
          if (tType === 'flat') continue  // no extra feature on flat ground

          const h = getNormalizedHeight(gx, gy)
          const hOff = Math.round(h * 20)
          const { sx, sy: baseSy } = isoToScreen(gx, gy, offX, offY)
          const sy = baseSy - hOff

          drawables.push({
            depth: gx + gy - 0.4,
            draw: () => {
              if (tType === 'outcrop') drawTerrainOutcrop(ctx, sx, sy, h, frame)
              else if (tType === 'ridge') drawTerrainRidge(ctx, sx, sy, h)
              else if (tType === 'hilltop') drawTerrainHill(ctx, sx, sy, h)
              else if (tType === 'valley') drawTerrainValley(ctx, sx, sy)
            },
          })
        }
      }
    }

    // Drill holes (with elevation offset)
    DRILL_HOLES.forEach(hole => {
      const { sx, sy: baseSy } = isoToScreen(hole.gx, hole.gy, offX, offY)
      const hOff = Math.round(getNormalizedHeight(hole.gx, hole.gy) * 20)
      const sy = baseSy - hOff
      drawables.push({
        depth: hole.gx + hole.gy - 0.3,
        draw: () => drawDrillHoleCollar(ctx, sx, sy, hole, frame),
      })
    })

    SITE_ZONES.forEach(zone => {
      const { sx, sy: baseSy } = isoToScreen(zone.gx, zone.gy, offX, offY)
      const hOff = Math.round(getNormalizedHeight(zone.gx, zone.gy) * 20)
      const sy = baseSy - hOff
      const hasActive = tasks.some(t => {
        const zId = PHASE_ZONE[t.phase]
        return zId === zone.id && t.status === 'in_progress'
      })
      drawables.push({
        depth: zone.gx + zone.gy,
        draw: () => {
          if (hasActive) drawZoneGlow(ctx, sx, sy, 'rgba(255,236,39,0.04)', 60)
          zone.draw(ctx, sx, sy, frame)
        },
      })
    })

    const chars = charsRef.current
    chars.forEach(char => {
      const approxDepth = ((char.y - offY) / TILE_H) * 2
      drawables.push({
        depth: approxDepth + 0.5,
        draw: () => drawChar(ctx, char, frame),
      })
    })

    // Placed items (from site builder)
    const builder = builderRef.current
    builder.placedItems.forEach(item => {
      const isBeingMoved = builder.movingItem?.uid === item.uid
      drawables.push({
        depth: item.gx + item.gy + 0.1,
        draw: () => drawPlacedItem(ctx, item, offX, offY, frame, builder.deleteMode, builder.moveMode, isBeingMoved),
      })
    })

    drawables.sort((a, b) => a.depth - b.depth)
    drawables.forEach(d => d.draw())

    // ── Ute on main road ──────────────────────────
    const uteCycle = (frame * 0.4) % 800
    const uteForward = uteCycle < 400
    const uteT = uteForward ? uteCycle / 400 : (800 - uteCycle) / 400
    const uteGx = 1 + uteT * 10
    const uteScreen = isoToScreen(uteGx, 7, offX, offY)
    drawUte(ctx, uteScreen.sx, uteScreen.sy - 8, frame, uteForward ? 1 : -1)

    // ── Speech bubbles ────────────────────────────
    chars.forEach((char, ci) => {
      const phase = (frame + ci * 80) % 360
      if (char.activity === 'working' && phase < 60) {
        drawSpeechBubble(ctx, char.x, char.y - 54, WORK_MSG[ci % WORK_MSG.length] ?? 'ON IT!', '#ffec27')
      } else if (char.activity === 'blocked' && phase < 70) {
        drawSpeechBubble(ctx, char.x, char.y - 54, BLOCK_MSG[ci % BLOCK_MSG.length] ?? 'WAITING...', '#ff004d')
      } else if (char.role === 'cook' && phase < 50) {
        drawSpeechBubble(ctx, char.x, char.y - 54, 'SMOKO!', '#ffa300')
      }
    })

    // ── Field assistant walking patrol ────────────
    const fa = chars.find(c => c.role === 'fieldAssist')
    if (fa) {
      const waypoints = [
        isoToScreen(5, 4, offX, offY),
        isoToScreen(7, 5, offX, offY),
        isoToScreen(10, 2, offX, offY),
        isoToScreen(4, 8, offX, offY),
      ]
      const idx = Math.floor(frame / 250) % waypoints.length
      const wp = waypoints[idx]!
      moveCharacterTo(fa, wp.sx + 24, wp.sy - 10)
      updateCharacter(fa, 1)
    }

    // ── Zone labels ──────────────────────────────
    const zoneLabelStyle: Record<string, { label: string; color: string }> = {
      drill:     { label: 'OPERATIONS', color: '#ffa300' },
      coreShed:  { label: 'TECHNICAL',  color: '#29adff' },
      messHall:  { label: 'CAMP',       color: '#ffa300' },
      genset:    { label: 'SUPPORT',    color: '#00e436' },
    }
    Object.entries(zoneLabelStyle).forEach(([zoneId, { label, color }]) => {
      const zone = SITE_ZONES.find(z => z.id === zoneId)
      if (!zone) return
      const { sx, sy } = isoToScreen(zone.gx, zone.gy, offX, offY)
      const lw = label.length * 7 + 12
      ctx.fillStyle = 'rgba(6,8,15,0.7)'
      ctx.fillRect(sx - lw / 2, sy - 86, lw, 14)
      txt(ctx, label, sx - lw / 2 + 6, sy - 76, color, 6)
    })

    // ── Overlay data visualization ────────────────
    drawOverlay(ctx, overlayRef.current, offX, offY, tasks)

    // ── Weather effects ───────────────────────────
    const weather = getWeather()
    drawWeatherEffects(ctx, W / cam.zoom, H / cam.zoom, frame, weather)

    // ── Ambient overlay ───────────────────────────
    drawAmbientOverlay(ctx, W / cam.zoom, H / cam.zoom, time)

    // ── Night glow + Light towers ──────────────────
    if (time.brightness < 0.4) {
      const glowZones = ['siteOffice', 'coreShed', 'messHall', 'donga1', 'donga2']
      const glowAlpha = Math.max(0, 0.4 - time.brightness) * 0.3
      glowZones.forEach(zoneId => {
        const zone = SITE_ZONES.find(z => z.id === zoneId)
        if (!zone) return
        const hOff = Math.round(getNormalizedHeight(zone.gx, zone.gy) * 20)
        const { sx, sy: baseSy } = isoToScreen(zone.gx, zone.gy, offX, offY)
        const sy = baseSy - hOff
        const grad = ctx.createRadialGradient(sx, sy - 20, 0, sx, sy - 20, 50)
        grad.addColorStop(0, `rgba(255,200,80,${glowAlpha})`)
        grad.addColorStop(1, 'rgba(255,200,80,0)')
        ctx.fillStyle = grad
        ctx.fillRect(sx - 50, sy - 70, 100, 100)
      })

      // Drill rig warning light
      const drillZone = SITE_ZONES.find(z => z.id === 'drill')
      if (drillZone) {
        const hOff = Math.round(getNormalizedHeight(drillZone.gx, drillZone.gy) * 20)
        const { sx, sy: baseSy } = isoToScreen(drillZone.gx, drillZone.gy, offX, offY)
        const sy = baseSy - hOff
        if (frame % 30 < 15) {
          const grad = ctx.createRadialGradient(sx, sy - 120, 0, sx, sy - 120, 35)
          grad.addColorStop(0, `rgba(255,0,77,${glowAlpha * 0.8})`)
          grad.addColorStop(1, 'rgba(255,0,77,0)')
          ctx.fillStyle = grad
          ctx.fillRect(sx - 35, sy - 155, 70, 70)
        }
      }

      // Light towers at night (near drill pad and camp)
      const lightTowerPositions = [
        { gx: 9, gy: 1 },   // drill pad light tower A
        { gx: 12, gy: 4 },  // drill pad light tower B
        { gx: 2, gy: 10 },  // camp light tower
      ]
      lightTowerPositions.forEach(lt => {
        const hOff = Math.round(getNormalizedHeight(lt.gx, lt.gy) * 20)
        const { sx, sy: baseSy } = isoToScreen(lt.gx, lt.gy, offX, offY)
        const sy = baseSy - hOff

        // Tower structure
        px(ctx, sx - 1, sy - 30, 2, 30, '#888')
        // Light head
        px(ctx, sx - 4, sy - 34, 8, 4, '#aaa')
        // Light beam cone
        const beamAlpha = 0.12 + Math.sin(frame * 0.05) * 0.03
        const grad = ctx.createRadialGradient(sx, sy - 32, 2, sx, sy + 10, 60)
        grad.addColorStop(0, `rgba(255,240,200,${beamAlpha})`)
        grad.addColorStop(1, 'rgba(255,240,200,0)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.moveTo(sx - 5, sy - 32)
        ctx.lineTo(sx - 40, sy + 20)
        ctx.lineTo(sx + 40, sy + 20)
        ctx.lineTo(sx + 5, sy - 32)
        ctx.closePath()
        ctx.fill()
        // Bright light dot
        px(ctx, sx - 2, sy - 33, 4, 2, '#ffe')
      })
    }

    // ── Character shadows ─────────────────────────
    if (time.shadowAlpha > 0.02) {
      chars.forEach(char => {
        ctx.fillStyle = `rgba(0,0,0,${time.shadowAlpha})`
        ctx.beginPath()
        ctx.ellipse(
          char.x + time.shadowDir * 12,
          char.y + 4,
          10, 3, 0, 0, Math.PI * 2
        )
        ctx.fill()
      })
    }

    // ── Placement ghost (in world space) ──────────
    if (builder.placementMode && builder.selectedItem && builder.hoveredGrid) {
      drawPlacementGhost(ctx, builder.hoveredGrid.gx, builder.hoveredGrid.gy, builder.selectedItem, offX, offY, frame)
    }

    // ── Move ghost (item following cursor) ──────────
    if (builder.moveMode && builder.movingItem && builder.hoveredGrid) {
      drawMoveGhost(ctx, builder.hoveredGrid.gx, builder.hoveredGrid.gy, builder.movingItem, offX, offY, frame)
    }

    // ── Info popup (in world space) ───────────────
    const hit = hitRef.current
    if (hit) {
      drawInfoPopup(ctx, hit)
    }

    // ── End camera transform ─────────────────────
    ctx.restore()

    // ── Screen-space UI (HUD, legend, minimap, overlays, toasts) ──
    drawHUD(ctx, W, tasks, frame)
    drawLegend(ctx, W, H, frame)
    drawTimeHUD(ctx, W, H, time)
    drawWeatherHUD(ctx, W, weather)
    drawOverlayButtons(ctx, W, overlayRef.current)
    drawElevationHUD(ctx, W, getElevationGrid())
    drawMinimap(ctx, W, H, cam, tasks, offX, offY)
    drawDrillHoleHUD(ctx, W, H)
    drawShiftHUD(ctx, 10, H - 26 - 100 - 10 - 140 - 10, shift, frame)

    // ── Workflow HUD panels (when workflow overlay active) ──
    if (overlayRef.current === 'workflow') {
      // Compute workflow gaps and scenarios (throttle to every 60 frames)
      if (frame % 60 === 0 || workflowGapsRef.current.length === 0) {
        // Map current crew to OrgRoles for gap detection
        const crewRoles: OrgRole[] = [
          'project_geologist', 'senior_geologist', 'site_geologist', 'site_geologist',
          'drilling_supervisor', 'driller', 'driller', 'offsider', 'offsider',
          'core_technician', 'field_assistant', 'field_assistant',
          'competent_person', 'cook',
        ]
        workflowGapsRef.current = detectWorkflowGaps(tasks, crewRoles)
        scenariosRef.current = compareScenarios(tasks)
      }

      // Org chart (top-left below HUD)
      drawOrgChartHUD(ctx, 10, 60)

      // Task flow (right side below overlay buttons)
      drawFlowHUD(ctx, W - 250, 116, tasks, frame)

      // Gap analysis (below flow)
      const flowPanelH = 22 + 14 * 14 + 8  // FLOW_RULES.length * 14 + header + padding
      drawGapHUD(ctx, W - 270, 116 + flowPanelH + 6, workflowGapsRef.current, frame, gapScrollRef.current)

      // Resource scenarios (bottom left, above minimap)
      drawScenarioHUD(ctx, 10, H - 26 - 100 - 10 - 140 - 10 - 180, scenariosRef.current, 0, frame)
    }

    drawSidebar(ctx, W, H, builder, frame)
    drawToasts(ctx, W, frame)

    // ── Zoom indicator ────────────────────────────
    if (Math.abs(cam.zoom - 1) > 0.05) {
      const zoomPct = `${Math.round(cam.zoom * 100)}%`
      ctx.fillStyle = 'rgba(6,8,15,0.7)'
      ctx.fillRect(W - 60, H - 56, 50, 16)
      monoTxt(ctx, zoomPct, W - 56, H - 44, '#5f574f', 11)
    }

    frameRef.current = frame + 1
    rafRef.current = requestAnimationFrame(render)
  }, [tasks, initChars])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const resize = () => {
      canvas.width = canvas.offsetWidth
      canvas.height = canvas.offsetHeight
      initRef.current = false
    }
    resize()
    window.addEventListener('resize', resize)
    rafRef.current = requestAnimationFrame(render)
    return () => {
      window.removeEventListener('resize', resize)
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [render])

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block"
      style={{ imageRendering: 'pixelated', background: '#06080f', cursor: camRef.current.dragging ? 'grabbing' : 'grab' }}
    />
  )
}
