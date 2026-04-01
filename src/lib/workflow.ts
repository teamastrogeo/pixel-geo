// ─── Workflow Engine ─────────────────────────────────────────────────────────
// Org hierarchy, task flow rules, gap detection, resource scaling
// Designed as data layer for pixel art HUD — integration-ready for gantt.haigul.app

import { px, txt, monoTxt } from './iso'
import type {
  Task, OrgRole, OrgLevel, OrgPosition, FlowPhase, FlowRule,
  WorkflowGap, GapSeverity, GapCategory, ResourceScenario,
} from './types'

// ─── Organizational Hierarchy ────────────────────────────────────────────────
// Full exploration project org chart — who reports to whom

export const ORG_CHART: OrgPosition[] = [
  // EXECUTIVE
  {
    role: 'exploration_manager', level: 'executive',
    label: 'Exploration Manager', shortLabel: 'EM',
    color: '#ff004d', hatColor: '#ff004d', minRequired: 1,
    responsibilities: ['Budget approval', 'Program scope', 'Board reporting', 'JV partner liaison'],
  },

  // MANAGEMENT
  {
    role: 'project_geologist', level: 'management',
    label: 'Project Geologist', shortLabel: 'PG',
    reportsTo: 'exploration_manager',
    color: '#29adff', hatColor: '#29adff', minRequired: 1,
    responsibilities: ['Program design', 'Target generation', 'Daily operations', 'Data QA', 'Technical reporting'],
  },
  {
    role: 'drilling_supervisor', level: 'management',
    label: 'Drilling Supervisor', shortLabel: 'DS',
    reportsTo: 'project_geologist',
    color: '#ffa300', hatColor: '#ffa300', minRequired: 1,
    responsibilities: ['Drill program execution', 'Rig scheduling', 'Driller management', 'Safety on pad'],
  },

  // SENIOR
  {
    role: 'senior_geologist', level: 'senior',
    label: 'Senior Geologist', shortLabel: 'SG',
    reportsTo: 'project_geologist',
    color: '#29adff', hatColor: '#1e90ff', minRequired: 1,
    responsibilities: ['Geological mapping', 'Section interpretation', 'Logging supervision', 'Target ranking'],
  },
  {
    role: 'qaqc_geologist', level: 'senior',
    label: 'QAQC Geologist', shortLabel: 'QA',
    reportsTo: 'project_geologist',
    color: '#00e436', hatColor: '#00e436', minRequired: 1,
    responsibilities: ['Sample protocols', 'Standards/blanks/duplicates', 'Lab liaison', 'Data validation'],
  },
  {
    role: 'competent_person', level: 'senior',
    label: 'Competent Person (CP)', shortLabel: 'CP',
    reportsTo: 'exploration_manager',
    color: '#ff77a8', hatColor: '#ff77a8', minRequired: 1,
    responsibilities: ['JORC compliance', 'Resource sign-off', 'ASX announcement review', 'Technical audit'],
  },
  {
    role: 'hse_officer', level: 'senior',
    label: 'HSE Officer', shortLabel: 'HSE',
    reportsTo: 'exploration_manager',
    color: '#ff004d', hatColor: '#ff0000', minRequired: 1,
    responsibilities: ['Safety management', 'Incident reporting', 'Environmental monitoring', 'Permit compliance'],
  },

  // OPERATIONAL
  {
    role: 'site_geologist', level: 'operational',
    label: 'Site Geologist', shortLabel: 'SiteGeo',
    reportsTo: 'senior_geologist',
    color: '#29adff', hatColor: '#5bc0ff', minRequired: 2,
    responsibilities: ['Chip/core logging', 'Hole supervision', 'Sample collection', 'Daily geological report'],
  },
  {
    role: 'driller', level: 'operational',
    label: 'Driller', shortLabel: 'DRL',
    reportsTo: 'drilling_supervisor',
    color: '#ffec27', hatColor: '#ffec27', minRequired: 2,
    responsibilities: ['Rig operation', 'Depth control', 'Sample recovery', 'Equipment maintenance'],
  },
  {
    role: 'offsider', level: 'operational',
    label: "Driller's Offsider", shortLabel: 'OFF',
    reportsTo: 'driller',
    color: '#ffa300', hatColor: '#ffa300', minRequired: 2,
    responsibilities: ['Rod handling', 'Sample splitting', 'Water management', 'Rig support'],
  },
  {
    role: 'core_technician', level: 'operational',
    label: 'Core Technician', shortLabel: 'CT',
    reportsTo: 'senior_geologist',
    color: '#fff1e8', hatColor: '#fff1e8', minRequired: 1,
    responsibilities: ['Core cutting', 'Sample prep', 'Core photography', 'Sample dispatch'],
  },
  {
    role: 'sample_controller', level: 'operational',
    label: 'Sample Controller', shortLabel: 'SC',
    reportsTo: 'qaqc_geologist',
    color: '#00e436', hatColor: '#00e436', minRequired: 1,
    responsibilities: ['Chain of custody', 'Sample numbering', 'Dispatch tracking', 'Lab receipt verification'],
  },
  {
    role: 'data_geologist', level: 'operational',
    label: 'Data Geologist / GIS', shortLabel: 'DATA',
    reportsTo: 'project_geologist',
    color: '#83769c', hatColor: '#83769c', minRequired: 1,
    responsibilities: ['Database management', 'Drillhole database', 'GIS layers', 'Section generation'],
  },
  {
    role: 'field_assistant', level: 'operational',
    label: 'Field Assistant', shortLabel: 'FA',
    reportsTo: 'site_geologist',
    color: '#00e436', hatColor: '#00e436', minRequired: 2,
    responsibilities: ['Sample transport', 'Rehabilitation', 'Site prep', 'General duties'],
  },

  // SUPPORT
  {
    role: 'camp_boss', level: 'support',
    label: 'Camp Boss', shortLabel: 'CB',
    reportsTo: 'project_geologist',
    color: '#5f574f', hatColor: '#5f574f', minRequired: 1,
    responsibilities: ['Camp operations', 'Catering management', 'Logistics', 'Vehicle coordination'],
  },
  {
    role: 'cook', level: 'support',
    label: 'Cook', shortLabel: 'CK',
    reportsTo: 'camp_boss',
    color: '#fff1e8', hatColor: '#fff1e8', minRequired: 1,
    responsibilities: ['Meals', 'Food safety', 'Provisioning'],
  },
  {
    role: 'gis_specialist', level: 'operational',
    label: 'GIS Specialist', shortLabel: 'GIS',
    reportsTo: 'data_geologist',
    color: '#83769c', hatColor: '#7766bb', minRequired: 0,
    responsibilities: ['Spatial data', 'Map production', 'Remote sensing', 'Tenement management'],
  },
]

