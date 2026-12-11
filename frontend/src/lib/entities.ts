import type { DiscoveryStatus } from './types'

export type EntityType =
  | 'Project'
  | 'Goal'
  | 'Requirement'
  | 'System'
  | 'Constraint'
  | 'Decision'
  | 'Stakeholder'
  | 'Evidence'
  | 'BlindSpot'
  | 'Question'
  | 'Risk'
  | 'Answer'

// Shape is the secondary encoding: 12 types exceed what color alone can separate.
export const ENTITY_META: Record<EntityType, { color: string; shape: string; size: number; plural: string }> = {
  Project: { color: '#8B5CF6', shape: 'star', size: 58, plural: 'Projects' },
  Goal: { color: '#22D3EE', shape: 'ellipse', size: 36, plural: 'Goals' },
  Requirement: { color: '#60A5FA', shape: 'round-rectangle', size: 34, plural: 'Requirements' },
  System: { color: '#6366F1', shape: 'hexagon', size: 38, plural: 'Systems' },
  Constraint: { color: '#FBBF24', shape: 'octagon', size: 34, plural: 'Constraints' },
  Decision: { color: '#C084FC', shape: 'pentagon', size: 36, plural: 'Decisions' },
  Stakeholder: { color: '#14B8A6', shape: 'barrel', size: 34, plural: 'Stakeholders' },
  Evidence: { color: '#34D399', shape: 'round-tag', size: 18, plural: 'Evidence' },
  BlindSpot: { color: '#FB7185', shape: 'diamond', size: 44, plural: 'BlindSpots' },
  Question: { color: '#C4B5FD', shape: 'round-diamond', size: 26, plural: 'Questions' },
  Risk: { color: '#FB923C', shape: 'triangle', size: 30, plural: 'Risks' },
  Answer: { color: '#A3E635', shape: 'vee', size: 28, plural: 'Answers' },
}

export const ENTITY_ORDER: EntityType[] = [
  'Project',
  'Goal',
  'Requirement',
  'System',
  'Constraint',
  'Decision',
  'Stakeholder',
  'Evidence',
  'BlindSpot',
  'Question',
  'Risk',
  'Answer',
]

export const CONTEXT_TYPES: EntityType[] = ['Goal', 'Requirement', 'System', 'Constraint', 'Decision', 'Stakeholder']

export function entityMeta(type: string) {
  return ENTITY_META[type as EntityType] ?? { color: '#94A3B8', shape: 'ellipse', size: 28, plural: type }
}

export const STATUS_META: Record<DiscoveryStatus, { label: string; color: string; description: string }> = {
  open: { label: 'Open', color: '#FBBF24', description: 'More information is required.' },
  clarified: { label: 'Clarified', color: '#34D399', description: 'The missing information has been clarified.' },
  blocked: { label: 'Blocked', color: '#FB7185', description: 'A confirmed obstacle remains.' },
}

export const SEVERITY_META: Record<number, { label: string; color: string }> = {
  3: { label: 'Critical', color: '#FB7185' },
  2: { label: 'High', color: '#FB923C' },
  1: { label: 'Medium', color: '#FBBF24' },
}

export function severityMeta(severity: number) {
  return SEVERITY_META[severity] ?? { label: `Severity ${severity}`, color: '#94A3B8' }
}

export const RELATIONSHIP_LABELS: Record<string, string> = {
  HAS_GOAL: 'has goal',
  HAS_REQUIREMENT: 'has requirement',
  USES_SYSTEM: 'uses system',
  HAS_CONSTRAINT: 'has constraint',
  HAS_DECISION: 'has decision',
  HAS_STAKEHOLDER: 'has stakeholder',
  SUPPORTED_BY: 'supported by',
  HAS_BLINDSPOT: 'has blindspot',
  RESOLVED_BY: 'resolved by',
  INTRODUCES: 'introduces',
  DEPENDS_ON: 'depends on',
  HAS_ANSWER: 'has answer',
}

export function relLabel(type: string) {
  return RELATIONSHIP_LABELS[type] ?? type.toLowerCase().replace(/_/g, ' ')
}
