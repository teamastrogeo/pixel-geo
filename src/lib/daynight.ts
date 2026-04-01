// ─── Day/Night Cycle Engine ─────────────────────────────────────────────────
// Uses real system clock → sky, lighting, sun/moon position, ambient overlays

import { px, txt, monoTxt } from './iso'

// ─── Time-of-day phases ─────────────────────────────────────────────────────

export interface TimeState {
  hour: number          // 0–23.99 (fractional)
  phase: 'night' | 'dawn' | 'sunrise' | 'morning' | 'day' | 'afternoon' | 'sunset' | 'dusk'
  sunAngle: number      // 0 = horizon left, 0.5 = zenith, 1 = horizon right
  sunY: number          // 0 = top of sky, 1 = horizon
  brightness: number    // 0 = full dark, 1 = full bright
  skyColors: string[]   // gradient bands top → bottom
  ambientColor: string  // overlay tint for the scene
  starAlpha: number     // 0–1
  shadowDir: number     // -1 to 1 (shadow direction based on sun)
  shadowAlpha: number   // 0–0.4
}

export function getTimeState(date?: Date): TimeState {
  const d = date ?? new Date()
  const hour = d.getHours() + d.getMinutes() / 60

  // Phase boundaries (approximate Australian outback)
  // 5:00  dawn
  // 6:00  sunrise
  // 7:00  morning
  // 10:00 day
  // 15:00 afternoon
  // 17:30 sunset
  // 18:30 dusk
  // 19:30 night

  let phase: TimeState['phase']
  let brightness: number
  let skyColors: string[]
  let ambientColor: string
  let starAlpha: number
  let sunAngle: number
  let sunY: number

  if (hour < 5) {
    // ── Deep night ──
    phase = 'night'
    brightness = 0.08
    starAlpha = 1
    skyColors = ['#020408', '#040810', '#060c14', '#080e18']
    ambientColor = 'rgba(0,5,20,0.55)'
    sunAngle = -1
    sunY = 1
  } else if (hour < 6) {
    // ── Dawn ── (5:00–6:00)
    const t = (hour - 5) / 1
    phase = 'dawn'
    brightness = 0.08 + t * 0.15
    starAlpha = 1 - t * 0.7
    skyColors = [
      lerpColor('#020408', '#0a0e1e', t),
      lerpColor('#040810', '#141828', t),
      lerpColor('#060c14', '#2a1a2a', t),
      lerpColor('#080e18', '#4a2030', t),
    ]
    ambientColor = `rgba(10,5,30,${0.55 - t * 0.15})`
    sunAngle = t * 0.05
    sunY = 1 - t * 0.1
  } else if (hour < 7) {
    // ── Sunrise ── (6:00–7:00) — golden hour
    const t = (hour - 6) / 1
    phase = 'sunrise'
    brightness = 0.23 + t * 0.35
    starAlpha = Math.max(0, 0.3 - t * 0.4)
    skyColors = [
      lerpColor('#0a0e1e', '#1a2848', t),
      lerpColor('#141828', '#3a4a78', t),
      lerpColor('#2a1a2a', '#ff8844', t),
      lerpColor('#4a2030', '#ffcc66', t),
    ]
    ambientColor = `rgba(255,140,40,${0.08 + t * 0.06})`
    sunAngle = 0.05 + t * 0.15
    sunY = 0.9 - t * 0.35
  } else if (hour < 10) {
    // ── Morning ── (7:00–10:00)
    const t = (hour - 7) / 3
    phase = 'morning'
    brightness = 0.58 + t * 0.32
    starAlpha = 0
    skyColors = [
      lerpColor('#1a2848', '#2a4878', t),
      lerpColor('#3a4a78', '#5a8ac8', t),
      lerpColor('#ff8844', '#88bbdd', t),
      lerpColor('#ffcc66', '#aaddee', t),
    ]
    ambientColor = `rgba(255,220,180,${0.04 - t * 0.03})`
    sunAngle = 0.2 + t * 0.2
    sunY = 0.55 - t * 0.35
  } else if (hour < 15) {
    // ── Full day ── (10:00–15:00)
    const t = (hour - 10) / 5
    phase = 'day'
    brightness = 0.9 + t * 0.1
    starAlpha = 0
    skyColors = ['#2a4878', '#4a7ab8', '#6aaade', '#8ac8ee']
    ambientColor = 'rgba(255,255,240,0.01)'
    sunAngle = 0.4 + t * 0.2
    sunY = 0.15 + Math.abs(t - 0.5) * 0.1  // slight arc
  } else if (hour < 17.5) {
    // ── Afternoon ── (15:00–17:30)
    const t = (hour - 15) / 2.5
    phase = 'afternoon'
    brightness = 1 - t * 0.2
    starAlpha = 0
    skyColors = [
      lerpColor('#2a4878', '#2a3858', t),
      lerpColor('#4a7ab8', '#5a6a98', t),
      lerpColor('#6aaade', '#cc8844', t),
      lerpColor('#8ac8ee', '#eebb66', t),
    ]
    ambientColor = `rgba(255,160,60,${t * 0.06})`
    sunAngle = 0.6 + t * 0.2
    sunY = 0.2 + t * 0.35
  } else if (hour < 18.5) {
    // ── Sunset ── (17:30–18:30) — golden hour
    const t = (hour - 17.5) / 1
    phase = 'sunset'
    brightness = 0.8 - t * 0.4
    starAlpha = t * 0.3
    skyColors = [
      lerpColor('#2a3858', '#141828', t),
      lerpColor('#5a6a98', '#3a2a40', t),
      lerpColor('#cc8844', '#cc4422', t),
      lerpColor('#eebb66', '#ff6633', t),
    ]
    ambientColor = `rgba(255,100,30,${0.1 - t * 0.04})`
    sunAngle = 0.8 + t * 0.15
    sunY = 0.55 + t * 0.35
  } else if (hour < 19.5) {
    // ── Dusk ── (18:30–19:30)
    const t = (hour - 18.5) / 1
    phase = 'dusk'
    brightness = 0.4 - t * 0.28
    starAlpha = 0.3 + t * 0.5
    skyColors = [
      lerpColor('#141828', '#080e18', t),
      lerpColor('#3a2a40', '#0a0e1e', t),
      lerpColor('#cc4422', '#2a1020', t),
      lerpColor('#ff6633', '#1a0818', t),
    ]
    ambientColor = `rgba(10,5,30,${0.2 + t * 0.3})`
    sunAngle = -1
    sunY = 1
  } else {
    // ── Night ── (19:30–5:00)
    phase = 'night'
    brightness = 0.08
    starAlpha = 1
    skyColors = ['#020408', '#040810', '#060c14', '#080e18']
    ambientColor = 'rgba(0,5,20,0.55)'
    sunAngle = -1
    sunY = 1
  }

  // Shadow direction from sun angle
  const shadowDir = sunAngle < 0 ? 0 : (sunAngle - 0.5) * 2
  const shadowAlpha = brightness > 0.3 ? Math.min(0.35, brightness * 0.3) : 0

  return { hour, phase, sunAngle, sunY, brightness, skyColors, ambientColor, starAlpha, shadowDir, shadowAlpha }
}