// ─── Hierarchy helpers ───────────────────────────────────────────────────────

export function getPosition(role: OrgRole): OrgPosition | undefined {
  return ORG_CHART.find(p => p.role === role)
}

export function getDirectReports(role: OrgRole): OrgPosition[] {
  return ORG_CHART.filter(p => p.reportsTo === role)
}

export function getReportingChain(role: OrgRole): OrgPosition[] {
  const chain: OrgPosition[] = []
  let current = getPosition(role)
  while (current?.reportsTo) {
    const parent = getPosition(current.reportsTo)
    if (parent) chain.push(parent)
    current = parent
  }
  return chain
}

export function getRolesByLevel(level: OrgLevel): OrgPosition[] {
  return ORG_CHART.filter(p => p.level === level)
}

// ─── Task Flow Rules ─────────────────────────────────────────────────────────
// Complete exploration workflow — what must happen, in what order, who does it

export const FLOW_RULES: FlowRule[] = [
  {
    phase: 'permitting',
    label: 'Permitting & Approvals',
    predecessors: [],
    requiredRoles: ['project_geologist', 'hse_officer'],
    approvedBy: ['exploration_manager'],
    deliverables: ['POW approved', 'NVCP granted', 'Environmental bond lodged', 'Drilling notification submitted'],
    durationWeeksBase: 8,
    canParallel: ['heritage_clearance', 'drill_planning'],
    resourceMultiplierPerWeekSaved: 0.1,
  },
  {
    phase: 'heritage_clearance',
    label: 'Heritage Survey & Clearance',
    predecessors: [],
    requiredRoles: ['project_geologist', 'hse_officer'],
    approvedBy: ['exploration_manager'],
    deliverables: ['Heritage survey complete', 'Section 18 clearance', 'No-go zones mapped'],
    durationWeeksBase: 6,
    canParallel: ['permitting', 'drill_planning'],
    resourceMultiplierPerWeekSaved: 0.05,
  },
  {
    phase: 'drill_planning',
    label: 'Drill Program Design',
    predecessors: [],
    requiredRoles: ['project_geologist', 'senior_geologist', 'data_geologist'],
    approvedBy: ['exploration_manager', 'competent_person'],
    deliverables: ['Collar plan', 'Target prioritisation', 'Budget estimate', 'Drill contract awarded'],
    durationWeeksBase: 4,
    canParallel: ['permitting', 'heritage_clearance'],
    resourceMultiplierPerWeekSaved: 0.15,
  },
  {
    phase: 'mobilisation',
    label: 'Site Mobilisation',
    predecessors: ['permitting', 'heritage_clearance'],
    requiredRoles: ['drilling_supervisor', 'camp_boss', 'field_assistant'],
    approvedBy: ['project_geologist'],
    deliverables: ['Camp established', 'Rig on site', 'Access roads graded', 'Communications setup'],
    durationWeeksBase: 2,
    canParallel: [],
    resourceMultiplierPerWeekSaved: 0.3,
  },
  {
    phase: 'drilling',
    label: 'RC/DD Drilling',
    predecessors: ['mobilisation', 'drill_planning'],
    requiredRoles: ['driller', 'offsider', 'site_geologist', 'field_assistant', 'drilling_supervisor'],
    approvedBy: ['project_geologist'],
    deliverables: ['Drill chips/core recovered', 'Hole completion reports', 'Downhole surveys'],
    durationWeeksBase: 16,
    canParallel: ['core_logging', 'sampling'],
    resourceMultiplierPerWeekSaved: 0.5,
  },
  {
    phase: 'core_logging',
    label: 'Geological Logging',
    predecessors: ['drilling'],
    requiredRoles: ['site_geologist', 'senior_geologist', 'core_technician'],
    approvedBy: ['senior_geologist'],
    deliverables: ['Geological logs', 'Core photography', 'Structural data', 'Mineralisation intervals'],
    durationWeeksBase: 12,
    canParallel: ['drilling', 'sampling'],
    resourceMultiplierPerWeekSaved: 0.35,
  },
  {
    phase: 'sampling',
    label: 'Sampling & Sample Prep',
    predecessors: ['core_logging'],
    requiredRoles: ['core_technician', 'sample_controller', 'field_assistant'],
    approvedBy: ['qaqc_geologist'],
    deliverables: ['Samples cut/split', 'Sample register', 'QAQC samples inserted'],
    durationWeeksBase: 10,
    canParallel: ['drilling', 'core_logging'],
    resourceMultiplierPerWeekSaved: 0.3,
  },
  {
    phase: 'sample_dispatch',
    label: 'Sample Dispatch & Chain of Custody',
    predecessors: ['sampling'],
    requiredRoles: ['sample_controller', 'field_assistant'],
    approvedBy: ['qaqc_geologist'],
    deliverables: ['Dispatch manifests', 'Lab receipt confirmations', 'Chain of custody records'],
    durationWeeksBase: 2,
    canParallel: ['sampling'],
    resourceMultiplierPerWeekSaved: 0.1,
  },
  {
    phase: 'assay_qaqc',
    label: 'Assay Results & QAQC Validation',
    predecessors: ['sample_dispatch'],
    requiredRoles: ['qaqc_geologist', 'data_geologist'],
    approvedBy: ['project_geologist'],
    deliverables: ['Validated assay data', 'QAQC report', 'Failed sample re-assays'],
    durationWeeksBase: 6,
    canParallel: ['data_compilation'],
    resourceMultiplierPerWeekSaved: 0.2,
  },
  {
    phase: 'data_compilation',
    label: 'Data Compilation & Database',
    predecessors: ['core_logging', 'assay_qaqc'],
    requiredRoles: ['data_geologist', 'gis_specialist'],
    approvedBy: ['project_geologist'],
    deliverables: ['Drillhole database', 'GIS layers updated', 'Cross-sections', 'Plan views'],
    durationWeeksBase: 4,
    canParallel: ['assay_qaqc'],
    resourceMultiplierPerWeekSaved: 0.25,
  },
  {
    phase: 'geological_interpretation',
    label: 'Geological Interpretation',
    predecessors: ['data_compilation', 'assay_qaqc'],
    requiredRoles: ['senior_geologist', 'project_geologist'],
    approvedBy: ['competent_person'],
    deliverables: ['Geological model', 'Mineralisation wireframes', 'Target assessment', 'Follow-up recommendations'],
    durationWeeksBase: 6,
    canParallel: [],
    resourceMultiplierPerWeekSaved: 0.15,
  },
  {
    phase: 'resource_estimation',
    label: 'Resource Estimation (JORC)',
    predecessors: ['geological_interpretation'],
    requiredRoles: ['competent_person', 'senior_geologist', 'data_geologist'],
    approvedBy: ['exploration_manager', 'competent_person'],
    deliverables: ['Resource estimate', 'JORC Table 1', 'Classification plan', 'Peer review'],
    durationWeeksBase: 8,
    canParallel: [],
    resourceMultiplierPerWeekSaved: 0.1,
  },
  {
    phase: 'reporting',
    label: 'Final Reporting & ASX',
    predecessors: ['resource_estimation'],
    requiredRoles: ['project_geologist', 'competent_person'],
    approvedBy: ['exploration_manager', 'competent_person'],
    deliverables: ['Technical report', 'ASX announcement draft', 'Board presentation', 'Next phase recommendations'],
    durationWeeksBase: 4,
    canParallel: ['demobilisation'],
    resourceMultiplierPerWeekSaved: 0.05,
  },
  {
    phase: 'demobilisation',
    label: 'Site Demobilisation & Rehab',
    predecessors: ['drilling'],
    requiredRoles: ['camp_boss', 'field_assistant', 'hse_officer'],
    approvedBy: ['project_geologist', 'hse_officer'],
    deliverables: ['Site rehabilitated', 'Equipment returned', 'Final environmental inspection', 'Closure report'],
    durationWeeksBase: 3,
    canParallel: ['reporting'],
    resourceMultiplierPerWeekSaved: 0.1,
  },
]

