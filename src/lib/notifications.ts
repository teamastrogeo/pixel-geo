// ─── Notification Toast System ───────────────────────────────────────────────

import { px, txt, monoTxt } from './iso'

export interface Toast {
  id: string
  message: string
  icon: string
  color: string
  time: number    // frame spawned
  duration: number // frames to live
}

let toasts: Toast[] = []
let nextId = 0

export function addToast(message: string, icon: string, color: string, duration = 240): void {
  toasts.push({
    id: `toast-${nextId++}`,
    message,
    icon,
    color,
    time: 0,  // will be set on first draw
    duration,
  })
  // Keep max 4 visible
  if (toasts.length > 4) toasts.shift()
}

export function drawToasts(
  ctx: CanvasRenderingContext2D,
  W: number,
  frame: number
) {
  const toastW = 260
  const toastH = 28
  const padX = W - toastW - 10
  let drawY = 136  // below weather HUD

  toasts = toasts.filter(t => {
    if (t.time === 0) t.time = frame
    const age = frame - t.time
    if (age > t.duration) return false

    // Slide in / fade out
    const slideIn = Math.min(1, age / 15)
    const fadeOut = Math.min(1, (t.duration - age) / 20)
    const alpha = slideIn * fadeOut

    const x = padX + (1 - slideIn) * 40
    const y = drawY

    // Background
    ctx.fillStyle = `rgba(6,8,15,${0.9 * alpha})`
    ctx.fillRect(x, y, toastW, toastH)
    ctx.strokeStyle = t.color
    ctx.globalAlpha = alpha
    ctx.lineWidth = 2
    ctx.strokeRect(x, y, toastW, toastH)

    // Left accent bar
    px(ctx, x, y, 4, toastH, t.color)

    // Icon
    txt(ctx, t.icon, x + 8, y + 16, '#fff', 8)

    // Message
    monoTxt(ctx, t.message, x + 24, y + 18, t.color, 12)

    ctx.globalAlpha = 1

    drawY += toastH + 4
    return true
  })
}

// ─── Auto-generate notifications from task data ─────────────────────────────

import type { Task } from './types'

let lastTaskStates: Record<string, string> = {}

export function checkTaskNotifications(tasks: Task[]): void {
  tasks.forEach(task => {
    const prevStatus = lastTaskStates[task.id]
    if (prevStatus && prevStatus !== task.status) {
      if (task.status === 'complete') {
        addToast(`${task.title} COMPLETE`, '✓', '#00e436')
      } else if (task.status === 'blocked') {
        addToast(`${task.title} BLOCKED`, '✖', '#ff004d')
      } else if (task.status === 'in_progress' && prevStatus === 'planned') {
        addToast(`${task.title} STARTED`, '⚡', '#ffec27')
      }
    }
    lastTaskStates[task.id] = task.status
  })
}

// ─── Spawn initial notifications for demo ────────────────────────────────────

let demoSpawned = false

export function spawnDemoNotifications(tasks: Task[]): void {
  if (demoSpawned) return
  demoSpawned = true

  // Show current state as initial toasts
  const blocked = tasks.find(t => t.status === 'blocked')
  if (blocked) {
    setTimeout(() => addToast(`⚠ ${blocked.title} — waiting on data`, '⚠', '#ff004d', 360), 2000)
  }
  const active = tasks.filter(t => t.status === 'in_progress')
  if (active[0]) {
    setTimeout(() => addToast(`${active[0]!.title} — ${active[0]!.progress}% done`, '⚡', '#ffec27', 300), 4000)
  }
  setTimeout(() => addToast('Weather: Live data from Kalgoorlie', '🌤', '#29adff', 240), 6000)
}
