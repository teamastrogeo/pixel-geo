'use client'

import { useMemo } from 'react'
import type { Task, Project } from '@/lib/types'
import { STATUS_META } from '@/lib/types'

interface Props {
  project: Project
  tasks: Task[]
}

function getDaysBetween(start: string, end: string): number {
  return Math.ceil((new Date(end).getTime() - new Date(start).getTime()) / 86400000)
}

function getMonths(start: string, end: string): string[] {
  const months: string[] = []
  const s = new Date(start)
  const e = new Date(end)
  const cur = new Date(s.getFullYear(), s.getMonth(), 1)
  while (cur <= e) {
    months.push(cur.toLocaleString('default', { month: 'short', year: '2-digit' }))
    cur.setMonth(cur.getMonth() + 1)
  }
  return months
}

export function GanttView({ project, tasks }: Props) {
  const totalDays = getDaysBetween(project.start_date, project.end_date)
  const months = useMemo(() => getMonths(project.start_date, project.end_date), [project])
  const daysPerMonth = totalDays / months.length

  function barStyle(task: Task) {
    const offset = getDaysBetween(project.start_date, task.start_date)
    const duration = getDaysBetween(task.start_date, task.end_date)
    const left = (offset / totalDays) * 100
    const width = Math.max((duration / totalDays) * 100, 1)
    return { left: `${left}%`, width: `${width}%` }
  }

  const today = new Date().toISOString().split('T')[0] as string
  const todayOffset = getDaysBetween(project.start_date, today)
  const todayLeft = Math.min(Math.max((todayOffset / totalDays) * 100, 0), 100)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b-2 border-pixel-border">
        <span className="font-pixel text-[10px] text-pixel-cream">{project.name}</span>
        <span className="font-mono text-pixel-blue text-sm">{project.start_date} → {project.end_date}</span>
      </div>

      <div className="flex flex-1 overflow-auto">
        {/* Task label column */}
        <div className="w-56 flex-shrink-0 border-r-2 border-pixel-border">
          {/* Corner spacer */}
          <div className="h-10 border-b-2 border-pixel-border bg-pixel-panel px-2 flex items-center">
            <span className="font-pixel text-[8px] text-pixel-slate">TASK</span>
          </div>
          {tasks.map((task) => {
            const meta = STATUS_META[task.status]
            return (
              <div
                key={task.id}
                className="h-14 flex items-center px-3 border-b border-pixel-border hover:bg-pixel-panel transition-colors"
              >
                <div className="flex flex-col gap-1 w-full">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2 h-2 flex-shrink-0"
                      style={{ background: meta.color }}
                    />
                    <span className="font-mono text-pixel-cream text-sm truncate leading-none">
                      {task.title}
                    </span>
                  </div>
                  <span className="font-mono text-pixel-slate text-xs ml-4">
                    {task.phase}
                  </span>
                </div>
              </div>
            )
          })}
        </div>

        {/* Timeline column */}
        <div className="flex-1 overflow-x-auto">
          {/* Month header */}
          <div className="h-10 flex border-b-2 border-pixel-border bg-pixel-panel sticky top-0 z-10">
            {months.map((m) => (
              <div
                key={m}
                className="flex-shrink-0 border-r border-pixel-border flex items-center justify-center"
                style={{ width: `${(daysPerMonth / totalDays) * 100}%`, minWidth: '60px' }}
              >
                <span className="font-pixel text-[7px] text-pixel-slate">{m}</span>
              </div>
            ))}
          </div>

          {/* Task rows */}
          <div className="relative">
            {/* Today line */}
            <div
              className="absolute top-0 bottom-0 w-0.5 z-20 pointer-events-none"
              style={{ left: `${todayLeft}%`, background: 'var(--pixel-red)', opacity: 0.8 }}
            >
              <div className="absolute -top-1 left-1 font-pixel text-[7px] text-pixel-red whitespace-nowrap">
                TODAY
              </div>
            </div>

            {tasks.map((task) => {
              const meta = STATUS_META[task.status]
              return (
                <div
                  key={task.id}
                  className="h-14 relative border-b border-pixel-border flex items-center"
                >
                  {/* Grid lines */}
                  {months.map((m, i) => (
                    <div
                      key={m}
                      className="absolute top-0 bottom-0 border-r border-pixel-border opacity-20"
                      style={{ left: `${((i + 1) * daysPerMonth / totalDays) * 100}%` }}
                    />
                  ))}

                  {/* Gantt bar */}
                  <div
                    className="absolute h-8 flex items-center px-2 cursor-pointer group"
                    style={{
                      ...barStyle(task),
                      background: meta.color,
                      border: `2px solid ${meta.color}`,
                      boxShadow: `inset -3px -3px 0 rgba(0,0,0,0.3), inset 2px 2px 0 rgba(255,255,255,0.2)`,
                    }}
                  >
                    {/* Progress fill overlay */}
                    <div
                      className="absolute left-0 top-0 bottom-0 opacity-30"
                      style={{
                        width: `${task.progress}%`,
                        background: 'rgba(0,0,0,0.4)',
                      }}
                    />
                    {/* Progress % label */}
                    {task.progress > 0 && (
                      <span
                        className="relative z-10 font-pixel text-[7px] text-black whitespace-nowrap overflow-hidden"
                        style={{ textShadow: '1px 1px 0 rgba(255,255,255,0.4)' }}
                      >
                        {task.progress}%
                      </span>
                    )}
                    {/* Tooltip on hover */}
                    <div className="absolute bottom-full left-0 mb-2 hidden group-hover:block z-30 bg-pixel-panel border-2 border-pixel-cream p-2 whitespace-nowrap">
                      <p className="font-pixel text-[8px] text-pixel-cream mb-1">{task.title}</p>
                      <p className="font-mono text-pixel-blue text-xs">{task.start_date} → {task.end_date}</p>
                      <p className="font-mono text-xs" style={{ color: meta.color }}>{meta.label}</p>
                      {task.assignee && (
                        <p className="font-mono text-pixel-slate text-xs">👤 {task.assignee}</p>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 px-4 py-2 border-t-2 border-pixel-border bg-pixel-panel flex-wrap">
        {Object.entries(STATUS_META).map(([status, meta]) => (
          <div key={status} className="flex items-center gap-1">
            <span className="w-3 h-3 inline-block" style={{ background: meta.color }} />
            <span className="font-mono text-pixel-slate text-xs">{meta.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