// ─── Flow helpers ────────────────────────────────────────────────────────────

export function getFlowRule(phase: FlowPhase): FlowRule | undefined {
  return FLOW_RULES.find(r => r.phase === phase)
}

export function getDownstreamPhases(phase: FlowPhase): FlowRule[] {
  return FLOW_RULES.filter(r => r.predecessors.includes(phase))
}

export function getCriticalPath(): FlowPhase[] {
  // Simple longest-path through the flow DAG
  const memo: Map<FlowPhase, number> = new Map()

  function longestTo(phase: FlowPhase): number {
    if (memo.has(phase)) return memo.get(phase)!
    const rule = getFlowRule(phase)
    if (!rule || rule.predecessors.length === 0) {
      memo.set(phase, rule?.durationWeeksBase ?? 0)
      return rule?.durationWeeksBase ?? 0
    }
    const maxPred = Math.max(...rule.predecessors.map(p => longestTo(p)))
    const total = maxPred + rule.durationWeeksBase
    memo.set(phase, total)
    return total
  }

  // Find terminal phases (nothing depends on them)
  const allPreds = new Set(FLOW_RULES.flatMap(r => r.predecessors))
  const terminals = FLOW_RULES.filter(r => !allPreds.has(r.phase) || r.phase === 'reporting')

  // Find the longest terminal
  let longest: FlowPhase = 'reporting'
  let longestLen = 0
  for (const t of terminals) {
    const len = longestTo(t.phase)
    if (len > longestLen) { longestLen = len; longest = t.phase }
  }

  // Trace back through critical path
  const path: FlowPhase[] = []
  let current: FlowPhase | null = longest
  while (current) {
    path.unshift(current)
    const rule = getFlowRule(current)
    if (!rule || rule.predecessors.length === 0) break
    // Pick the predecessor with the longest path
    let bestPred: FlowPhase | null = null
    let bestLen = -1
    for (const p of rule.predecessors) {
      const len = memo.get(p) ?? 0
      if (len > bestLen) { bestLen = len; bestPred = p }
    }
    current = bestPred
  }

  return path
}

