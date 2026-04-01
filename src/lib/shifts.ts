// ─── Shift & Resource Management Engine ─────────────────────────────────────
// Day/Night shift rotation, crew roster, equipment tracking, fatigue model
// Tied to real system clock (same as day/night cycle)

import { px, txt, monoTxt } from './iso'

// ─── Shift Types ────────────────────────────────────────────────────────────

export type ShiftType = 'day' | 'night'
export type RosterPattern = '2w-1w' | '8d-6d' | 'FIFO-2-1'  // roster rotation patterns

export interface CrewMember {
  id: string
  name: string
  role: 'driller' | 'offsider' | 'geologist' | 'coreTech' | 'fieldAssist' | 'cp' | 'cook' | 'supervisor'
  shift: ShiftType
  rosterPattern: RosterPattern
  daysOn: number          // days into current swing
  totalDays: number       // total swing length
  fatigueLevel: number    // 0-100 (0=fresh, 100=exhausted)
  onSite: boolean         // currently on site vs R&R
  qualified: string[]     // equipment they can operate
}

export interface Equipment {
  id: string
  name: string
  type: 'drill_rig' | 'ute' | 'water_truck' | 'loader' | 'light_tower' | 'genset' | 'core_saw'
  status: 'operational' | 'maintenance' | 'standby' | 'breakdown'
  assignedShift: ShiftType | 'both'
  hoursToday: number
  totalHours: number
  nextService: number     // hours until next scheduled service
  operator?: string       // crew member ID
}

export interface ShiftState {
  currentShift: ShiftType
  shiftStart: number      // hour (6 or 18)
  hoursRemaining: number
  shiftProgress: number   // 0-1
  isChangeover: boolean   // true during 30min changeover window
  dayCrewCount: number
  nightCrewCount: number
}

// ─── Crew Roster ────────────────────────────────────────────────────────────
// Realistic Kalgoorlie gold exploration crew

