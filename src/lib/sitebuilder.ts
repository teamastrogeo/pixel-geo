// ─── Site Builder / Resource Placement Engine ───────────────────────────────
// SimCity-style sidebar with placeable items for field site management
// Select item → click map → place. Click existing → remove/relocate.

import { px, txt, monoTxt, isoToScreen, TILE_W, TILE_H } from './iso'
import { getNormalizedHeight } from './terrain'

// ─── Placeable item categories ──────────────────────────────────────────────

export type ItemCategory = 'structures' | 'vehicles' | 'power' | 'water' | 'camp' | 'equipment'

export interface PlaceableItemDef {
  id: string
  name: string
  icon: string
  category: ItemCategory
  cost: number          // daily cost ($)
  color: string         // render color
  width: number         // tile footprint
  height: number
  description: string
}

// ─── Item catalog ───────────────────────────────────────────────────────────

export const ITEM_CATALOG: PlaceableItemDef[] = [
  // STRUCTURES
  { id: 'drill_rig',    name: 'RC Drill Rig',   icon: '⛏',  category: 'structures', cost: 8500,  color: '#ffa300', width: 1, height: 1, description: 'Reverse circulation drill rig' },
  { id: 'core_shed',    name: 'Core Shed',       icon: '🏚',  category: 'structures', cost: 500,   color: '#8b6914', width: 1, height: 1, description: 'Core logging and storage shed' },
  { id: 'sample_prep',  name: 'Sample Prep',     icon: '🧪',  category: 'structures', cost: 400,   color: '#00e436', width: 1, height: 1, description: 'Sample preparation shelter' },
  { id: 'site_office',  name: 'Site Office',     icon: '🏢',  category: 'structures', cost: 350,   color: '#29adff', width: 1, height: 1, description: 'Demountable site office' },
  { id: 'storage_shed', name: 'Storage Shed',    icon: '📦',  category: 'structures', cost: 200,   color: '#5f574f', width: 1, height: 1, description: 'Equipment and supply storage' },
  { id: 'explosives',   name: 'Magazine',        icon: '💥',  category: 'structures', cost: 300,   color: '#ff004d', width: 1, height: 1, description: 'Explosives magazine (licensed)' },

  // VEHICLES
  { id: 'ute',          name: 'Ute (Hilux)',     icon: '🚙',  category: 'vehicles',   cost: 250,   color: '#e8e0d0', width: 1, height: 1, description: 'Light vehicle for site transport' },
  { id: 'water_truck',  name: 'Water Cart',      icon: '🚛',  category: 'vehicles',   cost: 450,   color: '#29adff', width: 1, height: 1, description: '8000L water cart for dust & drill' },
  { id: 'loader',       name: 'Bobcat',          icon: '🚜',  category: 'vehicles',   cost: 350,   color: '#ffa300', width: 1, height: 1, description: 'Skid steer loader for earthworks' },
  { id: 'bus',          name: 'Crew Bus',        icon: '🚌',  category: 'vehicles',   cost: 200,   color: '#ffec27', width: 1, height: 1, description: 'Crew transport vehicle' },
  { id: 'ambulance',    name: 'First Aid Ute',   icon: '🚑',  category: 'vehicles',   cost: 180,   color: '#ff77a8', width: 1, height: 1, description: 'Emergency response vehicle' },

  // POWER
  { id: 'generator',    name: 'Generator',       icon: '⚡',  category: 'power',      cost: 400,   color: '#ffec27', width: 1, height: 1, description: '125kVA diesel generator' },
  { id: 'solar_panel',  name: 'Solar Array',     icon: '☀',  category: 'power',      cost: 150,   color: '#29adff', width: 1, height: 1, description: 'Solar panel array for camp power' },
  { id: 'light_tower',  name: 'Light Tower',     icon: '💡',  category: 'power',      cost: 120,   color: '#ffe',    width: 1, height: 1, description: 'Portable light tower for night ops' },
  { id: 'fuel_tank',    name: 'Fuel Tank',       icon: '⛽',  category: 'power',      cost: 100,   color: '#ff004d', width: 1, height: 1, description: 'Diesel fuel storage (self-bunded)' },

  // WATER
  { id: 'water_tank',   name: 'Water Tank',      icon: '💧',  category: 'water',      cost: 80,    color: '#29adff', width: 1, height: 1, description: '22,000L poly water tank' },
  { id: 'bore_pump',    name: 'Bore Pump',       icon: '🔵',  category: 'water',      cost: 600,   color: '#1a3a5a', width: 1, height: 1, description: 'Production bore & pump' },
  { id: 'settling_dam', name: 'Settling Dam',    icon: '🟫',  category: 'water',      cost: 200,   color: '#3d2018', width: 2, height: 2, description: 'Drill mud settling dam' },

  // CAMP
  { id: 'donga',        name: 'Donga',           icon: '🏠',  category: 'camp',       cost: 250,   color: '#e8e0d0', width: 1, height: 1, description: 'Accommodation unit (4 rooms)' },
  { id: 'tent',         name: 'Canvas Tent',     icon: '⛺',  category: 'camp',       cost: 50,    color: '#8b7d4a', width: 1, height: 1, description: 'Field tent for temporary camp' },
  { id: 'mess_hall',    name: 'Mess Hall',       icon: '🍽',  category: 'camp',       cost: 400,   color: '#ffa300', width: 1, height: 1, description: 'Kitchen and dining facility' },
  { id: 'ablution',     name: 'Ablution Block',  icon: '🚿',  category: 'camp',       cost: 300,   color: '#83769c', width: 1, height: 1, description: 'Shower and toilet block' },
  { id: 'first_aid',    name: 'First Aid Post',  icon: '🏥',  category: 'camp',       cost: 150,   color: '#ff004d', width: 1, height: 1, description: 'Medical / first aid station' },
  { id: 'heli_pad',     name: 'Heli Pad',        icon: '🚁',  category: 'camp',       cost: 100,   color: '#ffec27', width: 1, height: 1, description: 'Emergency helicopter landing pad' },

  // EQUIPMENT
  { id: 'core_saw',     name: 'Core Saw',        icon: '🪚',  category: 'equipment',  cost: 80,    color: '#aaa',    width: 1, height: 1, description: 'Diamond core saw for splitting' },
  { id: 'crusher',      name: 'Jaw Crusher',     icon: '⚙',  category: 'equipment',  cost: 200,   color: '#5f574f', width: 1, height: 1, description: 'Sample crushing unit' },
  { id: 'mag_sep',      name: 'Mag Separator',   icon: '🧲',  category: 'equipment',  cost: 150,   color: '#ff77a8', width: 1, height: 1, description: 'Magnetic separation unit' },
  { id: 'comms_tower',  name: 'Comms Tower',     icon: '📡',  category: 'equipment',  cost: 500,   color: '#29adff', width: 1, height: 1, description: 'Satellite comms + UHF repeater' },
  { id: 'weather_stn',  name: 'Weather Station', icon: '🌡',  category: 'equipment',  cost: 100,   color: '#00e436', width: 1, height: 1, description: 'Automatic weather station' },
]