// ─── Map existing tasks to flow phases ───────────────────────────────────────

const PHASE_TO_FLOW: Record<string, FlowPhase> = {
  'Drilling': 'drilling',
  'Core Logging': 'core_logging',
  'Sampling': 'sampling',
  'Assay QA/QC': 'assay_qaqc',
  'Interpretation': 'geological_interpretation',
  'Reporting': 'reporting',
}

export function mapTaskToFlow(task: Task): FlowPhase | undefined {
  return PHASE_TO_FLOW[task.phase]
}

export function getExistingFlowPhases(tasks: Task[]): Set<FlowPhase> {
  const phases = new Set<FlowPhase>()
  for (const t of tasks) {
    const fp = mapTaskToFlow(t)
    if (fp) phases.add(fp)
  }
  return phases
}

// ─── Gap Detection Engine ────────────────────────────────────────────────────
// Identifies what's missing for a complete exploration workflow

let gapIdCounter = 0
function gapId(): string { return `gap-${++gapIdCounter}` }

export function detectWorkflowGaps(tasks: Task[], crewRoles: OrgRole[] = []): WorkflowGap[] {
  const gaps: WorkflowGap[] = []
  const existingPhases = getExistingFlowPhases(tasks)

  // 1. MISSING PHASES — critical workflow steps not in the task list
  for (const rule of FLOW_RULES) {
    if (!existingPhases.has(rule.phase)) {
      // Determine severity based on whether predecessors exist
      const predsMet = rule.predecessors.every(p => existingPhases.has(p))
      const isPreReq = FLOW_RULES.some(r => r.predecessors.includes(rule.phase) && existingPhases.has(r.phase))

      let severity: GapSeverity = 'suggestion'
      if (isPreReq) severity = 'critical'  // downstream tasks exist but this prerequisite doesn't
      else if (predsMet) severity = 'warning'  // ready to start but not scheduled

      gaps.push({
        id: gapId(),
        severity,
        category: 'missing_task',
        title: `Missing: ${rule.label}`,
        description: `Phase "${rule.label}" is not in the project plan. ${
          isPreReq ? 'Downstream tasks depend on this!' :
          predsMet ? 'Prerequisites are met — this should be scheduled.' :
          'Plan this phase when predecessors complete.'
        }`,
        affectedPhase: rule.phase,
        suggestedAction: `Add "${rule.label}" task with ${rule.requiredRoles.map(r => getPosition(r)?.shortLabel).join(', ')} assigned`,
        autoFixable: true,
        icon: isPreReq ? '!!' : predsMet ? '!' : '+',
      })
    }
  }

  // 2. DEPENDENCY VIOLATIONS — tasks exist but their predecessors don't
  for (const task of tasks) {
    const flowPhase = mapTaskToFlow(task)
    if (!flowPhase) continue
    const rule = getFlowRule(flowPhase)
    if (!rule) continue

    for (const pred of rule.predecessors) {
      if (!existingPhases.has(pred)) {
        const predRule = getFlowRule(pred)
        gaps.push({
          id: gapId(),
          severity: 'critical',
          category: 'dependency_broken',
          title: `Broken dependency: ${task.title}`,
          description: `"${task.title}" requires "${predRule?.label}" to complete first, but that phase is missing.`,
          affectedPhase: pred,
          suggestedAction: `Add "${predRule?.label}" before "${task.title}" starts`,
          autoFixable: true,
          icon: '!!',
        })
      }
    }
  }

  // 3. MISSING ROLES — required roles not in crew
  if (crewRoles.length > 0) {
    const crewSet = new Set(crewRoles)
    for (const rule of FLOW_RULES) {
      if (!existingPhases.has(rule.phase)) continue
      for (const needed of rule.requiredRoles) {
        if (!crewSet.has(needed)) {
          const pos = getPosition(needed)
          gaps.push({
            id: gapId(),
            severity: 'warning',
            category: 'missing_role',
            title: `No ${pos?.label} assigned`,
            description: `Phase "${rule.label}" requires a ${pos?.label} but none is in the crew roster.`,
            affectedRole: needed,
            affectedPhase: rule.phase,
            suggestedAction: `Hire/assign a ${pos?.label} (${pos?.shortLabel})`,
            autoFixable: false,
            icon: '?',
          })
        }
      }
    }

    // Check minimum headcount
    for (const pos of ORG_CHART) {
      if (pos.minRequired === 0) continue
      const count = crewRoles.filter(r => r === pos.role).length
      if (count < pos.minRequired) {
        gaps.push({
          id: gapId(),
          severity: count === 0 ? 'critical' : 'warning',
          category: 'resource_shortfall',
          title: `${pos.label}: ${count}/${pos.minRequired}`,
          description: `Project needs minimum ${pos.minRequired} ${pos.label}(s) but only ${count} assigned.`,
          affectedRole: pos.role,
          suggestedAction: `Add ${pos.minRequired - count} more ${pos.label}(s)`,
          autoFixable: false,
          icon: count === 0 ? '!!' : '!',
        })
      }
    }
  }

  // 4. APPROVAL GATES — check if approvers are available
  for (const rule of FLOW_RULES) {
    if (!existingPhases.has(rule.phase)) continue
    if (crewRoles.length === 0) continue
    const crewSet = new Set(crewRoles)
    for (const approver of rule.approvedBy) {
      if (!crewSet.has(approver)) {
        const pos = getPosition(approver)
        gaps.push({
          id: gapId(),
          severity: 'warning',
          category: 'approval_missing',
          title: `No ${pos?.shortLabel} to approve ${rule.label}`,
          description: `"${rule.label}" requires sign-off by ${pos?.label} but none assigned.`,
          affectedPhase: rule.phase,
          affectedRole: approver,
          suggestedAction: `Assign ${pos?.label} for ${rule.label} approval`,
          autoFixable: false,
          icon: '!',
        })
      }
    }
  }

  // 5. TIMELINE CONFLICTS — overlapping phases that shouldn't overlap
  for (const task of tasks) {
    const fp = mapTaskToFlow(task)
    if (!fp) continue
    const rule = getFlowRule(fp)
    if (!rule) continue

    for (const pred of rule.predecessors) {
      const predTasks = tasks.filter(t => mapTaskToFlow(t) === pred)
      for (const pt of predTasks) {
        if (pt.status !== 'complete' && task.status === 'in_progress') {
          gaps.push({
            id: gapId(),
            severity: 'warning',
            category: 'timeline_conflict',
            title: `${task.title} started before ${pt.title} complete`,
            description: `"${task.title}" is in progress but prerequisite "${pt.title}" is not yet complete (${pt.progress}%).`,
            affectedPhase: fp,
            suggestedAction: `Complete "${pt.title}" or accept risk of rework`,
            autoFixable: false,
            icon: '!',
          })
        }
      }
    }
  }

  // 6. DELIVERABLE CHECKS — important outputs that need tracking
  for (const rule of FLOW_RULES) {
    if (!existingPhases.has(rule.phase)) continue
    const phaseTasks = tasks.filter(t => mapTaskToFlow(t) === rule.phase)
    const completeTasks = phaseTasks.filter(t => t.status === 'complete')
    if (completeTasks.length > 0 && rule.deliverables.length > 0) {
      // Check if any task has deliverable tracking
      const hasDeliverables = phaseTasks.some(t => t.deliverables && t.deliverables.length > 0)
      if (!hasDeliverables) {
        gaps.push({
          id: gapId(),
          severity: 'info',
          category: 'deliverable_missing',
          title: `${rule.label}: deliverables not tracked`,
          description: `Phase "${rule.label}" should produce: ${rule.deliverables.join(', ')}. Consider tracking these.`,
          affectedPhase: rule.phase,
          suggestedAction: `Add deliverable checklist to ${rule.label} tasks`,
          autoFixable: true,
          icon: 'i',
        })
      }
    }
  }

  return gaps
}