export const CREW: CrewMember[] = [
  // DAY SHIFT ─ A Crew
  { id: 'D-DRL1', name: 'Mick T.',     role: 'driller',     shift: 'day',   rosterPattern: '2w-1w', daysOn: 8,  totalDays: 14, fatigueLevel: 42, onSite: true,  qualified: ['drill_rig', 'ute'] },
  { id: 'D-OFF1', name: 'Jake R.',     role: 'offsider',    shift: 'day',   rosterPattern: '2w-1w', daysOn: 8,  totalDays: 14, fatigueLevel: 38, onSite: true,  qualified: ['drill_rig', 'water_truck'] },
  { id: 'D-GEO1', name: 'Dr. Sarah L.', role: 'geologist',  shift: 'day',   rosterPattern: '2w-1w', daysOn: 10, totalDays: 14, fatigueLevel: 55, onSite: true,  qualified: ['ute'] },
  { id: 'D-GEO2', name: 'Tom W.',      role: 'geologist',   shift: 'day',   rosterPattern: '2w-1w', daysOn: 10, totalDays: 14, fatigueLevel: 48, onSite: true,  qualified: ['ute'] },
  { id: 'D-CT1',  name: 'Lisa M.',     role: 'coreTech',    shift: 'day',   rosterPattern: '2w-1w', daysOn: 6,  totalDays: 14, fatigueLevel: 28, onSite: true,  qualified: ['core_saw'] },
  { id: 'D-FA1',  name: 'Ben K.',      role: 'fieldAssist', shift: 'day',   rosterPattern: '8d-6d', daysOn: 5,  totalDays: 8,  fatigueLevel: 35, onSite: true,  qualified: ['ute', 'loader'] },
  { id: 'D-SUP1', name: 'Greg H.',     role: 'supervisor',  shift: 'day',   rosterPattern: '2w-1w', daysOn: 12, totalDays: 14, fatigueLevel: 62, onSite: true,  qualified: ['ute'] },

  // NIGHT SHIFT ─ B Crew
  { id: 'N-DRL1', name: 'Dave P.',     role: 'driller',     shift: 'night', rosterPattern: '2w-1w', daysOn: 4,  totalDays: 14, fatigueLevel: 22, onSite: true,  qualified: ['drill_rig', 'ute'] },
  { id: 'N-OFF1', name: 'Chris B.',    role: 'offsider',    shift: 'night', rosterPattern: '2w-1w', daysOn: 4,  totalDays: 14, fatigueLevel: 18, onSite: true,  qualified: ['drill_rig', 'water_truck'] },
  { id: 'N-GEO1', name: 'Amy C.',      role: 'geologist',   shift: 'night', rosterPattern: '2w-1w', daysOn: 4,  totalDays: 14, fatigueLevel: 20, onSite: true,  qualified: ['ute'] },
  { id: 'N-FA1',  name: 'Sam D.',      role: 'fieldAssist', shift: 'night', rosterPattern: '8d-6d', daysOn: 3,  totalDays: 8,  fatigueLevel: 15, onSite: true,  qualified: ['ute', 'loader'] },

  // SUPPORT (both shifts)
  { id: 'S-CP1',  name: 'Karen J.',    role: 'cp',          shift: 'day',   rosterPattern: 'FIFO-2-1', daysOn: 9,  totalDays: 14, fatigueLevel: 45, onSite: true,  qualified: ['ute'] },
  { id: 'S-CK1',  name: 'Cookie',      role: 'cook',        shift: 'day',   rosterPattern: '2w-1w', daysOn: 11, totalDays: 14, fatigueLevel: 50, onSite: true,  qualified: [] },

  // R&R (off site)
  { id: 'R-DRL2', name: 'Steve M.',    role: 'driller',     shift: 'day',   rosterPattern: '2w-1w', daysOn: 0,  totalDays: 14, fatigueLevel: 0,  onSite: false, qualified: ['drill_rig', 'ute'] },
  { id: 'R-GEO3', name: 'Phil N.',     role: 'geologist',   shift: 'night', rosterPattern: '2w-1w', daysOn: 0,  totalDays: 14, fatigueLevel: 0,  onSite: false, qualified: ['ute'] },
]

// ─── Equipment Fleet ────────────────────────────────────────────────────────

export const EQUIPMENT: Equipment[] = [
  { id: 'RIG-01',  name: 'RC Rig #1 (Schramm T685)',   type: 'drill_rig',   status: 'operational',  assignedShift: 'both', hoursToday: 9.5,  totalHours: 2840, nextService: 160, operator: 'D-DRL1' },
  { id: 'UTE-01',  name: 'Geo Ute (Hilux)',             type: 'ute',         status: 'operational',  assignedShift: 'day',  hoursToday: 6.0,  totalHours: 45200, nextService: 800 },
  { id: 'UTE-02',  name: 'Site Ute (Landcruiser)',      type: 'ute',         status: 'operational',  assignedShift: 'both', hoursToday: 8.2,  totalHours: 62000, nextService: 350 },
  { id: 'UTE-03',  name: 'Supervisor Ute (Hilux)',      type: 'ute',         status: 'maintenance',  assignedShift: 'day',  hoursToday: 0,    totalHours: 38000, nextService: 0 },
  { id: 'WT-01',   name: 'Water Cart (8000L)',          type: 'water_truck', status: 'operational',  assignedShift: 'both', hoursToday: 7.0,  totalHours: 5100,  nextService: 250, operator: 'D-OFF1' },
  { id: 'LDR-01',  name: 'Bobcat S570',                type: 'loader',      status: 'standby',      assignedShift: 'day',  hoursToday: 0,    totalHours: 3200,  nextService: 400 },
  { id: 'LT-01',   name: 'Light Tower A',              type: 'light_tower', status: 'operational',  assignedShift: 'night', hoursToday: 0,   totalHours: 1800,  nextService: 200 },
  { id: 'LT-02',   name: 'Light Tower B',              type: 'light_tower', status: 'operational',  assignedShift: 'night', hoursToday: 0,   totalHours: 2100,  nextService: 150 },
  { id: 'GEN-01',  name: 'Generator (125kVA)',         type: 'genset',      status: 'operational',  assignedShift: 'both', hoursToday: 22,   totalHours: 8400,  nextService: 100 },
  { id: 'SAW-01',  name: 'Core Saw (Almonte)',         type: 'core_saw',    status: 'operational',  assignedShift: 'day',  hoursToday: 4.5,  totalHours: 1200,  nextService: 80, operator: 'D-CT1' },
]

