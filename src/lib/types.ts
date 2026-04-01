// ─── Task Status ────────────────────────────────────────────────────────────

export type TaskStatus = 'planned' | 'in_progress' | 'complete' | 'blocked'

// Maps TaskStatus → pixel art sprite state & color
export const STATUS_META: Record<TaskStatus, { label: string; color: string; sprite: string }> = {
  planned:     { label: 'Planned',     color: '#29adff', sprite: 'idle'     },
  in_progress: { label: 'In Progress', color: '#ffec27', sprite: 'drilling' },
  complete:    { label: 'Complete',    color: '#00e436', sprite: 'complete'  },
  blocked:     { label: 'Blocked',     color: '#ff004d', sprite: 'blocked'  },
}

// ─── Task ────────────────────────────────────────────────────────────────────

export interface Task {
  id: string
  project_id: string
  title: string
  phase: string          // e.g. "Drilling", "Core Logging", "Assay QA/QC", "Reporting"
  status: TaskStatus
  start_date: string     // ISO date string
  end_date: string       // ISO date string
  progress: number       // 0–100
  assignee?: string
  budget?: number
  notes?: string
  created_at?: string
  dependencies?: string[]   // task IDs this depends on
  required_roles?: OrgRole[] // roles needed to execute
  deliverables?: string[]   // what this task produces
}

// ─── Project ─────────────────────────────────────────────────────────────────

export interface Project {
  id: string
  name: string
  location?: string
  start_date: string
  end_date: string
  created_at?: string
}

// ─── Organizational Hierarchy ────────────────────────────────────────────────

export type OrgLevel = 'executive' | 'management' | 'senior' | 'operational' | 'support'

export type OrgRole =
  | 'exploration_manager'
  | 'project_geologist'
  | 'senior_geologist'
  | 'site_geologist'
  | 'drilling_supervisor'
  | 'driller'
  | 'offsider'
  | 'core_technician'
  | 'field_assistant'
  | 'sample_controller'
  | 'qaqc_geologist'
  | 'gis_specialist'
  | 'hse_officer'
  | 'camp_boss'
  | 'cook'
  | 'competent_person'
  | 'data_geologist'

export interface OrgPosition {
  role: OrgRole
  level: OrgLevel
  label: string
  shortLabel: string
  reportsTo?: OrgRole        // direct manager
  color: string              // pixel art color
  hatColor: string
  minRequired: number        // minimum headcount for project
  responsibilities: string[] // what they're accountable for
}

// ─── Workflow ────────────────────────────────────────────────────────────────

export type FlowPhase =
  | 'permitting'
  | 'heritage_clearance'
  | 'mobilisation'
  | 'drill_planning'
  | 'drilling'
  | 'core_logging'
  | 'sampling'
  | 'sample_dispatch'
  | 'assay_qaqc'
  | 'data_compilation'
  | 'geological_interpretation'
  | 'resource_estimation'
  | 'reporting'
  | 'demobilisation'

export interface FlowRule {
  phase: FlowPhase
  label: string
  predecessors: FlowPhase[]        // must complete before this starts
  requiredRoles: OrgRole[]         // who executes this
  approvedBy: OrgRole[]            // who signs off
  deliverables: string[]           // outputs
  durationWeeksBase: number        // typical duration at normal pace
  canParallel: FlowPhase[]         // phases that can run concurrently
  resourceMultiplierPerWeekSaved: number  // extra resources per week of compression
}

// ─── Gap / Alert ─────────────────────────────────────────────────────────────

export type GapSeverity = 'critical' | 'warning' | 'info' | 'suggestion'
export type GapCategory = 'missing_task' | 'missing_role' | 'resource_shortfall' | 'dependency_broken' | 'timeline_conflict' | 'approval_missing' | 'deliverable_missing'

export interface WorkflowGap {
  id: string
  severity: GapSeverity
  category: GapCategory
  title: string
  description: string
  affectedPhase?: FlowPhase
  affectedRole?: OrgRole
  suggestedAction: string
  autoFixable: boolean       // can the system suggest a concrete fix?
  icon: string
}

// ─── Resource Scaling ────────────────────────────────────────────────────────

export interface ResourceScenario {
  label: string
  totalMonths: number
  totalCrew: number
  totalRigs: number
  totalBudget: number
  phases: { phase: FlowPhase; weeks: number; crew: number }[]
  gaps: WorkflowGap[]
}

// ─── View Mode ───────────────────────────────────────────────────────────────

export type ViewMode = 'gantt' | 'pixel'

// ─── Sprite State ─────────────────────────────────────────────────────────────
// Each task maps to a sprite character in the pixel art view

export interface SpriteState {
  taskId: string
  phase: string
  status: TaskStatus
  progress: number
  x: number   // canvas x position
  y: number   // canvas y position
  frame: number
  animating: boolean
}
