// ─── Isometric Character System ─────────────────────────────────────────────
// Role-based pixel characters with walking + activity animations

import { px, txt, monoTxt } from './iso'

export type Role = 'geologist' | 'driller' | 'offsider' | 'coreTech' | 'fieldAssist' | 'cp' | 'cook'
export type Activity = 'idle' | 'working' | 'walking' | 'blocked'

export interface Character {
  id: string
  role: Role
  name: string
  hatColor: string
  vestColor: string

  // Position (screen coords — resolved from site zones)
  x: number
  y: number
  targetX: number
  targetY: number

  // State
  activity: Activity
  walkSpeed: number
  walkOffset: number  // animation phase offset
  taskLabel?: string
}

// ─── Role visuals ───────────────────────────────────────────────────────────

const ROLE_CONFIG: Record<Role, { hat: string; vest: string; label: string }> = {
  geologist:   { hat: '#29adff', vest: '#1e5f3a', label: 'GEO' },
  driller:     { hat: '#ffec27', vest: '#5f4a1a', label: 'DRL' },
  offsider:    { hat: '#ffa300', vest: '#5f4a1a', label: 'OFF' },
  coreTech:    { hat: '#fff1e8', vest: '#1e3a5f', label: 'TECH' },
  fieldAssist: { hat: '#00e436', vest: '#1e5f3a', label: 'FA' },
  cp:          { hat: '#ff004d', vest: '#3a1a5f', label: 'CP' },
  cook:        { hat: '#fff1e8', vest: '#fff1e8', label: 'COOK' },
}

// ─── Character factory ──────────────────────────────────────────────────────

export function createCharacter(
  id: string,
  role: Role,
  name: string,
  x: number, y: number
): Character {
  const cfg = ROLE_CONFIG[role]
  return {
    id,
    role,
    name,
    hatColor: cfg.hat,
    vestColor: cfg.vest,
    x, y,
    targetX: x,
    targetY: y,
    activity: 'idle',
    walkSpeed: 0.8 + Math.random() * 0.4,
    walkOffset: Math.random() * Math.PI * 2,
    taskLabel: undefined,
  }
}

// ─── Walking / movement ─────────────────────────────────────────────────────

export function updateCharacter(char: Character, _dt: number): void {
  const dx = char.targetX - char.x
  const dy = char.targetY - char.y
  const dist = Math.sqrt(dx * dx + dy * dy)

  if (dist > 2) {
    char.activity = 'walking'
    const speed = char.walkSpeed
    char.x += (dx / dist) * speed
    char.y += (dy / dist) * speed
  } else if (char.activity === 'walking') {
    char.activity = 'working'
  }
}

export function moveCharacterTo(char: Character, tx: number, ty: number): void {
  char.targetX = tx
  char.targetY = ty
}

// ─── Sprite drawing ────────────────────────────────────────────────────────