// ─── Shift State Calculator ────────────────────────────────────────────────

export function getShiftState(date?: Date): ShiftState {
  const d = date ?? new Date()
  const hour = d.getHours() + d.getMinutes() / 60

  // Day shift: 06:00 – 18:00
  // Night shift: 18:00 – 06:00
  const isDayShift = hour >= 6 && hour < 18
  const currentShift: ShiftType = isDayShift ? 'day' : 'night'
  const shiftStart = isDayShift ? 6 : 18

  // Hours into current shift
  let hoursIn: number
  if (isDayShift) {
    hoursIn = hour - 6
  } else {
    hoursIn = hour >= 18 ? hour - 18 : hour + 6
  }

  const hoursRemaining = 12 - hoursIn
  const shiftProgress = hoursIn / 12

  // Changeover window: 30 min before/after shift change (5:30-6:30 and 17:30-18:30)
  const isChangeover = (hour >= 5.5 && hour < 6.5) || (hour >= 17.5 && hour < 18.5)

  const dayCrewCount = CREW.filter(c => c.shift === 'day' && c.onSite).length
  const nightCrewCount = CREW.filter(c => c.shift === 'night' && c.onSite).length

  return {
    currentShift,
    shiftStart,
    hoursRemaining,
    shiftProgress,
    isChangeover,
    dayCrewCount,
    nightCrewCount,
  }
}

// ─── Active crew for current shift ──────────────────────────────────────────

export function getActiveCrew(shift: ShiftType): CrewMember[] {
  return CREW.filter(c => {
    if (!c.onSite) return false
    if (c.shift === shift) return true
    // Support roles (cook, cp, supervisor) work day shift but are "available"
    if (c.role === 'cook' || c.role === 'cp') return true
    return false
  })
}

export function getActiveEquipment(shift: ShiftType): Equipment[] {
  return EQUIPMENT.filter(e => {
    if (e.status === 'breakdown' || e.status === 'maintenance') return false
    if (e.assignedShift === 'both') return true
    return e.assignedShift === shift
  })
}

// ─── Fatigue model ──────────────────────────────────────────────────────────
// Fatigue increases with days on site, higher during night shift

export function getFatigueColor(level: number): string {
  if (level < 30) return '#00e436'    // fresh
  if (level < 50) return '#ffec27'    // moderate
  if (level < 70) return '#ffa300'    // tired
  return '#ff004d'                     // exhausted — needs R&R
}

export function getFatigueLabel(level: number): string {
  if (level < 30) return 'Fresh'
  if (level < 50) return 'OK'
  if (level < 70) return 'Tired'
  return 'Fatigued!'
}

// ─── Utilization metrics ────────────────────────────────────────────────────

export function getDrillUtilization(): {
  planned: number    // hours planned today
  actual: number     // hours actually drilled
  downtime: number   // hours lost
  utilPct: number    // percentage
} {
  const rig = EQUIPMENT.find(e => e.type === 'drill_rig')
  const planned = 20  // 20 hours/day target (allowing for servicing)
  const actual = rig?.hoursToday ?? 0
  const downtime = planned - actual
  return {
    planned,
    actual,
    downtime: Math.max(0, downtime),
    utilPct: Math.round((actual / planned) * 100),
  }
}

// ─── Resource allocation warnings ───────────────────────────────────────────

