// ─── Real-Time Weather Engine ───────────────────────────────────────────────
// Fetches live weather from Open-Meteo API (free, no key) for Kalgoorlie
// and renders pixel art weather effects

import { px, txt, monoTxt } from './iso'

// ─── Weather data types ─────────────────────────────────────────────────────

export interface WeatherData {
  temperature: number       // °C
  humidity: number          // %
  weatherCode: number       // WMO weather code
  windSpeed: number         // km/h
  windDirection: number     // degrees
  cloudCover: number        // 0–100%
  isDay: boolean
  condition: WeatherCondition
  lastFetch: number         // timestamp
}

export type WeatherCondition =
  | 'clear' | 'partly_cloudy' | 'overcast'
  | 'fog' | 'drizzle' | 'rain' | 'heavy_rain'
  | 'snow' | 'thunderstorm' | 'dust'

// ─── WMO weather code → condition mapping ───────────────────────────────────

function wmoToCondition(code: number): WeatherCondition {
  if (code === 0) return 'clear'
  if (code <= 3) return 'partly_cloudy'
  if (code <= 49) return 'fog'
  if (code <= 59) return 'drizzle'
  if (code <= 69) return 'rain'
  if (code <= 79) return 'snow'        // rare in Kalgoorlie but possible
  if (code <= 84) return 'rain'
  if (code <= 86) return 'heavy_rain'
  if (code <= 89) return 'rain'
  if (code >= 95) return 'thunderstorm'
  return 'partly_cloudy'
}

// ─── Fetch weather from Open-Meteo ──────────────────────────────────────────

const KALGOORLIE_LAT = -30.75
const KALGOORLIE_LON = 121.47
const FETCH_INTERVAL = 10 * 60 * 1000  // refresh every 10 minutes

let cachedWeather: WeatherData | null = null
let fetching = false

export function getWeather(): WeatherData {
  // Return cached if fresh enough
  if (cachedWeather && Date.now() - cachedWeather.lastFetch < FETCH_INTERVAL) {
    return cachedWeather
  }

  // Trigger async fetch (non-blocking)
  if (!fetching) {
    fetching = true
    fetchWeather().then(data => {
      if (data) cachedWeather = data
      fetching = false
    }).catch(() => { fetching = false })
  }

  // Return cached or default
  return cachedWeather ?? defaultWeather()
}