// ─── Placed item instance ───────────────────────────────────────────────────

export interface PlacedItem {
  uid: string           // unique instance ID
  defId: string         // reference to ITEM_CATALOG id
  gx: number            // iso grid position
  gy: number
  rotation: number      // 0, 90, 180, 270 degrees
  placedAt: number      // timestamp
}

// ─── Builder State ──────────────────────────────────────────────────────────

export interface BuilderState {
  sidebarOpen: boolean
  activeCategory: ItemCategory
  selectedItem: string | null     // catalog id of item being placed
  placementMode: boolean
  deleteMode: boolean
  moveMode: boolean               // picking up a placed item to relocate
  movingItem: PlacedItem | null   // item currently being moved
  placedItems: PlacedItem[]
  hoveredGrid: { gx: number; gy: number } | null
}

export function createBuilderState(): BuilderState {
  return {
    sidebarOpen: true,
    activeCategory: 'structures',
    selectedItem: null,
    placementMode: false,
    deleteMode: false,
    moveMode: false,
    movingItem: null,
    placedItems: [
      // Pre-placed items (existing site infrastructure)
      // These match the SITE_ZONES already rendered
    ],
    hoveredGrid: null,
  }
}

// ─── Category metadata ──────────────────────────────────────────────────────

export const CATEGORIES: { id: ItemCategory; label: string; icon: string; color: string }[] = [
  { id: 'structures', label: 'BUILD',  icon: '🏗', color: '#ffa300' },
  { id: 'vehicles',   label: 'FLEET',  icon: '🚙', color: '#e8e0d0' },
  { id: 'power',      label: 'POWER',  icon: '⚡', color: '#ffec27' },
  { id: 'water',      label: 'WATER',  icon: '💧', color: '#29adff' },
  { id: 'camp',       label: 'CAMP',   icon: '🏕', color: '#ff77a8' },
  { id: 'equipment',  label: 'EQUIP',  icon: '⚙', color: '#83769c' },
]

// ─── Sidebar Renderer ──────────────────────────────────────────────────────

const SIDEBAR_W = 180
const SIDEBAR_HEADER = 30
const CAT_BTN_H = 28
const ITEM_ROW_H = 32
const SIDEBAR_PAD = 6