// ─── Resource Scaling Calculator ─────────────────────────────────────────────
// When timeline compresses: 10 months → 5 months, what changes?

export function calculateResourceScenario(
  targetMonths: number,
  tasks: Task[]
): ResourceScenario {
  const baseMonths = 10  // standard exploration program ~10 months field work
  const compressionRatio = targetMonths / baseMonths
  const gaps: WorkflowGap[] = []

  const phases: { phase: FlowPhase; weeks: number; crew: number }[] = []
  let totalCrew = 0
  let totalBudget = 0

  for (const rule of FLOW_RULES) {
    const baseWeeks = rule.durationWeeksBase
    let targetWeeks = Math.max(1, Math.round(baseWeeks * compressionRatio))

    // Some phases have hard minimums (can't compress below)
    const hardMinWeeks: Partial<Record<FlowPhase, number>> = {
      permitting: 4,          // govt approvals have fixed timelines
      heritage_clearance: 4,  // heritage surveys can't be rushed
      mobilisation: 1,
      resource_estimation: 4, // JORC has minimum review periods
      reporting: 2,
      demobilisation: 1,
    }
    const minWeeks = hardMinWeeks[rule.phase] ?? 1
    if (targetWeeks < minWeeks) targetWeeks = minWeeks

    const weeksSaved = baseWeeks - targetWeeks
    const extraResourceMultiplier = 1 + (weeksSaved * rule.resourceMultiplierPerWeekSaved)
    const baseCrew = rule.requiredRoles.length
    const neededCrew = Math.ceil(baseCrew * extraResourceMultiplier)

    phases.push({ phase: rule.phase, weeks: targetWeeks, crew: neededCrew })
    totalCrew = Math.max(totalCrew, neededCrew)
  }

  // Calculate total rigs needed
  const drillingPhase = phases.find(p => p.phase === 'drilling')
  const baseRigs = 1
  let totalRigs = baseRigs
  if (compressionRatio < 0.7) totalRigs = 2
  if (compressionRatio < 0.4) totalRigs = 3

  // Budget scaling (non-linear — compressed timelines cost more per unit)
  const baseBudget = 385000  // sum of mock task budgets
  const costPremium = compressionRatio < 1 ? 1 + (1 - compressionRatio) * 0.6 : 1
  totalBudget = Math.round(baseBudget * costPremium)

  // Generate compression-specific gaps
  if (compressionRatio < 0.6) {
    gaps.push({
      id: gapId(), severity: 'critical', category: 'resource_shortfall',
      title: `Extreme compression: ${targetMonths}mo is very aggressive`,
      description: `Compressing from ${baseMonths} to ${targetMonths} months requires ${totalRigs} rigs, significantly more crew, and higher costs. Risk of quality issues.`,
      suggestedAction: 'Consider phased approach or accept higher risk/cost',
      autoFixable: false, icon: '!!',
    })
  }

  if (totalRigs > baseRigs) {
    gaps.push({
      id: gapId(), severity: 'warning', category: 'resource_shortfall',
      title: `Need ${totalRigs} drill rigs (up from ${baseRigs})`,
      description: `To complete drilling in ${drillingPhase?.weeks} weeks instead of ${FLOW_RULES.find(r => r.phase === 'drilling')?.durationWeeksBase}, need ${totalRigs} rigs running simultaneously.`,
      affectedPhase: 'drilling',
      suggestedAction: `Contract ${totalRigs - baseRigs} additional rig(s)`,
      autoFixable: false, icon: '!',
    })

    // More rigs = more crew
    const extraDrillers = (totalRigs - baseRigs) * 2  // driller + offsider per rig per shift
    const extraGeos = totalRigs > 2 ? 2 : 1
    gaps.push({
      id: gapId(), severity: 'warning', category: 'resource_shortfall',
      title: `Need ${extraDrillers} extra drillers + ${extraGeos} extra geologists`,
      description: `Each additional rig needs a driller+offsider per shift plus geological coverage.`,
      affectedPhase: 'drilling',
      suggestedAction: `Hire ${extraDrillers} drillers/offsiders and ${extraGeos} geologists`,
      autoFixable: false, icon: '!',
    })
  }

  // Night shift implications
  if (compressionRatio < 0.8) {
    gaps.push({
      id: gapId(), severity: 'info', category: 'resource_shortfall',
      title: 'Night shift drilling required',
      description: `To meet ${targetMonths}-month target, 24-hour drilling operations needed. Requires double crew for drill team.`,
      affectedPhase: 'drilling',
      suggestedAction: 'Set up day/night shift rotation (2 weeks on / 1 week off)',
      autoFixable: false, icon: 'i',
    })
  }

  // Lab turnaround pressure
  if (compressionRatio < 0.7) {
    gaps.push({
      id: gapId(), severity: 'warning', category: 'timeline_conflict',
      title: 'Lab turnaround may bottleneck',
      description: `Compressed timeline means more samples arriving at lab simultaneously. Standard 4-6 week turnaround may not be achievable.`,
      affectedPhase: 'assay_qaqc',
      suggestedAction: 'Negotiate rush processing with lab or use multiple labs',
      autoFixable: false, icon: '!',
    })
  }

  // Calculate total crew across all concurrent phases
  const peakCrew = phases.reduce((sum, p) => sum + p.crew, 0)
  const realisticPeakCrew = Math.ceil(peakCrew * 0.6) // ~60% phases are concurrent at peak

  return {
    label: `${targetMonths}-month scenario`,
    totalMonths: targetMonths,
    totalCrew: realisticPeakCrew,
    totalRigs,
    totalBudget,
    phases,
    gaps,
  }
}