// ─── Color interpolation ────────────────────────────────────────────────────

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  return [
    parseInt(h.substring(0, 2), 16),
    parseInt(h.substring(2, 4), 16),
    parseInt(h.substring(4, 6), 16),
  ]
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
}

function lerpColor(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a)
  const [br, bg, bb] = hexToRgb(b)
  return rgbToHex(
    ar + (br - ar) * t,
    ag + (bg - ag) * t,
    ab + (bb - ab) * t,
  )
}

// ─── Sky Renderer ───────────────────────────────────────────────────────────

export function drawDayNightSky(
  ctx: CanvasRenderingContext2D,
  W: number, H: number,
  time: TimeState,
  frame: number
) {
  const skyH = H * 0.38

  // Sky gradient bands
  const bandH = skyH / time.skyColors.length
  time.skyColors.forEach((color, i) => {
    px(ctx, 0, i * bandH, W, bandH + 1, color)
  })

  // Fill below sky bands with the darkest sky color so no black seam shows
  const bottomColor = time.skyColors[time.skyColors.length - 1] ?? '#080e18'
  px(ctx, 0, skyH, W, H - skyH, bottomColor)

  // ── Stars ──────────────────────────────────────
  if (time.starAlpha > 0.02) {
    const stars = [
      [0.03,0.02],[0.08,0.04],[0.14,0.01],[0.21,0.05],[0.28,0.02],
      [0.35,0.06],[0.42,0.01],[0.49,0.04],[0.56,0.02],[0.63,0.05],
      [0.70,0.03],[0.77,0.01],[0.84,0.04],[0.91,0.06],[0.96,0.02],
      [0.05,0.09],[0.18,0.07],[0.32,0.10],[0.46,0.08],[0.59,0.11],
      [0.72,0.09],[0.85,0.07],[0.10,0.13],[0.40,0.14],[0.68,0.12],
      [0.25,0.15],[0.55,0.16],[0.82,0.13],[0.12,0.18],[0.38,0.19],
    ]
    stars.forEach(([fx, fy], i) => {
      const twinkle = Math.sin(frame * 0.03 + i * 2.3) * 0.3 + 0.7
      const alpha = time.starAlpha * twinkle
      if (alpha < 0.05) return
      const size = (i % 5 === 0) ? 3 : 2  // some bigger stars
      ctx.fillStyle = `rgba(255,241,232,${alpha})`
      ctx.fillRect(
        Math.round((fx ?? 0) * W),
        Math.round((fy ?? 0) * skyH),
        size, size
      )
    })
  }

  // ── Moon (visible at night/dusk/dawn) ──────────
  if (time.starAlpha > 0.1) {
    const moonX = W * 0.85
    const moonY = skyH * 0.15
    const moonAlpha = Math.min(1, time.starAlpha * 1.2)

    // Moon glow
    ctx.fillStyle = `rgba(200,210,255,${moonAlpha * 0.04})`
    ctx.beginPath()
    ctx.arc(moonX + 8, moonY + 8, 30, 0, Math.PI * 2)
    ctx.fill()

    // Moon body
    ctx.fillStyle = `rgba(255,241,232,${moonAlpha})`
    ctx.beginPath()
    ctx.arc(moonX + 8, moonY + 8, 10, 0, Math.PI * 2)
    ctx.fill()

    // Crescent shadow
    ctx.fillStyle = time.skyColors[0] ?? '#020408'
    ctx.beginPath()
    ctx.arc(moonX + 13, moonY + 7, 8, 0, Math.PI * 2)
    ctx.fill()
  }

  // ── Sun (visible during day phases) ────────────
  if (time.sunAngle >= 0 && time.sunY < 0.95) {
    const sunX = W * (0.1 + time.sunAngle * 0.8)
    const sunScreenY = skyH * time.sunY

    // Sun glow (larger during golden hour)
    const isGolden = time.phase === 'sunrise' || time.phase === 'sunset'
    const glowSize = isGolden ? 50 : 30
    const glowColor = isGolden ? 'rgba(255,180,60,' : 'rgba(255,240,200,'

    const sunGrad = ctx.createRadialGradient(sunX, sunScreenY, 0, sunX, sunScreenY, glowSize)
    sunGrad.addColorStop(0, glowColor + '0.3)')
    sunGrad.addColorStop(0.4, glowColor + '0.1)')
    sunGrad.addColorStop(1, glowColor + '0)')
    ctx.fillStyle = sunGrad
    ctx.fillRect(sunX - glowSize, sunScreenY - glowSize, glowSize * 2, glowSize * 2)

    // Sun disc
    const sunSize = isGolden ? 8 : 6
    const sunColor = isGolden ? '#ffaa33' : '#ffffcc'
    ctx.fillStyle = sunColor
    ctx.beginPath()
    ctx.arc(sunX, sunScreenY, sunSize, 0, Math.PI * 2)
    ctx.fill()

    // Sun rays (subtle)
    if (time.phase === 'sunrise' || time.phase === 'sunset') {
      ctx.strokeStyle = `rgba(255,180,80,0.15)`
      ctx.lineWidth = 1
      for (let r = 0; r < 8; r++) {
        const angle = (r / 8) * Math.PI * 2 + frame * 0.005
        ctx.beginPath()
        ctx.moveTo(sunX + Math.cos(angle) * 12, sunScreenY + Math.sin(angle) * 12)
        ctx.lineTo(sunX + Math.cos(angle) * 28, sunScreenY + Math.sin(angle) * 28)
        ctx.stroke()
      }
    }
  }

  // ── Horizon glow ──────────────────────────────
  const hrzColor = time.phase === 'sunrise' ? 'rgba(255,140,40,0.08)'
    : time.phase === 'sunset' ? 'rgba(255,80,20,0.10)'
    : time.phase === 'morning' || time.phase === 'afternoon' ? 'rgba(200,180,140,0.03)'
    : 'rgba(20,10,30,0.02)'
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = hrzColor
    ctx.fillRect(0, Math.round(skyH) - 10 + i * 3, W, 3)
  }

  // ── Distant hills ─────────────────────────────
  const hillColor = time.brightness > 0.5
    ? lerpColor('#2a3020', '#4a5840', time.brightness - 0.5)
    : lerpColor('#060a10', '#1a2018', time.brightness * 2)
  ctx.fillStyle = hillColor
  ctx.beginPath()
  ctx.moveTo(0, skyH + 8)
  for (let x = 0; x <= W; x += 30) {
    const hh = Math.sin(x * 0.007) * 14 + Math.sin(x * 0.003 + 1.5) * 8
    ctx.lineTo(x, skyH + 8 - hh)
  }
  ctx.lineTo(W, skyH + 30)
  ctx.lineTo(0, skyH + 30)
  ctx.closePath()
  ctx.fill()
}