export function drawSidebar(
  ctx: CanvasRenderingContext2D,
  W: number, H: number,
  state: BuilderState,
  frame: number
) {
  if (!state.sidebarOpen) {
    // Draw collapsed toggle button
    const btnX = W - 36
    const btnY = 150
    const btnW = 30
    const btnH = 60

    ctx.fillStyle = 'rgba(6,8,15,0.9)'
    ctx.fillRect(btnX, btnY, btnW, btnH)
    ctx.strokeStyle = '#ffa300'
    ctx.lineWidth = 1
    ctx.strokeRect(btnX, btnY, btnW, btnH)

    // Icon
    txt(ctx, '🏗', btnX + 6, btnY + 18, '#ffa300', 8)
    // Arrow
    txt(ctx, '◀', btnX + 8, btnY + 40, '#5f574f', 7)

    // "BUILD" vertical text
    const letters = 'BUILD'
    for (let i = 0; i < letters.length; i++) {
      ctx.fillStyle = '#5f574f'
      ctx.font = 'bold 9px "Segoe UI", "Helvetica Neue", Arial, sans-serif'
      ctx.fillText(letters[i]!, btnX + 10, btnY + 52 + i * 0 /* not needed, too small */)
    }
    return
  }

  const sx = W - SIDEBAR_W
  const sy = 54  // below main HUD

  // ── Background ──
  ctx.fillStyle = 'rgba(6,8,15,0.95)'
  ctx.fillRect(sx, sy, SIDEBAR_W, H - sy - 26)
  ctx.strokeStyle = '#1e2d3d'
  ctx.lineWidth = 1
  ctx.strokeRect(sx, sy, SIDEBAR_W, H - sy - 26)

  // Left accent bar
  px(ctx, sx, sy, 3, H - sy - 26, '#ffa300')

  // ── Header ──
  txt(ctx, '🏗 SITE BUILDER', sx + 10, sy + 14, '#ffa300', 6)

  // Close button
  ctx.fillStyle = 'rgba(255,0,77,0.6)'
  ctx.fillRect(sx + SIDEBAR_W - 18, sy + 4, 14, 14)
  txt(ctx, '×', sx + SIDEBAR_W - 15, sy + 14, '#fff', 7)

  // ── Mode buttons (Move / Rotate / Delete) ──
  const modeY = sy + SIDEBAR_HEADER - 4
  const modeBtnW = 38
  const modeGap = 2

  // Move mode toggle
  const mvActive = state.moveMode
  const mvX = sx + SIDEBAR_PAD
  ctx.fillStyle = mvActive ? 'rgba(0,228,54,0.8)' : 'rgba(6,8,15,0.8)'
  ctx.fillRect(mvX, modeY, modeBtnW, 14)
  ctx.strokeStyle = mvActive ? '#00e436' : '#333'
  ctx.lineWidth = 0.5
  ctx.strokeRect(mvX, modeY, modeBtnW, 14)
  monoTxt(ctx, mvActive ? '✋ ON' : '✋ MOV', mvX + 3, modeY + 10, mvActive ? '#fff' : '#5f574f', 8)

  // Rotate button (not a toggle — rotates last placed or selected)
  const rotX = mvX + modeBtnW + modeGap
  ctx.fillStyle = 'rgba(6,8,15,0.8)'
  ctx.fillRect(rotX, modeY, modeBtnW, 14)
  ctx.strokeStyle = '#29adff'
  ctx.lineWidth = 0.5
  ctx.strokeRect(rotX, modeY, modeBtnW, 14)
  monoTxt(ctx, '↻ ROT', rotX + 3, modeY + 10, '#29adff', 8)

  // Delete mode toggle
  const delActive = state.deleteMode
  const delX = rotX + modeBtnW + modeGap
  ctx.fillStyle = delActive ? 'rgba(255,0,77,0.8)' : 'rgba(6,8,15,0.8)'
  ctx.fillRect(delX, modeY, modeBtnW, 14)
  ctx.strokeStyle = delActive ? '#ff004d' : '#333'
  ctx.lineWidth = 0.5
  ctx.strokeRect(delX, modeY, modeBtnW, 14)
  monoTxt(ctx, delActive ? '🗑 ON' : '🗑 DEL', delX + 3, modeY + 10, delActive ? '#fff' : '#5f574f', 8)

  // ── Category tabs ──
  const catY = sy + SIDEBAR_HEADER + 14
  CATEGORIES.forEach((cat, i) => {
    const cx = sx + SIDEBAR_PAD + i * ((SIDEBAR_W - SIDEBAR_PAD * 2) / CATEGORIES.length)
    const cw = (SIDEBAR_W - SIDEBAR_PAD * 2) / CATEGORIES.length - 2
    const active = state.activeCategory === cat.id

    ctx.fillStyle = active ? 'rgba(255,163,0,0.3)' : 'rgba(20,20,30,0.6)'
    ctx.fillRect(cx, catY, cw, CAT_BTN_H)
    ctx.strokeStyle = active ? cat.color : '#1e2d3d'
    ctx.lineWidth = active ? 1.5 : 0.5
    ctx.strokeRect(cx, catY, cw, CAT_BTN_H)

    // Icon + label
    monoTxt(ctx, cat.icon, cx + 2, catY + 12, active ? cat.color : '#5f574f', 10)
    txt(ctx, cat.label.slice(0, 3), cx + 2, catY + 22, active ? cat.color : '#333', 4)
  })

  // ── Item list ──
  const listY = catY + CAT_BTN_H + 6
  const items = ITEM_CATALOG.filter(it => it.category === state.activeCategory)

  items.forEach((item, i) => {
    const iy = listY + i * ITEM_ROW_H
    if (iy + ITEM_ROW_H > H - 26) return // clip

    const isSelected = state.selectedItem === item.id
    const isHovered = false // simplified, no hover tracking in canvas

    // Row background
    ctx.fillStyle = isSelected ? 'rgba(255,163,0,0.2)' : (i % 2 === 0 ? 'rgba(20,20,30,0.3)' : 'rgba(20,20,30,0.1)')
    ctx.fillRect(sx + SIDEBAR_PAD, iy, SIDEBAR_W - SIDEBAR_PAD * 2, ITEM_ROW_H - 2)

    if (isSelected) {
      ctx.strokeStyle = '#ffa300'
      ctx.lineWidth = 1
      ctx.strokeRect(sx + SIDEBAR_PAD, iy, SIDEBAR_W - SIDEBAR_PAD * 2, ITEM_ROW_H - 2)
      // Pulsing indicator
      if (frame % 40 < 25) {
        txt(ctx, '▶', sx + SIDEBAR_W - 18, iy + 14, '#ffa300', 6)
      }
    }

    // Item icon (colored square as pixel art representation)
    px(ctx, sx + SIDEBAR_PAD + 4, iy + 4, 18, 18, 'rgba(6,8,15,0.8)')
    px(ctx, sx + SIDEBAR_PAD + 5, iy + 5, 16, 16, item.color)
    // Tiny pixel icon hint
    monoTxt(ctx, item.icon, sx + SIDEBAR_PAD + 6, iy + 16, '#fff', 11)

    // Item name
    monoTxt(ctx, item.name, sx + SIDEBAR_PAD + 26, iy + 12, isSelected ? '#fff' : '#bbb', 10)

    // Cost
    monoTxt(ctx, `$${item.cost}/d`, sx + SIDEBAR_PAD + 26, iy + 24, '#5f574f', 8)
  })

  // ── Placement mode indicator ──
  if (state.placementMode && state.selectedItem) {
    const def = ITEM_CATALOG.find(d => d.id === state.selectedItem)
    if (def) {
      const indY = H - 26 - 30
      ctx.fillStyle = 'rgba(255,163,0,0.9)'
      ctx.fillRect(sx + 4, indY, SIDEBAR_W - 8, 24)
      const blink = frame % 30 < 20
      if (blink) {
        txt(ctx, `PLACE: ${def.name}`, sx + 10, indY + 14, '#06080f', 6)
      } else {
        txt(ctx, 'CLICK ON MAP', sx + 10, indY + 14, '#06080f', 6)
      }
    }
  }

  // ── Delete mode indicator ──
  if (state.deleteMode) {
    const indY = H - 26 - 30
    ctx.fillStyle = 'rgba(255,0,77,0.9)'
    ctx.fillRect(sx + 4, indY, SIDEBAR_W - 8, 24)
    const blink = frame % 30 < 20
    if (blink) {
      txt(ctx, '🗑 CLICK TO REMOVE', sx + 10, indY + 14, '#fff', 6)
    }
  }

  // ── Move mode indicator ──
  if (state.moveMode) {
    const indY = H - 26 - 30
    ctx.fillStyle = state.movingItem ? 'rgba(41,173,255,0.9)' : 'rgba(0,228,54,0.9)'
    ctx.fillRect(sx + 4, indY, SIDEBAR_W - 8, 24)
    const blink = frame % 30 < 20
    if (state.movingItem) {
      const def = ITEM_CATALOG.find(d => d.id === state.movingItem!.defId)
      if (blink) {
        txt(ctx, `DROP: ${def?.name ?? '?'}`, sx + 10, indY + 14, '#fff', 6)
      } else {
        txt(ctx, 'CLICK TO PLACE', sx + 10, indY + 14, '#fff', 6)
      }
    } else {
      if (blink) {
        txt(ctx, '✋ CLICK ITEM TO MOVE', sx + 10, indY + 14, '#fff', 6)
      }
    }
  }

  // ── Daily cost summary ──
  const totalCost = state.placedItems.reduce((sum, pi) => {
    const def = ITEM_CATALOG.find(d => d.id === pi.defId)
    return sum + (def?.cost ?? 0)
  }, 0)
  const costY = H - 26 - 56
  ctx.fillStyle = 'rgba(6,8,15,0.8)'
  ctx.fillRect(sx + 4, costY, SIDEBAR_W - 8, 20)
  monoTxt(ctx, `Added: ${state.placedItems.length} items`, sx + 10, costY + 10, '#83769c', 9)
  monoTxt(ctx, `$${totalCost.toLocaleString()}/day`, sx + SIDEBAR_W - 70, costY + 10, '#ffec27', 9)
}

