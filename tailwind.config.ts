import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        pixel: ['Inter', '"Segoe UI"', '"Helvetica Neue"', 'Arial', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Cascadia Code"', 'Consolas', 'monospace'],
      },
      colors: {
        // PICO-8 inspired geo palette
        pixel: {
          black:   '#000000',
          white:   '#ffffff',
          bg:      '#0A0E17',      // dark navy — matches planner.haigul.app
          panel:   '#111827',      // panel bg
          border:  '#1e2d3d',      // subtle border
          green:   '#00e436',      // complete / active drill
          yellow:  '#ffec27',      // in-progress
          red:     '#ff004d',      // blocked / risk
          blue:    '#29adff',      // planned
          orange:  '#ffa300',      // warning / resource conflict
          purple:  '#7e2553',      // milestone
          teal:    '#008751',      // geology accent
          sand:    '#c2b280',      // core sample colour
          slate:   '#5f574f',      // inactive
          cream:   '#fff1e8',      // light text
        },
      },
      animation: {
        'pixel-blink': 'pixelBlink 1s steps(1) infinite',
        'pixel-bounce': 'pixelBounce 0.5s steps(4) infinite',
        'sprite-walk': 'spriteWalk 0.6s steps(4) infinite',
      },
      keyframes: {
        pixelBlink: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0' },
        },
        pixelBounce: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-4px)' },
        },
        spriteWalk: {
          from: { backgroundPosition: '0 0' },
          to: { backgroundPosition: '-128px 0' },
        },
      },
    },
  },
  plugins: [],
}

export default config
