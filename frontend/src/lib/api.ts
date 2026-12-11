import axios, { AxiosError } from 'axios'
import type {
  AnswerRequest,
  AnswerResponse,
  BlindSpotResponse,
  Capabilities,
  DiscoveryHistoryResponse,
  ExtractedContext,
  ExtractionRequest,
  ExtractionResponse,
  GraphBuildResponse,
  GraphResponse,
  Health,
  ModelsResponse,
  PrivacyStatus,
  Project,
  ProjectCreate,
  QuestionRankingResponse,
  SystemResources,
} from './types'

export const API_BASE_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || 'http://127.0.0.1:8000'

// Backend Ollama timeout is 300s; leave headroom for sanitization + validation.
const LOCAL_INFERENCE_TIMEOUT_MS = 330_000
const GRAPH_OPERATION_TIMEOUT_MS = 120_000

const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
})

/** Normalizes FastAPI / network errors into a readable message. Never includes request bodies. */
export function getErrorMessage(error: unknown): string {
  if (axios.isCancel(error)) return 'Request was cancelled.'
  if (error instanceof AxiosError) {
    if (error.code === 'ECONNABORTED') return 'The request timed out. Local processing may still be busy.'
    if (!error.response) return `Cannot reach the BlindSpot API at ${API_BASE_URL}.`
    const detail = (error.response.data as { detail?: unknown } | undefined)?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) {
      return detail
        .map((d: { loc?: unknown[]; msg?: string }) => {
          const field = Array.isArray(d.loc) ? d.loc.filter((p) => p !== 'body').join('.') : ''
          return field ? `${field}: ${d.msg ?? 'invalid'}` : (d.msg ?? 'Invalid request')
        })
        .join('; ')
    }
    return `Request failed with status ${error.response.status}.`
  }
  if (error instanceof Error) return error.message
  return 'Unexpected error.'
}

type Opts = { signal?: AbortSignal }

export const api = {
  health: (o?: Opts) => http.get<Health>('/health', { ...o, timeout: 5_000 }).then((r) => r.data),

  // Projects
  listProjects: (o?: Opts) => http.get<Project[]>('/api/projects', o).then((r) => r.data),
  getProject: (id: string, o?: Opts) => http.get<Project>(`/api/projects/${id}`, o).then((r) => r.data),
  createProject: (data: ProjectCreate) => http.post<Project>('/api/projects', data).then((r) => r.data),

  // Intelligence
  capabilities: (o?: Opts) => http.get<Capabilities>('/api/intelligence/capabilities', o).then((r) => r.data),
  models: (o?: Opts) => http.get<ModelsResponse>('/api/intelligence/models', o).then((r) => r.data),
  extract: (projectId: string, data: ExtractionRequest, o?: Opts) =>
    http
      .post<ExtractionResponse>(`/api/intelligence/projects/${projectId}/extract`, data, {
        ...o,
        timeout: LOCAL_INFERENCE_TIMEOUT_MS,
      })
      .then((r) => r.data),

  // Graph
  buildGraph: (projectId: string, context: ExtractedContext, o?: Opts) =>
    http
      .post<GraphBuildResponse>(`/api/graph/projects/${projectId}/build`, { context }, {
        ...o,
        timeout: GRAPH_OPERATION_TIMEOUT_MS,
      })
      .then((r) => r.data),
  getGraph: (projectId: string, o?: Opts) =>
    http.get<GraphResponse>(`/api/graph/projects/${projectId}`, { ...o, timeout: GRAPH_OPERATION_TIMEOUT_MS }).then((r) => r.data),

  // BlindSpots (mutating: persists BlindSpot/Question/Risk nodes; call only on explicit refresh points)
  detectBlindSpots: (projectId: string, o?: Opts) =>
    http
      .post<BlindSpotResponse>(`/api/blindspots/projects/${projectId}/detect`, undefined, {
        ...o,
        timeout: GRAPH_OPERATION_TIMEOUT_MS,
      })
      .then((r) => r.data),

  // Questions
  rankQuestions: (projectId: string, o?: Opts) =>
    http
      .get<QuestionRankingResponse>(`/api/questions/projects/${projectId}/rank`, { ...o, timeout: GRAPH_OPERATION_TIMEOUT_MS })
      .then((r) => r.data),

  // Continuous discovery
  submitAnswer: (projectId: string, questionId: string, data: AnswerRequest) =>
    http
      .post<AnswerResponse>(`/api/discovery/projects/${projectId}/questions/${questionId}/answer`, data, {
        timeout: GRAPH_OPERATION_TIMEOUT_MS,
      })
      .then((r) => r.data),
  history: (projectId: string, o?: Opts) =>
    http.get<DiscoveryHistoryResponse>(`/api/discovery/projects/${projectId}/history`, o).then((r) => r.data),

  // Privacy & system
  privacyStatus: (o?: Opts) => http.get<PrivacyStatus>('/api/privacy/status', o).then((r) => r.data),
  systemResources: (o?: Opts) => http.get<SystemResources>('/api/system/resources', o).then((r) => r.data),
}

// Backend limits (schemas): keep in one place.
export const LIMITS = {
  extractionMin: 10,
  extractionMax: 5000,
  answerMin: 3,
  answerMax: 5000,
  projectName: [2, 120] as const,
  projectIndustry: [2, 100] as const,
  projectGoal: [5, 2000] as const,
}