// ─── Draw placed items on the map ──────────────────────────────────────────

export function drawPlacedItem(
  ctx: CanvasRenderingContext2D,
  item: PlacedItem,
  offX: number, offY: number,
  frame: number,
  deleteMode: boolean,
  moveMode?: boolean,
  isBeingMoved?: boolean
) {
  const def = ITEM_CATALOG.find(d => d.id === item.defId)
  if (!def) return

  // If item is being moved, show faded ghost at original position
  if (isBeingMoved) {
    ctx.globalAlpha = 0.25
  }

  const hOff = Math.round(getNormalizedHeight(item.gx, item.gy) * 20)
  const { sx, sy: baseSy } = isoToScreen(item.gx, item.gy, offX, offY)
  const sy = baseSy - hOff

  // Apply rotation transform
  const rot = item.rotation || 0
  if (rot !== 0) {
    ctx.save()
    ctx.translate(sx, sy - 10)
    ctx.rotate((rot * Math.PI) / 180)
    ctx.translate(-sx, -(sy - 10))
  }

  // Draw based on item type
  switch (def.category) {
    case 'structures':
      drawPixelStructure(ctx, sx, sy, def, frame)
      break
    case 'vehicles':
      drawPixelVehicle(ctx, sx, sy, def, frame)
      break
    case 'power':
      drawPixelPower(ctx, sx, sy, def, frame)
      break
    case 'water':
      drawPixelWater(ctx, sx, sy, def, frame)
      break
    case 'camp':
      drawPixelCamp(ctx, sx, sy, def, frame)
      break
    case 'equipment':
      drawPixelEquipment(ctx, sx, sy, def, frame)
      break
  }

  if (rot !== 0) {
    ctx.restore()
  }

  // Label
  monoTxt(ctx, def.name.slice(0, 10), sx - 20, sy - 32, '#83769c', 7)

  // Rotation indicator (small arrow showing direction)
  if (rot !== 0) {
    const arrows = ['', '→', '↓', '←']
    const arrowIdx = Math.round(rot / 90) % 4
    if (arrowIdx > 0) {
      monoTxt(ctx, arrows[arrowIdx]!, sx + 14, sy - 26, '#29adff', 7)
    }
  }

  // Delete mode highlight
  if (deleteMode) {
    ctx.strokeStyle = '#ff004d'
    ctx.lineWidth = 1
    ctx.setLineDash([3, 3])
    ctx.strokeRect(sx - 16, sy - 28, 32, 30)
    ctx.setLineDash([])
    // X mark
    if (frame % 40 < 25) {
      txt(ctx, '✕', sx + 12, sy - 20, '#ff004d', 7)
    }
  }

  // Move mode highlight
  if (moveMode && !isBeingMoved) {
    ctx.strokeStyle = '#00e436'
    ctx.lineWidth = 1
    ctx.setLineDash([4, 2])
    ctx.strokeRect(sx - 16, sy - 28, 32, 30)
    ctx.setLineDash([])
    // Move icon
    if (frame % 40 < 25) {
      monoTxt(ctx, '✋', sx + 12, sy - 20, '#00e436', 7)
    }
  }

  if (isBeingMoved) {
    ctx.globalAlpha = 1
  }
}