export interface ResourceAlert {
  severity: 'info' | 'warning' | 'critical'
  message: string
  icon: string
}

export function getResourceAlerts(): ResourceAlert[] {
  const alerts: ResourceAlert[] = []

  // Crew fatigue warnings
  const fatigued = CREW.filter(c => c.onSite && c.fatigueLevel >= 60)
  if (fatigued.length > 0) {
    alerts.push({
      severity: 'warning',
      message: `${fatigued.length} crew member${fatigued.length > 1 ? 's' : ''} fatigued (>60%)`,
      icon: '⚠',
    })
  }

  // Crew nearing end of swing
  const endOfSwing = CREW.filter(c => c.onSite && c.totalDays - c.daysOn <= 2)
  if (endOfSwing.length > 0) {
    alerts.push({
      severity: 'info',
      message: `${endOfSwing.length} crew due for R&R in ≤2 days`,
      icon: '✈',
    })
  }

  // Equipment maintenance due
  const serviceDue = EQUIPMENT.filter(e => e.nextService <= 50 && e.status === 'operational')
  if (serviceDue.length > 0) {
    alerts.push({
      severity: 'warning',
      message: `${serviceDue.length} equipment due service soon`,
      icon: '🔧',
    })
  }

  // Equipment breakdown
  const broken = EQUIPMENT.filter(e => e.status === 'breakdown')
  if (broken.length > 0) {
    alerts.push({
      severity: 'critical',
      message: `${broken.length} equipment breakdown!`,
      icon: '🚨',
    })
  }

  // Equipment in maintenance
  const inMaint = EQUIPMENT.filter(e => e.status === 'maintenance')
  if (inMaint.length > 0) {
    alerts.push({
      severity: 'info',
      message: `${inMaint.length} equipment in maintenance`,
      icon: '🔧',
    })
  }

  // R&R crew (understaffed check)
  const offSite = CREW.filter(c => !c.onSite).length
  if (offSite > 0) {
    alerts.push({
      severity: 'info',
      message: `${offSite} crew on R&R`,
      icon: '🏠',
    })
  }

  return alerts
}

// ─── Shift HUD Renderer ────────────────────────────────────────────────────

