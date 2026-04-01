'use client'

import { useState } from 'react'
import type { ViewMode } from '@/lib/types'
import { GanttView } from '@/components/GanttView'
import { PixelView } from '@/components/PixelView'
import { MOCK_PROJECT, MOCK_TASKS } from '@/lib/mockData'

export default function Home() {
  const [view, setView] = useState<ViewMode>('gantt')

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-pixel-bg">
      {/* ── Top bar ─────────────────────────────────────── */}
      <header className="flex items-center justify-between px-4 py-3 border-b-2 border-pixel-border bg-pixel-panel flex-shrink-0">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <span className="font-pixel text-[10px] text-pixel-yellow tracking-wider">
            ⛏ VIXEL
          </span>
          <span className="font-mono text-pixel-slate text-sm">
            {MOCK_PROJECT.name}
          </span>
        </div>

        {/* View toggle */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setView('gantt')}
            className={`pixel-btn ${view === 'gantt' ? '' : 'pixel-btn-slate'}`}
            style={{ fontSize: '8px' }}
          >
            📊 GANTT
          </button>
          <button
            onClick={() => setView('pixel')}
            className={`pixel-btn ${view === 'pixel' ? 'pixel-btn-yellow' : 'pixel-btn-slate'}`}
            style={{ fontSize: '8px' }}
          >
            🎮 PIXEL
          </button>
        </div>

        {/* Status summary */}
        <div className="flex items-center gap-3">
          {[
            { label: 'DONE',    count: MOCK_TASKS.filter(t => t.status === 'complete').length,    color: 'var(--pixel-green)'  },
            { label: 'ACTIVE',  count: MOCK_TASKS.filter(t => t.status === 'in_progress').length, color: 'var(--pixel-yellow)' },
            { label: 'BLOCKED', count: MOCK_TASKS.filter(t => t.status === 'blocked').length,     color: 'var(--pixel-red)'    },
            { label: 'PLANNED', count: MOCK_TASKS.filter(t => t.status === 'planned').length,     color: 'var(--pixel-blue)'   },
          ].map(({ label, count, color }) => (
            <div key={label} className="flex items-center gap-1">
              <span className="w-2 h-2 inline-block" style={{ background: color }} />
              <span className="font-pixel text-[7px]" style={{ color }}>
                {count} {label}
              </span>
            </div>
          ))}
        </div>
      </header>

      {/* ── View area ─────────────────────────────────── */}
      <main className="flex-1 overflow-hidden">
        {view === 'gantt' ? (
          <GanttView project={MOCK_PROJECT} tasks={MOCK_TASKS} />
        ) : (
          <PixelView tasks={MOCK_TASKS} />
        )}
      </main>
    </div>
  )
}