// ─── Pixel art renderers for each category ──────────────────────────────────

function drawPixelStructure(ctx: CanvasRenderingContext2D, sx: number, sy: number, def: PlaceableItemDef, _f: number) {
  // Generic structure: box with roof
  const c = def.color
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.2)'
  ctx.beginPath()
  ctx.ellipse(sx, sy + 2, 14, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  // Walls
  px(ctx, sx - 12, sy - 16, 24, 16, c)
  px(ctx, sx - 12, sy - 16, 24, 2, lighten(c))
  // Roof
  px(ctx, sx - 14, sy - 20, 28, 4, darken(c))
  // Door
  px(ctx, sx - 3, sy - 8, 6, 8, darken(c))
  // Window
  if (def.id !== 'explosives') {
    px(ctx, sx + 5, sy - 13, 4, 4, '#1a3a5a')
  } else {
    // Hazard stripe for magazine
    for (let i = 0; i < 5; i++) {
      px(ctx, sx - 12 + i * 5, sy - 18, 2, 2, '#ffec27')
    }
  }
}

function drawPixelVehicle(ctx: CanvasRenderingContext2D, sx: number, sy: number, def: PlaceableItemDef, f: number) {
  const bounce = Math.round(Math.sin(f * 0.08) * 0.5)
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.2)'
  ctx.beginPath()
  ctx.ellipse(sx, sy + 2, 12, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  // Body
  px(ctx, sx - 10, sy - 8 + bounce, 20, 6, def.color)
  // Cab
  px(ctx, sx - 10, sy - 12 + bounce, 10, 5, def.color)
  // Windscreen
  px(ctx, sx - 8, sy - 11 + bounce, 7, 3, '#1a3a5a')
  // Wheels
  px(ctx, sx - 7, sy - 2, 4, 4, '#1a1a1a')
  px(ctx, sx + 4, sy - 2, 4, 4, '#1a1a1a')

  // Special markers
  if (def.id === 'ambulance') {
    px(ctx, sx + 2, sy - 10 + bounce, 6, 3, '#ff004d')  // red cross
    px(ctx, sx + 4, sy - 11 + bounce, 2, 5, '#fff')
  }
  if (def.id === 'water_truck') {
    px(ctx, sx, sy - 7 + bounce, 10, 4, '#29adff')  // tank
  }
}