export function drawShiftHUD(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  shiftState: ShiftState,
  frame: number
) {
  const panelW = 200
  const panelH = 140
  const activeCrew = getActiveCrew(shiftState.currentShift)
  const activeEquip = getActiveEquipment(shiftState.currentShift)
  const drillUtil = getDrillUtilization()
  const alerts = getResourceAlerts()

  // Background
  ctx.fillStyle = 'rgba(6,8,15,0.92)'
  ctx.fillRect(x, y, panelW, panelH)
  ctx.strokeStyle = shiftState.currentShift === 'day' ? '#ffa300' : '#29adff'
  ctx.lineWidth = 1
  ctx.strokeRect(x, y, panelW, panelH)

  // Accent bar
  px(ctx, x, y, 3, panelH, shiftState.currentShift === 'day' ? '#ffa300' : '#29adff')

  // ── Shift header ──
  const shiftIcon = shiftState.currentShift === 'day' ? '☀' : '☾'
  const shiftLabel = shiftState.currentShift === 'day' ? 'DAY SHIFT' : 'NIGHT SHIFT'
  txt(ctx, `${shiftIcon} ${shiftLabel}`, x + 8, y + 12, shiftState.currentShift === 'day' ? '#ffa300' : '#29adff', 6)

  // Changeover indicator
  if (shiftState.isChangeover) {
    const blink = frame % 30 < 20
    if (blink) {
      txt(ctx, 'CHANGEOVER', x + panelW - 72, y + 12, '#ff004d', 6)
    }
  }

  // Shift progress bar
  const barX = x + 8
  const barY = y + 18
  const barW = panelW - 16
  ctx.fillStyle = '#111'
  ctx.fillRect(barX, barY, barW, 4)
  ctx.fillStyle = shiftState.currentShift === 'day' ? '#ffa300' : '#29adff'
  ctx.fillRect(barX, barY, Math.floor(barW * shiftState.shiftProgress), 4)
  ctx.strokeStyle = '#333'
  ctx.lineWidth = 0.5
  ctx.strokeRect(barX, barY, barW, 4)

  // Hours remaining
  const hrs = Math.floor(shiftState.hoursRemaining)
  const mins = Math.round((shiftState.hoursRemaining - hrs) * 60)
  monoTxt(ctx, `${hrs}h ${mins}m remaining`, barX + barW - 80, barY + 12, '#5f574f', 9)

  // ── Crew on duty ──
  const crewY = y + 36
  txt(ctx, 'CREW ON DUTY', x + 8, crewY + 8, '#83769c', 5)

  // Crew count by role
  const roles = ['driller', 'offsider', 'geologist', 'coreTech', 'fieldAssist', 'supervisor', 'cp', 'cook'] as const
  const roleIcons: Record<string, string> = {
    driller: '⛏', offsider: '⛏', geologist: '🔬', coreTech: '🧪',
    fieldAssist: '🚙', supervisor: '👷', cp: '📊', cook: '🍳',
  }
  const roleColors: Record<string, string> = {
    driller: '#ffa300', offsider: '#ffa300', geologist: '#29adff', coreTech: '#00e436',
    fieldAssist: '#ffec27', supervisor: '#ff77a8', cp: '#83769c', cook: '#ffa300',
  }

  let cx = x + 8
  const cy = crewY + 14
  roles.forEach(role => {
    const count = activeCrew.filter(c => c.role === role).length
    if (count === 0) return
    const icon = roleIcons[role] ?? '•'
    const color = roleColors[role] ?? '#aaa'
    monoTxt(ctx, `${icon}${count}`, cx, cy + 8, color, 9)
    cx += 22
  })

  // Total crew
  monoTxt(ctx, `= ${activeCrew.length}`, cx + 2, cy + 8, '#fff', 9)

  // ── Fatigue overview ──
  const fatY = crewY + 30
  txt(ctx, 'FATIGUE', x + 8, fatY + 8, '#83769c', 5)

  // Mini fatigue bars for each crew member
  const onSiteCrew = CREW.filter(c => c.onSite)
  const fbW = Math.min((panelW - 20) / onSiteCrew.length, 12)
  onSiteCrew.forEach((c, i) => {
    const fx = x + 8 + i * (fbW + 1)
    const fy = fatY + 12
    const fh = 14
    // Background
    ctx.fillStyle = '#111'
    ctx.fillRect(fx, fy, fbW - 1, fh)
    // Fill
    const fillH = Math.round((c.fatigueLevel / 100) * fh)
    ctx.fillStyle = getFatigueColor(c.fatigueLevel)
    ctx.fillRect(fx, fy + fh - fillH, fbW - 1, fillH)
    // Shift indicator dot
    ctx.fillStyle = c.shift === 'day' ? '#ffa300' : '#29adff'
    ctx.fillRect(fx, fy + fh + 1, fbW - 1, 1)
  })

  // ── Equipment ──
  const eqY = fatY + 36
  txt(ctx, 'EQUIPMENT', x + 8, eqY + 8, '#83769c', 5)

  const eqCounts = {
    operational: EQUIPMENT.filter(e => e.status === 'operational').length,
    maintenance: EQUIPMENT.filter(e => e.status === 'maintenance').length,
    standby: EQUIPMENT.filter(e => e.status === 'standby').length,
    breakdown: EQUIPMENT.filter(e => e.status === 'breakdown').length,
  }
  let ecx = x + 8
  const ecy = eqY + 12

  px(ctx, ecx, ecy, 6, 6, '#00e436')
  monoTxt(ctx, `${eqCounts.operational}`, ecx + 8, ecy + 6, '#aaa', 9)
  ecx += 22

  if (eqCounts.maintenance > 0) {
    px(ctx, ecx, ecy, 6, 6, '#ffa300')
    monoTxt(ctx, `${eqCounts.maintenance}`, ecx + 8, ecy + 6, '#aaa', 9)
    ecx += 22
  }

  if (eqCounts.standby > 0) {
    px(ctx, ecx, ecy, 6, 6, '#5f574f')
    monoTxt(ctx, `${eqCounts.standby}`, ecx + 8, ecy + 6, '#aaa', 9)
    ecx += 22
  }

  if (eqCounts.breakdown > 0) {
    px(ctx, ecx, ecy, 6, 6, '#ff004d')
    monoTxt(ctx, `${eqCounts.breakdown}`, ecx + 8, ecy + 6, '#aaa', 9)
  }

  // ── Drill utilization ──
  monoTxt(ctx, `Rig: ${drillUtil.utilPct}%`, x + panelW - 60, ecy + 6, drillUtil.utilPct >= 80 ? '#00e436' : '#ffec27', 9)

  // ── Alerts ──
  if (alerts.length > 0) {
    const alertY = eqY + 24
    const topAlert = alerts[0]!
    const alertColor = topAlert.severity === 'critical' ? '#ff004d'
      : topAlert.severity === 'warning' ? '#ffa300' : '#29adff'
    const blink = topAlert.severity === 'critical' ? frame % 30 < 20 : true
    if (blink) {
      monoTxt(ctx, `${topAlert.icon} ${topAlert.message}`, x + 8, alertY + 8, alertColor, 8)
    }
    if (alerts.length > 1) {
      monoTxt(ctx, `+${alerts.length - 1} more`, x + panelW - 45, alertY + 8, '#5f574f', 8)
    }
  }
}