export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  char: Character,
  frame: number
) {
  const { x, y, activity, hatColor, vestColor, walkOffset } = char
  const f = frame + walkOffset * 10

  // Scale factor for visibility
  const S = 2

  // Walk bob / idle bob
  const isWalking = activity === 'walking'
  const bobY = isWalking
    ? Math.round(Math.abs(Math.sin(f * 0.3)) * -2) * S
    : Math.round(Math.sin(f * 0.08) * -1) * S
  const legSwing = isWalking ? Math.round(Math.sin(f * 0.3) * 2) * S : 0

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.2)'
  ctx.beginPath()
  ctx.ellipse(x, y + 2 * S, 8 * S, 3 * S, 0, 0, Math.PI * 2)
  ctx.fill()

  const ox = x - 6 * S  // offset so char is centred on x

  // Hard hat
  px(ctx, ox + 2 * S, y - 22 * S + bobY, 8 * S, 2 * S, hatColor)
  px(ctx, ox + 1 * S, y - 20 * S + bobY, 10 * S, 2 * S, hatColor)

  // Head
  px(ctx, ox + 2 * S, y - 18 * S + bobY, 8 * S, 6 * S, '#c2b280')

  // Eyes
  ctx.fillStyle = '#000'
  ctx.fillRect(ox + 3 * S, y - 16 * S + bobY, 1 * S, 2 * S)
  ctx.fillRect(ox + 8 * S, y - 16 * S + bobY, 1 * S, 2 * S)

  // Mouth
  if (activity === 'blocked') {
    // Zigzag worried mouth
    ctx.fillRect(ox + 3 * S, y - 13 * S + bobY, 1 * S, 1 * S)
    ctx.fillRect(ox + 4 * S, y - 14 * S + bobY, 1 * S, 1 * S)
    ctx.fillRect(ox + 5 * S, y - 13 * S + bobY, 1 * S, 1 * S)
    ctx.fillRect(ox + 6 * S, y - 14 * S + bobY, 1 * S, 1 * S)
    ctx.fillRect(ox + 7 * S, y - 13 * S + bobY, 1 * S, 1 * S)
  } else {
    // Neutral/smile
    ctx.fillRect(ox + 4 * S, y - 13 * S + bobY, 4 * S, 1 * S)
  }

  // Body (hi-vis vest)
  px(ctx, ox + 1 * S, y - 12 * S + bobY, 10 * S, 7 * S, vestColor)
  // Hi-vis stripes
  px(ctx, ox + 1 * S, y - 10 * S + bobY, 10 * S, 1 * S, '#ffec27')
  px(ctx, ox + 1 * S, y - 7 * S + bobY,  10 * S, 1 * S, '#ffec27')

  // Arms
  const armSwing = activity === 'working'
    ? Math.round(Math.sin(f * 0.2) * 2) * S
    : isWalking ? legSwing : 0

  px(ctx, ox - 1 * S,  y - 12 * S + bobY + armSwing, 2 * S, 5 * S, vestColor)
  px(ctx, ox + 11 * S, y - 12 * S + bobY - armSwing, 2 * S, 5 * S, vestColor)

  // Legs
  px(ctx, ox + 2 * S, y - 5 * S + bobY + legSwing,  3 * S, 4 * S, '#1e2d3d')
  px(ctx, ox + 7 * S, y - 5 * S + bobY - legSwing,  3 * S, 4 * S, '#1e2d3d')

  // Boots
  px(ctx, ox + 1 * S, y - 1 * S + bobY, 4 * S, 2 * S, '#111')
  px(ctx, ox + 7 * S, y - 1 * S + bobY, 4 * S, 2 * S, '#111')

  // ── Activity props ──────────────────────────────
  if (activity === 'working') {
    if (char.role === 'geologist' || char.role === 'cp') {
      // Clipboard
      px(ctx, ox - 3 * S, y - 11 * S + bobY, 4 * S, 6 * S, '#c2b280')
      px(ctx, ox - 2 * S, y - 10 * S + bobY, 2 * S, 1 * S, '#555')
      px(ctx, ox - 2 * S, y - 8 * S + bobY,  2 * S, 1 * S, '#555')
    } else if (char.role === 'driller') {
      // Drill control lever
      px(ctx, ox + 12 * S, y - 10 * S + bobY + armSwing, 1 * S, 8 * S, '#888')
    } else if (char.role === 'coreTech') {
      // Hand lens
      px(ctx, ox - 2 * S, y - 14 * S + bobY, 3 * S, 3 * S, '#888')
      px(ctx, ox - 1 * S, y - 13 * S + bobY, 1 * S, 1 * S, '#aad')
    } else if (char.role === 'fieldAssist') {
      // Carrying sample bag
      px(ctx, ox + 13 * S, y - 10 * S + bobY, 4 * S, 6 * S, '#c2b280')
      px(ctx, ox + 14 * S, y - 11 * S + bobY, 2 * S, 2 * S, '#888')
    } else if (char.role === 'cook') {
      // Ladle
      px(ctx, ox + 12 * S, y - 12 * S + bobY, 2 * S, 6 * S, '#888')
      px(ctx, ox + 11 * S, y - 13 * S + bobY, 4 * S, 2 * S, '#888')
    }
  }

  // ── Blocked indicator ─────────────────────────
  if (activity === 'blocked') {
    if (Math.floor(f / 30) % 2 === 0) {
      txt(ctx, '?', x - 2, y - 28 * S, '#ff004d', 10)
    }
    px(ctx, ox + 1 * S, y - 10 * S + bobY, 10 * S, 2 * S, vestColor) // arms crossed
  }

  // ── Name label ────────────────────────────────
  monoTxt(ctx, char.name, x - 16, y + 6 * S, '#5f574f', 11)
}

// ─── Speech bubble ──────────────────────────────────────────────────────────

export function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  text: string,
  color = '#fff1e8'
) {
  const w = text.length * 6 + 14
  const h = 16
  const bx = x - w / 2
  const by = y - h

  px(ctx, bx, by, w, h, '#111827')
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.strokeRect(bx, by, w, h)

  // Tail
  ctx.fillStyle = '#111827'
  ctx.beginPath()
  ctx.moveTo(x - 4, by + h)
  ctx.lineTo(x, by + h + 6)
  ctx.lineTo(x + 4, by + h)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x - 4, by + h)
  ctx.lineTo(x, by + h + 6)
  ctx.lineTo(x + 4, by + h)
  ctx.stroke()

  monoTxt(ctx, text, bx + 6, by + 12, color, 11)
}
