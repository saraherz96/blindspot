// Types mirror backend Pydantic schemas in backend/app/schemas/*.py
// and the untyped dict responses in backend/app/api/*.py.

export interface Health {
  status: string
  service: string
}

// --- Projects (schemas/project.py)
export interface ProjectCreate {
  name: string
  industry: string
  goal: string
}

export interface Project {
  id: string
  name: string
  industry: string
  goal: string
  status: string
  privacy_mode: string
}

// --- Intelligence (api/intelligence.py + intelligence/system_detector.py)
export type InferenceMode = 'local_full' | 'local_lite' | 'graph_only'

export interface Capabilities {
  total_ram_gb: number
  available_ram_gb: number
  memory_usage_percent: number
  cpu_cores: number | null
  logical_processors: number | null
  recommended_mode: InferenceMode | string
  recommended_model: string | null
  recommendation_is_estimate: boolean
  ollama_available: boolean
  cloud_fallback_enabled: boolean
}

// Raw Ollama /api/tags entries are passed through by the backend.
export interface OllamaModel {
  name: string
  model?: string
  size?: number
  modified_at?: string
  details?: {
    family?: string
    parameter_size?: string
    quantization_level?: string
    format?: string
  }
  capabilities?: string[]
}

export interface ModelsResponse {
  models: OllamaModel[]
}

export interface SystemResources {
  total_ram_gb: number
  available_ram_gb: number
  cpu_count: number | null
  memory_usage_percent: number
}

// --- Extraction (schemas/extraction.py)
export interface ContextItem {
  title: string
  description: string
  evidence: string
}

export interface ExtractedContext {
  goals: ContextItem[]
  requirements: ContextItem[]
  systems: ContextItem[]
  constraints: ContextItem[]
  decisions: ContextItem[]
  stakeholders: ContextItem[]
}

export interface PrivacyReport {
  sensitive_items_detected?: number
  unique_sensitive_items?: number
  categories?: Record<string, number>
  processing_mode?: string
  external_api_used?: boolean
}

export interface ExtractionRequest {
  text: string
  model: string
}

export interface ExtractionResponse {
  project_id: string
  model: string
  processing_mode: 'local'
  processing_time_seconds: number
  privacy_report: PrivacyReport
  context: ExtractedContext
}

// --- Graph (schemas/graph.py)
export interface GraphNode {
  id: string
  label: string
  type: string
  description: string
}

export interface GraphEdge {
  id: string
  source: string
  target: string
  type: string
}

export interface GraphResponse {
  project_id: string
  nodes: GraphNode[]
  edges: GraphEdge[]
  total_nodes: number
  total_edges: number
}

export interface GraphBuildResponse {
  project_id: string
  status: string
  processed_items: number
  total_nodes: number
  total_edges: number
  storage: string
  persistent: boolean
}

// --- BlindSpots (schemas/blindspot.py)
export type DiscoveryStatus = 'open' | 'clarified' | 'blocked'

export interface BlindSpot {
  id: string
  rule_id: string
  title: string
  category: string
  severity: number
  severity_label: string
  status: DiscoveryStatus
  question: string
  impact: string
  affected_nodes: string[]
  evidence_ids: string[]
}

export interface BlindSpotResponse {
  project_id: string
  total_blindspots: number
  open: number
  clarified: number
  blocked: number
  critical: number
  high: number
  medium: number
  blindspots: BlindSpot[]
  engine: string
}

// --- Questions (schemas/question.py)
export interface AffectedEntity {
  id: string
  title: string
  type: string
}

export interface ScoreBreakdown {
  severity_score: number
  decision_score: number
  goal_score: number
  requirement_score: number
  total: number
}

export interface RankedQuestion {
  id: string
  blindspot_id: string
  rule_id: string
  title: string
  question: string
  category: string
  severity: number
  priority_score: number
  priority_level: string
  status: string
  impact: string
  explanation: string
  score_breakdown: ScoreBreakdown
  affected_requirements: AffectedEntity[]
  affected_decisions: AffectedEntity[]
  affected_goals: AffectedEntity[]
  affected_systems: AffectedEntity[]
  related_risks: AffectedEntity[]
  supporting_evidence: AffectedEntity[]
}

export interface QuestionRankingResponse {
  project_id: string
  total_questions: number
  unanswered_questions: number
  answered_questions: number
  discovery_completeness: number
  next_best_question: RankedQuestion | null
  ranked_questions: RankedQuestion[]
  engine: string
}

// --- Continuous discovery (schemas/discovery.py)
export interface AnswerRequest {
  answer: string
  outcome?: DiscoveryStatus | null
}

export interface AnswerRecord {
  id: string
  question_id: string
  answer: string
  status: DiscoveryStatus
  created_at: string
}

export interface AnswerResponse {
  project_id: string
  question_id: string
  blindspot_id: string
  answer_id: string
  previous_status: string
  new_status: DiscoveryStatus
  question_status: string
  risk_status: string
  classification_mode: string
  privacy_report: PrivacyReport
  discovery_completeness: number
  total_questions: number
  answered_questions: number
  unanswered_questions: number
  next_best_question: RankedQuestion | null
  message: string
}

export interface DiscoveryHistoryResponse {
  project_id: string
  total_answers: number
  answers: AnswerRecord[]
}

// --- Privacy (api/privacy.py)
export interface PrivacyStatus {
  processing_mode: string
  masking_method: string
  sensitive_data_masking: boolean
  raw_input_persisted_by_service: boolean
  external_api_used_by_service: boolean
  database_type: string
  encryption_at_rest: boolean
  security_level: string
  supported_categories: string[]
}