function drawPixelPower(ctx: CanvasRenderingContext2D, sx: number, sy: number, def: PlaceableItemDef, f: number) {
  if (def.id === 'light_tower') {
    // Tower pole
    px(ctx, sx - 1, sy - 24, 2, 24, '#888')
    // Light head
    px(ctx, sx - 3, sy - 26, 6, 3, '#aaa')
    px(ctx, sx - 2, sy - 27, 4, 1, f % 20 < 10 ? '#ffe' : '#ffa')
  } else if (def.id === 'solar_panel') {
    // Panel angled
    ctx.fillStyle = '#1a3a5a'
    ctx.beginPath()
    ctx.moveTo(sx - 10, sy - 4)
    ctx.lineTo(sx - 8, sy - 12)
    ctx.lineTo(sx + 12, sy - 12)
    ctx.lineTo(sx + 10, sy - 4)
    ctx.closePath()
    ctx.fill()
    // Grid lines
    ctx.strokeStyle = '#29adff'
    ctx.lineWidth = 0.5
    for (let i = -6; i < 10; i += 4) {
      ctx.beginPath()
      ctx.moveTo(sx + i, sy - 5)
      ctx.lineTo(sx + i - 1, sy - 11)
      ctx.stroke()
    }
    // Stand
    px(ctx, sx - 1, sy - 4, 2, 4, '#555')
  } else if (def.id === 'fuel_tank') {
    // Bunded tank
    px(ctx, sx - 8, sy - 2, 16, 2, '#3a3a2a')  // bund
    px(ctx, sx - 6, sy - 10, 12, 8, '#444')     // tank
    px(ctx, sx - 4, sy - 8, 2, 4, '#ff004d')    // hazard
    px(ctx, sx + 3, sy - 8, 2, 4, '#ffec27')    // hazard
  } else {
    // Generator
    px(ctx, sx - 8, sy - 10, 16, 10, '#444')
    px(ctx, sx - 6, sy - 8, 4, 4, '#222')  // exhaust
    // Exhaust smoke
    if (f % 12 < 8) {
      ctx.fillStyle = 'rgba(80,80,80,0.3)'
      ctx.beginPath()
      ctx.arc(sx - 4, sy - 14 - (f % 20) * 0.5, 3, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function drawPixelWater(ctx: CanvasRenderingContext2D, sx: number, sy: number, def: PlaceableItemDef, _f: number) {
  if (def.id === 'settling_dam') {
    // Flat dam with muddy water
    ctx.fillStyle = '#2a1a0a'
    ctx.beginPath()
    ctx.ellipse(sx, sy - 2, 18, 8, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#3a2a18'
    ctx.beginPath()
    ctx.ellipse(sx, sy - 2, 14, 6, 0, 0, Math.PI * 2)
    ctx.fill()
    // Water level
    ctx.fillStyle = 'rgba(100,80,40,0.5)'
    ctx.beginPath()
    ctx.ellipse(sx, sy - 2, 12, 5, 0, 0, Math.PI * 2)
    ctx.fill()
  } else if (def.id === 'bore_pump') {
    // Pump house
    px(ctx, sx - 5, sy - 10, 10, 10, '#334')
    // Pipe
    px(ctx, sx - 1, sy - 14, 2, 4, '#888')
    // Head
    px(ctx, sx - 3, sy - 16, 6, 3, '#555')
  } else {
    // Water tank on stand
    px(ctx, sx - 2, sy - 4, 2, 4, '#555')
    px(ctx, sx + 2, sy - 4, 2, 4, '#555')
    // Tank body
    ctx.fillStyle = def.color
    ctx.beginPath()
    ctx.arc(sx, sy - 12, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = darken(def.color)
    ctx.lineWidth = 1
    ctx.stroke()
    // Level line
    px(ctx, sx - 6, sy - 10, 12, 1, 'rgba(255,255,255,0.3)')
  }
}

function drawPixelCamp(ctx: CanvasRenderingContext2D, sx: number, sy: number, def: PlaceableItemDef, f: number) {
  if (def.id === 'tent') {
    // Canvas tent / triangle
    ctx.fillStyle = '#8b7d4a'
    ctx.beginPath()
    ctx.moveTo(sx, sy - 16)
    ctx.lineTo(sx - 12, sy)
    ctx.lineTo(sx + 12, sy)
    ctx.closePath()
    ctx.fill()
    // Front flap
    ctx.fillStyle = '#6a5d3a'
    ctx.beginPath()
    ctx.moveTo(sx, sy - 16)
    ctx.lineTo(sx - 5, sy)
    ctx.lineTo(sx + 5, sy)
    ctx.closePath()
    ctx.fill()
    // Guy ropes
    ctx.strokeStyle = '#555'
    ctx.lineWidth = 0.5
    ctx.beginPath()
    ctx.moveTo(sx, sy - 16)
    ctx.lineTo(sx - 16, sy + 2)
    ctx.moveTo(sx, sy - 16)
    ctx.lineTo(sx + 16, sy + 2)
    ctx.stroke()
  } else if (def.id === 'heli_pad') {
    // Flat H pad
    ctx.fillStyle = '#333'
    ctx.beginPath()
    ctx.ellipse(sx, sy, 14, 7, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#ffec27'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(sx, sy, 12, 6, 0, 0, Math.PI * 2)
    ctx.stroke()
    // H
    txt(ctx, 'H', sx - 4, sy + 4, '#ffec27', 7)
  } else if (def.id === 'ablution') {
    // Block building with water pipe
    px(ctx, sx - 10, sy - 14, 20, 14, '#83769c')
    px(ctx, sx - 10, sy - 16, 20, 3, darken('#83769c'))
    // Pipe
    px(ctx, sx + 8, sy - 10, 2, 10, '#888')
    // Door
    px(ctx, sx - 3, sy - 8, 6, 8, darken('#83769c'))
  } else if (def.id === 'first_aid') {
    // White building with red cross
    px(ctx, sx - 8, sy - 12, 16, 12, '#ddd')
    px(ctx, sx - 8, sy - 14, 16, 3, '#bbb')
    // Red cross
    px(ctx, sx - 2, sy - 10, 4, 1, '#ff004d')
    px(ctx, sx - 1, sy - 11, 2, 3, '#ff004d')
  } else {
    // Generic camp structure (donga, mess)
    drawPixelStructure(ctx, sx, sy, def, f)
  }
}

function drawPixelEquipment(ctx: CanvasRenderingContext2D, sx: number, sy: number, def: PlaceableItemDef, f: number) {
  if (def.id === 'comms_tower') {
    // Tall antenna tower
    px(ctx, sx - 1, sy - 30, 2, 30, '#888')
    // Cross braces
    ctx.strokeStyle = '#666'
    ctx.lineWidth = 0.5
    ctx.beginPath()
    ctx.moveTo(sx - 4, sy - 10)
    ctx.lineTo(sx + 4, sy - 20)
    ctx.moveTo(sx + 4, sy - 10)
    ctx.lineTo(sx - 4, sy - 20)
    ctx.stroke()
    // Dish
    ctx.fillStyle = '#aaa'
    ctx.beginPath()
    ctx.arc(sx + 4, sy - 26, 4, -0.5, 1.5)
    ctx.fill()
    // Blink light
    px(ctx, sx - 1, sy - 32, 2, 2, f % 40 < 20 ? '#ff004d' : '#333')
  } else if (def.id === 'weather_stn') {
    // Small weather station
    px(ctx, sx - 1, sy - 18, 2, 18, '#888')
    px(ctx, sx - 4, sy - 20, 8, 3, '#aaa')
    // Anemometer
    const spin = (f * 0.15) % (Math.PI * 2)
    ctx.strokeStyle = '#ddd'
    ctx.lineWidth = 0.5
    ctx.beginPath()
    ctx.moveTo(sx + Math.cos(spin) * 4, sy - 22 + Math.sin(spin) * 2)
    ctx.lineTo(sx - Math.cos(spin) * 4, sy - 22 - Math.sin(spin) * 2)
    ctx.stroke()
  } else {
    // Generic equipment box
    px(ctx, sx - 8, sy - 10, 16, 10, def.color)
    px(ctx, sx - 8, sy - 12, 16, 3, darken(def.color))
    monoTxt(ctx, def.icon, sx - 4, sy - 2, '#fff', 10)
  }
}

// ─── Placement ghost (preview where item will go) ───────────────────────────

export function drawPlacementGhost(
  ctx: CanvasRenderingContext2D,
  gx: number, gy: number,
  defId: string,
  offX: number, offY: number,
  frame: number,
  rotation?: number
) {
  const def = ITEM_CATALOG.find(d => d.id === defId)
  if (!def) return

  const hOff = Math.round(getNormalizedHeight(gx, gy) * 20)
  const { sx, sy: baseSy } = isoToScreen(gx, gy, offX, offY)
  const sy = baseSy - hOff

  // Semi-transparent ghost
  ctx.globalAlpha = 0.5 + Math.sin(frame * 0.1) * 0.15

  // Draw ghost of the item
  const ghost: PlacedItem = { uid: 'ghost', defId, gx, gy, rotation: rotation ?? 0, placedAt: 0 }
  drawPlacedItem(ctx, ghost, offX, offY, frame, false)

  // Grid highlight
  ctx.globalAlpha = 0.3
  ctx.fillStyle = '#00e436'
  // Iso diamond
  ctx.beginPath()
  ctx.moveTo(sx, sy - TILE_H / 2)
  ctx.lineTo(sx + TILE_W / 2, sy)
  ctx.lineTo(sx, sy + TILE_H / 2)
  ctx.lineTo(sx - TILE_W / 2, sy)
  ctx.closePath()
  ctx.fill()

  ctx.globalAlpha = 1

  // Rotation hint text
  if (rotation && rotation > 0) {
    monoTxt(ctx, `${rotation}°`, sx - 8, sy - 36, '#29adff', 7)
  }

  // "R to rotate" hint
  monoTxt(ctx, 'R=rotate', sx - 16, sy + 10, 'rgba(255,255,255,0.5)', 6)
}

// ─── Draw move ghost (item being moved follows cursor) ──────────────────────

export function drawMoveGhost(
  ctx: CanvasRenderingContext2D,
  gx: number, gy: number,
  item: PlacedItem,
  offX: number, offY: number,
  frame: number
) {
  const def = ITEM_CATALOG.find(d => d.id === item.defId)
  if (!def) return

  const hOff = Math.round(getNormalizedHeight(gx, gy) * 20)
  const { sx, sy: baseSy } = isoToScreen(gx, gy, offX, offY)
  const sy = baseSy - hOff

  ctx.globalAlpha = 0.6 + Math.sin(frame * 0.12) * 0.15

  const ghost: PlacedItem = { ...item, gx, gy }
  drawPlacedItem(ctx, ghost, offX, offY, frame, false)

  // Blue grid highlight for move
  ctx.globalAlpha = 0.35
  ctx.fillStyle = '#29adff'
  ctx.beginPath()
  ctx.moveTo(sx, sy - TILE_H / 2)
  ctx.lineTo(sx + TILE_W / 2, sy)
  ctx.lineTo(sx, sy + TILE_H / 2)
  ctx.lineTo(sx - TILE_W / 2, sy)
  ctx.closePath()
  ctx.fill()

  ctx.globalAlpha = 1

  // "R=rotate" hint during move
  monoTxt(ctx, 'R=rotate', sx - 16, sy + 10, 'rgba(255,255,255,0.5)', 6)
}

// ─── Hit testing for sidebar ────────────────────────────────────────────────

export interface SidebarHit {
  type: 'toggle' | 'close' | 'category' | 'item' | 'delete_toggle' | 'move_toggle' | 'rotate' | 'none'
  value?: string
}

export function hitTestSidebar(
  mx: number, my: number,
  W: number, H: number,
  state: BuilderState
): SidebarHit {
  if (!state.sidebarOpen) {
    // Toggle button
    const btnX = W - 36
    const btnY = 150
    if (mx >= btnX && mx <= btnX + 30 && my >= btnY && my <= btnY + 60) {
      return { type: 'toggle' }
    }
    return { type: 'none' }
  }

  const sx = W - SIDEBAR_W
  const sy = 54

  // Outside sidebar
  if (mx < sx) return { type: 'none' }

  // Close button
  if (mx >= sx + SIDEBAR_W - 18 && mx <= sx + SIDEBAR_W - 4 && my >= sy + 4 && my <= sy + 18) {
    return { type: 'close' }
  }

  // Mode buttons (Move / Rotate / Delete)
  const modeY = sy + SIDEBAR_HEADER - 4
  const modeBtnW = 38
  const modeGap = 2
  const mvX = sx + SIDEBAR_PAD
  const rotX = mvX + modeBtnW + modeGap
  const delX = rotX + modeBtnW + modeGap

  // Move button
  if (mx >= mvX && mx <= mvX + modeBtnW && my >= modeY && my <= modeY + 14) {
    return { type: 'move_toggle' }
  }
  // Rotate button
  if (mx >= rotX && mx <= rotX + modeBtnW && my >= modeY && my <= modeY + 14) {
    return { type: 'rotate' }
  }
  // Delete button
  if (mx >= delX && mx <= delX + modeBtnW && my >= modeY && my <= modeY + 14) {
    return { type: 'delete_toggle' }
  }

  // Category tabs
  const catY = sy + SIDEBAR_HEADER + 14
  if (my >= catY && my <= catY + CAT_BTN_H) {
    const catIdx = Math.floor((mx - sx - SIDEBAR_PAD) / ((SIDEBAR_W - SIDEBAR_PAD * 2) / CATEGORIES.length))
    if (catIdx >= 0 && catIdx < CATEGORIES.length) {
      return { type: 'category', value: CATEGORIES[catIdx]!.id }
    }
  }

  // Item rows
  const listY = catY + CAT_BTN_H + 6
  const items = ITEM_CATALOG.filter(it => it.category === state.activeCategory)
  if (my >= listY) {
    const itemIdx = Math.floor((my - listY) / ITEM_ROW_H)
    if (itemIdx >= 0 && itemIdx < items.length) {
      return { type: 'item', value: items[itemIdx]!.id }
    }
  }

  return { type: 'none' }
}

// ─── Hit test placed items on map ───────────────────────────────────────────

export function hitTestPlacedItems(
  wx: number, wy: number,
  offX: number, offY: number,
  placedItems: PlacedItem[]
): PlacedItem | null {
  for (const item of placedItems) {
    const hOff = Math.round(getNormalizedHeight(item.gx, item.gy) * 20)
    const { sx, sy: baseSy } = isoToScreen(item.gx, item.gy, offX, offY)
    const sy = baseSy - hOff
    if (Math.abs(wx - sx) < 16 && wy > sy - 28 && wy < sy + 4) {
      return item
    }
  }
  return null
}

// ─── Screen to grid conversion ──────────────────────────────────────────────

export function screenToGrid(
  wx: number, wy: number,
  offX: number, offY: number
): { gx: number; gy: number } {
  // Reverse isometric: screenX = (gx - gy) * TW/2 + offX
  //                    screenY = (gx + gy) * TH/2 + offY
  const rx = wx - offX
  const ry = wy - offY
  const gx = (rx / (TILE_W / 2) + ry / (TILE_H / 2)) / 2
  const gy = (ry / (TILE_H / 2) - rx / (TILE_W / 2)) / 2
  return { gx: Math.round(gx), gy: Math.round(gy) }
}

// ─── Color helpers ──────────────────────────────────────────────────────────

function lighten(hex: string): string {
  return adjustColor(hex, 30)
}

function darken(hex: string): string {
  return adjustColor(hex, -30)
}

function adjustColor(hex: string, amt: number): string {
  const h = hex.replace('#', '')
  const r = Math.max(0, Math.min(255, parseInt(h.substring(0, 2), 16) + amt))
  const g = Math.max(0, Math.min(255, parseInt(h.substring(2, 4), 16) + amt))
  const b = Math.max(0, Math.min(255, parseInt(h.substring(4, 6), 16) + amt))
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}