// ─── Crew list panel (expanded view) ────────────────────────────────────────

export function drawCrewRoster(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  shiftState: ShiftState
) {
  const panelW = 190
  const onSite = CREW.filter(c => c.onSite).sort((a, b) => {
    if (a.shift !== b.shift) return a.shift === shiftState.currentShift ? -1 : 1
    return a.role.localeCompare(b.role)
  })
  const panelH = 18 + onSite.length * 12 + 16

  ctx.fillStyle = 'rgba(6,8,15,0.92)'
  ctx.fillRect(x, y, panelW, panelH)
  ctx.strokeStyle = '#1e2d3d'
  ctx.lineWidth = 1
  ctx.strokeRect(x, y, panelW, panelH)

  txt(ctx, '👷 CREW ROSTER', x + 6, y + 12, '#ffa300', 6)

  onSite.forEach((c, i) => {
    const cy = y + 20 + i * 12
    const isActive = c.shift === shiftState.currentShift
    const alpha = isActive ? 1.0 : 0.4

    // Shift dot
    ctx.globalAlpha = alpha
    px(ctx, x + 6, cy, 4, 4, c.shift === 'day' ? '#ffa300' : '#29adff')

    // Name + role
    monoTxt(ctx, c.name, x + 14, cy + 4, isActive ? '#ddd' : '#555', 9)
    monoTxt(ctx, c.role.slice(0, 6), x + 90, cy + 4, isActive ? '#83769c' : '#333', 8)

    // Fatigue bar
    const fbW = 30
    const fbX = x + 130
    ctx.fillStyle = '#111'
    ctx.fillRect(fbX, cy, fbW, 4)
    ctx.fillStyle = getFatigueColor(c.fatigueLevel)
    ctx.fillRect(fbX, cy, Math.round(fbW * c.fatigueLevel / 100), 4)

    // Days on
    monoTxt(ctx, `${c.daysOn}/${c.totalDays}`, x + 164, cy + 4, '#5f574f', 7)
    ctx.globalAlpha = 1
  })

  // R&R count
  const offSite = CREW.filter(c => !c.onSite).length
  if (offSite > 0) {
    monoTxt(ctx, `${offSite} on R&R`, x + 6, y + panelH - 6, '#5f574f', 8)
  }
}