// ─── Scene ambient overlay ──────────────────────────────────────────────────

export function drawAmbientOverlay(
  ctx: CanvasRenderingContext2D,
  W: number, H: number,
  time: TimeState
) {
  // Full-scene tint
  ctx.fillStyle = time.ambientColor
  ctx.fillRect(0, 0, W, H)
}

// ─── Time display ───────────────────────────────────────────────────────────

export function drawTimeHUD(
  ctx: CanvasRenderingContext2D,
  W: number, H: number,
  time: TimeState
) {
  const d = new Date()
  const hh = d.getHours().toString().padStart(2, '0')
  const mm = d.getMinutes().toString().padStart(2, '0')
  const ss = d.getSeconds().toString().padStart(2, '0')

  const phaseLabel = time.phase.toUpperCase()
  const phaseColor =
    time.phase === 'night' || time.phase === 'dusk' ? '#5f574f'
    : time.phase === 'dawn' || time.phase === 'sunrise' ? '#ffa300'
    : time.phase === 'sunset' ? '#ff6633'
    : '#ffec27'

  // Time display (top-right, below HUD bar)
  const bx = W - 155
  const by = 58
  ctx.fillStyle = 'rgba(6,8,15,0.8)'
  ctx.fillRect(bx, by, 150, 28)
  ctx.strokeStyle = '#1e2d3d'
  ctx.lineWidth = 1
  ctx.strokeRect(bx, by, 150, 28)

  // Clock icon
  txt(ctx, '⏱', bx + 4, by + 14, '#5f574f', 7)

  // Time
  txt(ctx, `${hh}:${mm}:${ss}`, bx + 20, by + 14, '#fff1e8', 8)

  // Phase label
  monoTxt(ctx, phaseLabel, bx + 88, by + 22, phaseColor, 12)

  // Sun/moon icon
  const icon = (time.phase === 'night' || time.phase === 'dusk' || time.phase === 'dawn')
    ? '🌙' : '☀️'
  txt(ctx, icon, bx + 130, by + 14, '#fff', 7)
}