// ─── Compare scenarios ───────────────────────────────────────────────────────

export function compareScenarios(tasks: Task[]): ResourceScenario[] {
  return [
    calculateResourceScenario(10, tasks),
    calculateResourceScenario(8, tasks),
    calculateResourceScenario(6, tasks),
    calculateResourceScenario(5, tasks),
  ]
}

// ─── Workflow HUD Renderers (Pixel Art) ──────────────────────────────────────

const SEVERITY_COLORS: Record<GapSeverity, string> = {
  critical: '#ff004d',
  warning: '#ffa300',
  info: '#29adff',
  suggestion: '#83769c',
}

// ─── Org Chart HUD ──────────────────────────────────────────────────────────

export function drawOrgChartHUD(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  highlightRole?: OrgRole
) {
  const panelW = 220
  const levels: OrgLevel[] = ['executive', 'management', 'senior', 'operational', 'support']
  const levelLabels: Record<OrgLevel, string> = {
    executive: 'EXECUTIVE', management: 'MANAGEMENT', senior: 'SENIOR',
    operational: 'OPERATIONAL', support: 'SUPPORT',
  }

  // Calculate panel height
  let totalRows = 0
  for (const lvl of levels) {
    const roles = getRolesByLevel(lvl)
    if (roles.length > 0) totalRows += 1 + roles.length
  }
  const panelH = 22 + totalRows * 10 + 8

  // Background
  ctx.fillStyle = 'rgba(6,8,15,0.94)'
  ctx.fillRect(x, y, panelW, panelH)
  ctx.strokeStyle = '#29adff'
  ctx.lineWidth = 1
  ctx.strokeRect(x, y, panelW, panelH)
  px(ctx, x, y, 3, panelH, '#29adff')

  txt(ctx, 'ORG CHART', x + 8, y + 12, '#29adff', 6)

  let cy = y + 20
  for (const lvl of levels) {
    const roles = getRolesByLevel(lvl)
    if (roles.length === 0) continue

    // Level header
    monoTxt(ctx, levelLabels[lvl], x + 8, cy + 7, '#5f574f', 7)
    cy += 10

    for (const pos of roles) {
      const isHighlight = pos.role === highlightRole
      const alpha = isHighlight ? 1.0 : 0.7

      // Role color dot
      ctx.globalAlpha = alpha
      px(ctx, x + 12, cy + 1, 5, 5, pos.color)

      // Short label
      monoTxt(ctx, pos.shortLabel, x + 20, cy + 6, isHighlight ? '#fff' : '#aaa', 8)

      // Full label
      monoTxt(ctx, pos.label, x + 48, cy + 6, isHighlight ? '#ddd' : '#777', 8)

      // Min required indicator
      if (pos.minRequired > 0) {
        monoTxt(ctx, `x${pos.minRequired}`, x + panelW - 22, cy + 6, '#5f574f', 7)
      }

      // Reporting line
      if (pos.reportsTo) {
        px(ctx, x + 9, cy + 3, 2, 1, '#333')
      }

      ctx.globalAlpha = 1
      cy += 10
    }
  }
}