async function fetchWeather(): Promise<WeatherData | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${KALGOORLIE_LAT}&longitude=${KALGOORLIE_LON}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,cloud_cover,is_day&timezone=Australia%2FPerth`
    const res = await fetch(url)
    if (!res.ok) return null
    const json = await res.json()
    const c = json.current
    return {
      temperature: c.temperature_2m,
      humidity: c.relative_humidity_2m,
      weatherCode: c.weather_code,
      windSpeed: c.wind_speed_10m,
      windDirection: c.wind_direction_10m,
      cloudCover: c.cloud_cover,
      isDay: c.is_day === 1,
      condition: wmoToCondition(c.weather_code),
      lastFetch: Date.now(),
    }
  } catch {
    return null
  }
}

function defaultWeather(): WeatherData {
  return {
    temperature: 25,
    humidity: 40,
    weatherCode: 0,
    windSpeed: 10,
    windDirection: 180,
    cloudCover: 20,
    isDay: true,
    condition: 'clear',
    lastFetch: 0,
  }
}

// ─── Particle system for weather effects ────────────────────────────────────

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
  alpha: number
}

let particles: Particle[] = []
const MAX_PARTICLES = 300

function spawnParticle(
  W: number, H: number,
  weather: WeatherData,
): Particle | null {
  const windVx = (weather.windSpeed / 20) * Math.cos((weather.windDirection - 90) * Math.PI / 180)

  if (weather.condition === 'rain' || weather.condition === 'heavy_rain' || weather.condition === 'drizzle') {
    const intensity = weather.condition === 'heavy_rain' ? 3
      : weather.condition === 'rain' ? 2 : 1
    return {
      x: Math.random() * W + windVx * 40,
      y: -10,
      vx: windVx * 2 + (Math.random() - 0.5),
      vy: 4 + Math.random() * 3 * intensity,
      life: 0,
      maxLife: 60 + Math.random() * 40,
      size: intensity > 1 ? 3 : 2,
      color: '#6688aa',
      alpha: 0.3 + Math.random() * 0.3,
    }
  }

  if (weather.condition === 'dust') {
    return {
      x: -10,
      y: H * 0.4 + Math.random() * H * 0.5,
      vx: 2 + Math.random() * 3,
      vy: (Math.random() - 0.5) * 0.5,
      life: 0,
      maxLife: 200 + Math.random() * 100,
      size: 3 + Math.random() * 4,
      color: '#c2b280',
      alpha: 0.08 + Math.random() * 0.12,
    }
  }

  if (weather.condition === 'thunderstorm') {
    return {
      x: Math.random() * W,
      y: -10,
      vx: windVx * 3 + (Math.random() - 0.5) * 2,
      vy: 5 + Math.random() * 4,
      life: 0,
      maxLife: 50 + Math.random() * 30,
      size: 3,
      color: '#8899bb',
      alpha: 0.4 + Math.random() * 0.3,
    }
  }

  if (weather.condition === 'fog') {
    return {
      x: Math.random() * W,
      y: H * 0.3 + Math.random() * H * 0.5,
      vx: windVx * 0.3 + (Math.random() - 0.5) * 0.2,
      vy: (Math.random() - 0.5) * 0.1,
      life: 0,
      maxLife: 300 + Math.random() * 200,
      size: 20 + Math.random() * 30,
      color: '#aabbcc',
      alpha: 0.03 + Math.random() * 0.04,
    }
  }

  return null
}

function updateParticles(W: number, H: number) {
  particles = particles.filter(p => {
    p.x += p.vx
    p.y += p.vy
    p.life++
    return p.life < p.maxLife && p.x > -20 && p.x < W + 20 && p.y < H + 10
  })
}

// ─── Cloud renderer ─────────────────────────────────────────────────────────

interface Cloud {
  x: number
  y: number
  w: number
  h: number
  speed: number
  darkness: number  // 0 = white/light, 1 = dark storm
}

let clouds: Cloud[] = []
let cloudsInit = false

function initClouds(W: number, H: number, weather: WeatherData) {
  clouds = []
  const count = Math.floor(weather.cloudCover / 12)
  const darkness = weather.condition === 'thunderstorm' ? 0.8
    : weather.condition === 'heavy_rain' ? 0.6
    : weather.condition === 'rain' || weather.condition === 'overcast' ? 0.4
    : 0.1

  for (let i = 0; i < count; i++) {
    clouds.push({
      x: Math.random() * W * 1.5 - W * 0.25,
      y: H * 0.05 + Math.random() * H * 0.25,
      w: 60 + Math.random() * 100,
      h: 16 + Math.random() * 20,
      speed: 0.1 + Math.random() * 0.3 + weather.windSpeed * 0.01,
      darkness,
    })
  }
  cloudsInit = true
}

function updateClouds(W: number) {
  clouds.forEach(c => {
    c.x += c.speed
    if (c.x > W + 100) c.x = -c.w - 50
  })
}

function drawClouds(ctx: CanvasRenderingContext2D, isDay: boolean) {
  clouds.forEach(c => {
    const baseAlpha = isDay ? 0.25 : 0.12
    const shade = isDay
      ? Math.round(200 - c.darkness * 120)
      : Math.round(40 + c.darkness * 20)

    // Cloud body (layered ellipses)
    ctx.fillStyle = `rgba(${shade},${shade},${shade + 10},${baseAlpha + c.darkness * 0.15})`
    ctx.beginPath()
    ctx.ellipse(c.x, c.y, c.w * 0.5, c.h * 0.5, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = `rgba(${shade + 10},${shade + 10},${shade + 15},${baseAlpha + c.darkness * 0.1})`
    ctx.beginPath()
    ctx.ellipse(c.x - c.w * 0.2, c.y - c.h * 0.15, c.w * 0.35, c.h * 0.4, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.beginPath()
    ctx.ellipse(c.x + c.w * 0.2, c.y + c.h * 0.1, c.w * 0.3, c.h * 0.35, 0, 0, Math.PI * 2)
    ctx.fill()
  })
}

// ─── Lightning flash ────────────────────────────────────────────────────────

let lastLightning = 0
let lightningAlpha = 0

function updateLightning(frame: number, weather: WeatherData) {
  if (weather.condition !== 'thunderstorm') {
    lightningAlpha = 0
    return
  }
  // Random lightning strike every ~200 frames
  if (frame - lastLightning > 180 + Math.random() * 120) {
    lastLightning = frame
    lightningAlpha = 0.6
  }
  // Decay
  if (lightningAlpha > 0) {
    lightningAlpha *= 0.85
    if (lightningAlpha < 0.01) lightningAlpha = 0
  }
}

// ─── Heat haze (for hot clear days) ─────────────────────────────────────────

function drawHeatHaze(
  ctx: CanvasRenderingContext2D,
  W: number, H: number,
  frame: number,
  weather: WeatherData
) {
  if (weather.temperature < 32 || !weather.isDay || weather.cloudCover > 50) return

  // Shimmer lines above ground
  const groundY = H * 0.6
  for (let i = 0; i < 6; i++) {
    const y = groundY + i * 8 + Math.sin(frame * 0.05 + i * 2) * 3
    ctx.fillStyle = `rgba(255,240,200,${0.02 + Math.sin(frame * 0.03 + i) * 0.01})`
    ctx.fillRect(0, y, W, 2)
  }
}

// ─── Rain splash effect ────────────────────────────────────────────────────

function drawRainSplash(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = 'rgba(100,140,180,0.3)'
  ctx.fillRect(x - 1, y, 3, 1)
  ctx.fillRect(x - 2, y - 1, 1, 1)
  ctx.fillRect(x + 2, y - 1, 1, 1)
}

// ─── Main weather renderer ──────────────────────────────────────────────────

export function drawWeatherEffects(
  ctx: CanvasRenderingContext2D,
  W: number, H: number,
  frame: number,
  weather: WeatherData
) {
  // Init clouds once
  if (!cloudsInit) initClouds(W, H, weather)

  // Update clouds
  updateClouds(W)

  // Draw clouds (behind particles)
  drawClouds(ctx, weather.isDay)

  // Spawn new particles
  const spawnRate = weather.condition === 'heavy_rain' ? 8
    : weather.condition === 'rain' ? 4
    : weather.condition === 'thunderstorm' ? 6
    : weather.condition === 'drizzle' ? 2
    : weather.condition === 'dust' ? 2
    : weather.condition === 'fog' ? 1
    : 0

  for (let i = 0; i < spawnRate; i++) {
    if (particles.length < MAX_PARTICLES) {
      const p = spawnParticle(W, H, weather)
      if (p) particles.push(p)
    }
  }

  // Update & draw particles
  updateParticles(W, H)

  particles.forEach(p => {
    const fadeIn = Math.min(1, p.life / 10)
    const fadeOut = Math.min(1, (p.maxLife - p.life) / 20)
    const alpha = p.alpha * fadeIn * fadeOut

    if (weather.condition === 'fog') {
      // Fog: soft circles
      ctx.fillStyle = `rgba(170,187,204,${alpha})`
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.fill()
    } else if (weather.condition === 'dust') {
      // Dust: small dots
      ctx.fillStyle = `rgba(194,178,128,${alpha})`
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.fill()
    } else {
      // Rain: streaks
      ctx.strokeStyle = `rgba(100,140,180,${alpha})`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(p.x + p.vx * 2, p.y + p.vy * 2)
      ctx.stroke()

      // Splash at bottom
      if (p.y > H * 0.6 && p.life > p.maxLife - 5) {
        drawRainSplash(ctx, p.x, p.y)
      }
    }
  })

  // ── Wet ground overlay (rain) ────────────────
  if (weather.condition === 'rain' || weather.condition === 'heavy_rain' || weather.condition === 'thunderstorm') {
    ctx.fillStyle = `rgba(40,60,80,${weather.condition === 'heavy_rain' ? 0.08 : 0.04})`
    ctx.fillRect(0, H * 0.5, W, H * 0.5)

    // Puddle reflections
    const puddles = [[0.2, 0.7], [0.5, 0.65], [0.7, 0.72], [0.35, 0.75]]
    puddles.forEach(([fx, fy]) => {
      ctx.fillStyle = `rgba(60,80,100,${0.06 + Math.sin(frame * 0.05) * 0.02})`
      ctx.beginPath()
      ctx.ellipse((fx ?? 0) * W, (fy ?? 0) * H, 20, 6, 0, 0, Math.PI * 2)
      ctx.fill()
    })
  }

  // ── Dust overlay ─────────────────────────────
  if (weather.condition === 'dust') {
    ctx.fillStyle = `rgba(194,178,128,0.06)`
    ctx.fillRect(0, 0, W, H)
  }

  // ── Lightning flash ─────────────────────────
  updateLightning(frame, weather)
  if (lightningAlpha > 0.01) {
    ctx.fillStyle = `rgba(255,255,255,${lightningAlpha})`
    ctx.fillRect(0, 0, W, H)

    // Lightning bolt
    if (lightningAlpha > 0.3) {
      const bx = W * 0.3 + Math.random() * W * 0.4
      ctx.strokeStyle = `rgba(255,255,240,${lightningAlpha})`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(bx, H * 0.1)
      let ly = H * 0.1
      while (ly < H * 0.55) {
        ly += 10 + Math.random() * 20
        ctx.lineTo(bx + (Math.random() - 0.5) * 30, ly)
      }
      ctx.stroke()
    }
  }

  // ── Heat haze ───────────────────────────────
  drawHeatHaze(ctx, W, H, frame, weather)
}

// ─── Weather HUD ────────────────────────────────────────────────────────────

export function drawWeatherHUD(
  ctx: CanvasRenderingContext2D,
  W: number,
  weather: WeatherData
) {
  const bx = W - 155
  const by = 114

  ctx.fillStyle = 'rgba(6,8,15,0.8)'
  ctx.fillRect(bx, by, 150, 42)
  ctx.strokeStyle = '#1e2d3d'
  ctx.lineWidth = 1
  ctx.strokeRect(bx, by, 150, 42)

  // Temperature
  txt(ctx, `${weather.temperature.toFixed(1)}°C`, bx + 6, by + 14, '#fff1e8', 8)

  // Condition icon + text
  const condIcon = getConditionIcon(weather.condition)
  const condLabel = weather.condition.replace('_', ' ').toUpperCase()
  const condColor = weather.condition === 'thunderstorm' ? '#ff004d'
    : weather.condition === 'rain' || weather.condition === 'heavy_rain' ? '#29adff'
    : weather.condition === 'dust' ? '#ffa300'
    : '#00e436'
  txt(ctx, condIcon, bx + 90, by + 14, '#fff', 8)
  monoTxt(ctx, condLabel, bx + 6, by + 28, condColor, 11)

  // Wind
  const windDir = getWindArrow(weather.windDirection)
  monoTxt(ctx, `${windDir} ${weather.windSpeed.toFixed(0)} km/h`, bx + 6, by + 38, '#5f574f', 10)

  // Humidity
  monoTxt(ctx, `💧${weather.humidity}%`, bx + 90, by + 38, '#29adff', 10)
}

function getConditionIcon(condition: WeatherCondition): string {
  switch (condition) {
    case 'clear': return '☀️'
    case 'partly_cloudy': return '⛅'
    case 'overcast': return '☁️'
    case 'fog': return '🌫️'
    case 'drizzle': return '🌧️'
    case 'rain': return '🌧️'
    case 'heavy_rain': return '⛈️'
    case 'thunderstorm': return '⛈️'
    case 'dust': return '🌪️'
    case 'snow': return '❄️'
    default: return '🌤️'
  }
}

function getWindArrow(deg: number): string {
  const dirs = ['N↓', 'NE↙', 'E←', 'SE↖', 'S↑', 'SW↗', 'W→', 'NW↘']
  return dirs[Math.round(deg / 45) % 8] ?? 'N↓'
}

// ─── Force re-init clouds on weather change ─────────────────────────────────

export function resetWeatherEffects() {
  cloudsInit = false
  particles = []
}