// ─── Task Flow HUD ──────────────────────────────────────────────────────────

export function drawFlowHUD(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  tasks: Task[],
  frame: number
) {
  const panelW = 240
  const existingPhases = getExistingFlowPhases(tasks)
  const criticalPath = getCriticalPath()
  const panelH = 22 + FLOW_RULES.length * 14 + 8

  // Background
  ctx.fillStyle = 'rgba(6,8,15,0.94)'
  ctx.fillRect(x, y, panelW, panelH)
  ctx.strokeStyle = '#ffec27'
  ctx.lineWidth = 1
  ctx.strokeRect(x, y, panelW, panelH)
  px(ctx, x, y, 3, panelH, '#ffec27')

  txt(ctx, 'WORKFLOW', x + 8, y + 12, '#ffec27', 6)

  // Critical path label
  monoTxt(ctx, 'CRITICAL PATH', x + panelW - 78, y + 12, '#ff004d', 7)

  let cy = y + 22
  for (const rule of FLOW_RULES) {
    const exists = existingPhases.has(rule.phase)
    const isCritical = criticalPath.includes(rule.phase)
    const task = tasks.find(t => mapTaskToFlow(t) === rule.phase)

    // Status indicator
    let statusColor = '#333'     // missing
    let statusIcon = '-'
    if (exists && task) {
      if (task.status === 'complete') { statusColor = '#00e436'; statusIcon = 'v' }
      else if (task.status === 'in_progress') { statusColor = '#ffec27'; statusIcon = '>' }
      else if (task.status === 'blocked') { statusColor = '#ff004d'; statusIcon = 'x' }
      else { statusColor = '#29adff'; statusIcon = 'o' }
    } else if (!exists) {
      // Missing phase — blink if it's critical
      const blink = isCritical ? frame % 40 < 30 : true
      statusColor = blink ? '#ff004d' : '#330010'
      statusIcon = '!'
    }

    // Critical path highlight bar
    if (isCritical) {
      ctx.fillStyle = 'rgba(255,0,77,0.08)'
      ctx.fillRect(x + 3, cy - 2, panelW - 6, 12)
    }

    // Status dot
    px(ctx, x + 8, cy + 1, 6, 6, statusColor)
    monoTxt(ctx, statusIcon, x + 10, cy + 6, '#000', 6)

    // Phase label
    const labelColor = exists ? (isCritical ? '#ff004d' : '#ddd') : '#555'
    monoTxt(ctx, rule.label, x + 18, cy + 7, labelColor, 8)

    // Duration
    monoTxt(ctx, `${rule.durationWeeksBase}w`, x + panelW - 24, cy + 7, '#5f574f', 7)

    // Progress bar (if task exists)
    if (task && task.status !== 'planned') {
      const barX = x + panelW - 60
      const barW = 30
      ctx.fillStyle = '#111'
      ctx.fillRect(barX, cy + 1, barW, 4)
      ctx.fillStyle = statusColor
      ctx.fillRect(barX, cy + 1, Math.round(barW * task.progress / 100), 4)
    }

    // Dependency arrows (simple left-pointing indicators)
    if (rule.predecessors.length > 0 && !exists) {
      const predsMet = rule.predecessors.every(p => {
        const pt = tasks.find(t => mapTaskToFlow(t) === p)
        return pt?.status === 'complete'
      })
      if (predsMet) {
        monoTxt(ctx, 'READY', x + panelW - 60, cy + 7, '#00e436', 7)
      }
    }

    cy += 14
  }
}

// ─── Gap Detection HUD ──────────────────────────────────────────────────────

export function drawGapHUD(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  gaps: WorkflowGap[],
  frame: number,
  scrollOffset: number = 0
) {
  const panelW = 260
  const maxVisible = 8
  const visibleGaps = gaps.slice(scrollOffset, scrollOffset + maxVisible)
  const panelH = 26 + visibleGaps.length * 22 + 16

  // Background
  ctx.fillStyle = 'rgba(6,8,15,0.94)'
  ctx.fillRect(x, y, panelW, panelH)

  // Border color based on worst severity
  const worstSev = gaps.reduce<GapSeverity>((worst, g) => {
    const order: GapSeverity[] = ['suggestion', 'info', 'warning', 'critical']
    return order.indexOf(g.severity) > order.indexOf(worst) ? g.severity : worst
  }, 'suggestion')
  const borderColor = SEVERITY_COLORS[worstSev]

  ctx.strokeStyle = borderColor
  ctx.lineWidth = 1
  ctx.strokeRect(x, y, panelW, panelH)
  px(ctx, x, y, 3, panelH, borderColor)

  // Header
  const blink = worstSev === 'critical' ? frame % 30 < 22 : true
  if (blink) {
    txt(ctx, `GAP ANALYSIS (${gaps.length})`, x + 8, y + 12, borderColor, 6)
  }

  // Severity summary
  const counts = {
    critical: gaps.filter(g => g.severity === 'critical').length,
    warning: gaps.filter(g => g.severity === 'warning').length,
    info: gaps.filter(g => g.severity === 'info').length,
    suggestion: gaps.filter(g => g.severity === 'suggestion').length,
  }
  let sx = x + panelW - 90
  if (counts.critical > 0) {
    px(ctx, sx, y + 6, 6, 6, '#ff004d')
    monoTxt(ctx, `${counts.critical}`, sx + 8, y + 12, '#ff004d', 7)
    sx += 20
  }
  if (counts.warning > 0) {
    px(ctx, sx, y + 6, 6, 6, '#ffa300')
    monoTxt(ctx, `${counts.warning}`, sx + 8, y + 12, '#ffa300', 7)
    sx += 20
  }
  if (counts.info > 0) {
    px(ctx, sx, y + 6, 6, 6, '#29adff')
    monoTxt(ctx, `${counts.info}`, sx + 8, y + 12, '#29adff', 7)
    sx += 20
  }

  // Gap list
  let cy = y + 22
  for (const gap of visibleGaps) {
    const color = SEVERITY_COLORS[gap.severity]
    const isBlinking = gap.severity === 'critical' && frame % 30 > 22

    if (!isBlinking) {
      // Icon
      monoTxt(ctx, gap.icon, x + 8, cy + 7, color, 9)

      // Title
      monoTxt(ctx, gap.title.slice(0, 35), x + 22, cy + 7, color, 8)

      // Action hint
      monoTxt(ctx, gap.suggestedAction.slice(0, 38), x + 22, cy + 16, '#5f574f', 7)
    }

    cy += 22
  }

  // Scroll indicator
  if (gaps.length > maxVisible) {
    monoTxt(ctx, `${scrollOffset + 1}-${Math.min(scrollOffset + maxVisible, gaps.length)} of ${gaps.length}`, x + panelW - 60, y + panelH - 8, '#5f574f', 7)
  }
}

// ─── Resource Scenario HUD ──────────────────────────────────────────────────

export function drawScenarioHUD(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  scenarios: ResourceScenario[],
  activeIndex: number = 0,
  frame: number
) {
  const panelW = 280
  const panelH = 22 + scenarios.length * 40 + 8

  // Background
  ctx.fillStyle = 'rgba(6,8,15,0.94)'
  ctx.fillRect(x, y, panelW, panelH)
  ctx.strokeStyle = '#00e436'
  ctx.lineWidth = 1
  ctx.strokeRect(x, y, panelW, panelH)
  px(ctx, x, y, 3, panelH, '#00e436')

  txt(ctx, 'RESOURCE SCENARIOS', x + 8, y + 12, '#00e436', 6)

  let cy = y + 22
  for (let i = 0; i < scenarios.length; i++) {
    const sc = scenarios[i]!
    const isActive = i === activeIndex
    const isBase = i === 0

    // Highlight active
    if (isActive) {
      ctx.fillStyle = 'rgba(0,228,54,0.06)'
      ctx.fillRect(x + 3, cy - 2, panelW - 6, 36)
    }

    // Scenario label
    const labelColor = isActive ? '#00e436' : '#777'
    monoTxt(ctx, sc.label, x + 8, cy + 8, labelColor, 9)
    if (isBase) monoTxt(ctx, 'BASE', x + 100, cy + 8, '#5f574f', 7)

    // Metrics row
    const my = cy + 18

    // Crew
    monoTxt(ctx, `Crew:${sc.totalCrew}`, x + 8, my, isActive ? '#ddd' : '#777', 8)

    // Rigs
    const rigColor = sc.totalRigs > 1 ? '#ffa300' : '#aaa'
    monoTxt(ctx, `Rigs:${sc.totalRigs}`, x + 60, my, rigColor, 8)

    // Budget
    const budgetStr = `$${Math.round(sc.totalBudget / 1000)}k`
    monoTxt(ctx, budgetStr, x + 110, my, isActive ? '#ffec27' : '#777', 8)

    // Gap count
    const gapCount = sc.gaps.length
    if (gapCount > 0) {
      const gapColor = sc.gaps.some(g => g.severity === 'critical') ? '#ff004d' : '#ffa300'
      const blink = sc.gaps.some(g => g.severity === 'critical') ? frame % 30 < 22 : true
      if (blink) {
        monoTxt(ctx, `${gapCount} gaps`, x + 160, my, gapColor, 8)
      }
    } else {
      monoTxt(ctx, 'OK', x + 160, my, '#00e436', 8)
    }

    // Compression bar
    const barX = x + 200
    const barW = panelW - barX - 12 + x
    ctx.fillStyle = '#111'
    ctx.fillRect(barX, cy + 4, barW, 6)
    const comprPct = sc.totalMonths / 10
    const fillColor = comprPct < 0.6 ? '#ff004d' : comprPct < 0.8 ? '#ffa300' : '#00e436'
    ctx.fillStyle = fillColor
    ctx.fillRect(barX, cy + 4, Math.round(barW * comprPct), 6)

    cy += 40
  }
}
