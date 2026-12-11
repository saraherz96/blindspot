import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, getErrorMessage } from '../lib/api'
import type { BlindSpotResponse, ExtractionResponse, GraphBuildResponse, QuestionRankingResponse } from '../lib/types'
import { useProject } from './ProjectContext'

export type StageId = 'sanitize' | 'extract' | 'graph' | 'detect' | 'rank'
export type StageStatus = 'pending' | 'processing' | 'completed' | 'failed'

export interface StageState {
  status: StageStatus
  detail?: string
  error?: string
  startedAt?: number
  durationMs?: number
}

export const STAGE_ORDER: StageId[] = ['sanitize', 'extract', 'graph', 'detect', 'rank']

const initialStages = (): Record<StageId, StageState> => ({
  sanitize: { status: 'pending' },
  extract: { status: 'pending' },
  graph: { status: 'pending' },
  detect: { status: 'pending' },
  rank: { status: 'pending' },
})

interface PipelineResults {
  extraction: ExtractionResponse | null
  build: GraphBuildResponse | null
  detection: BlindSpotResponse | null
  ranking: QuestionRankingResponse | null
}

interface DiscoveryState {
  // Conversation text is held in memory only. It is never written to browser storage.
  text: string
  setText: (t: string) => void
  model: string
  setModel: (m: string) => void
  stages: Record<StageId, StageState>
  results: PipelineResults
  running: boolean
  hasFailure: boolean
  completed: boolean
  run: () => Promise<void>
  retry: () => Promise<void>
  reset: () => void
}

const DiscoveryContext = createContext<DiscoveryState | null>(null)

const EMPTY_RESULTS: PipelineResults = { extraction: null, build: null, detection: null, ranking: null }

export function DiscoveryProvider({ children }: { children: ReactNode }) {
  const { selectedId, refresh } = useProject()
  const [text, setText] = useState('')
  const [model, setModel] = useState('')
  const [stages, setStages] = useState(initialStages)
  const [results, setResults] = useState<PipelineResults>(EMPTY_RESULTS)
  const [running, setRunning] = useState(false)
  const runId = useRef(0)
  const resultsRef = useRef(results)
  resultsRef.current = results

  // Switching projects discards in-memory pipeline state (and invalidates any in-flight run).
  useEffect(() => {
    runId.current++
    setStages(initialStages())
    setResults(EMPTY_RESULTS)
    setRunning(false)
    setText('')
  }, [selectedId])

  const patch = (id: StageId, s: StageState) => setStages((prev) => ({ ...prev, [id]: s }))

  const execute = useCallback(
    async (resume: boolean) => {
      const projectId = selectedId
      if (!projectId || !model) return
      const myRun = ++runId.current
      const alive = () => myRun === runId.current
      setRunning(true)

      let { extraction, build, detection, ranking } = resume ? resultsRef.current : EMPTY_RESULTS
      if (!resume) {
        setResults(EMPTY_RESULTS)
        setStages(initialStages())
      }

      try {
        // Stages 1+2: the extraction endpoint sanitizes internally, then runs local inference.
        if (!extraction) {
          const t0 = Date.now()
          patch('sanitize', { status: 'processing', startedAt: t0, detail: 'Runs inside the extraction request' })
          patch('extract', { status: 'processing', startedAt: t0, detail: `Running ${model} locally via Ollama` })
          try {
            extraction = await api.extract(projectId, { text, model })
          } catch (e) {
            if (!alive()) return
            const msg = getErrorMessage(e)
            patch('sanitize', { status: 'failed', error: 'Not confirmed: the extraction request did not complete.' })
            patch('extract', { status: 'failed', error: msg, durationMs: Date.now() - t0 })
            return
          }
          if (!alive()) return
          const pr = extraction.privacy_report
          const masked = pr.sensitive_items_detected ?? 0
          patch('sanitize', {
            status: 'completed',
            detail: masked > 0 ? `${masked} sensitive item(s) masked before inference` : 'No sensitive patterns detected',
          })
          const c = extraction.context
          const count =
            c.goals.length + c.requirements.length + c.systems.length + c.constraints.length + c.decisions.length + c.stakeholders.length
          patch('extract', {
            status: 'completed',
            detail: `${count} evidence-verified item(s) in ${extraction.processing_time_seconds}s`,
            durationMs: extraction.processing_time_seconds * 1000,
          })
          setResults((r) => ({ ...r, extraction }))
        }

        if (!build) {
          const t0 = Date.now()
          patch('graph', { status: 'processing', startedAt: t0, detail: 'Persisting entities to Relate' })
          try {
            build = await api.buildGraph(projectId, extraction.context)
          } catch (e) {
            if (!alive()) return
            patch('graph', { status: 'failed', error: getErrorMessage(e) })
            return
          }
          if (!alive()) return
          patch('graph', {
            status: 'completed',
            detail: `${build.processed_items} item(s) merged · ${build.total_nodes} nodes · ${build.total_edges} relationships`,
            durationMs: Date.now() - t0,
          })
          setResults((r) => ({ ...r, build }))
        }

        if (!detection) {
          const t0 = Date.now()
          patch('detect', { status: 'processing', startedAt: t0, detail: 'Evaluating discovery rules over the graph' })
          try {
            detection = await api.detectBlindSpots(projectId)
          } catch (e) {
            if (!alive()) return
            patch('detect', { status: 'failed', error: getErrorMessage(e) })
            return
          }
          if (!alive()) return
          patch('detect', {
            status: 'completed',
            detail: `${detection.total_blindspots} BlindSpot(s) · ${detection.critical} critical unresolved · ${detection.blocked} blocked`,
            durationMs: Date.now() - t0,
          })
          setResults((r) => ({ ...r, detection }))
        }

        if (!ranking) {
          const t0 = Date.now()
          patch('rank', { status: 'processing', startedAt: t0, detail: 'Scoring questions by graph impact' })
          try {
            ranking = await api.rankQuestions(projectId)
          } catch (e) {
            if (!alive()) return
            patch('rank', { status: 'failed', error: getErrorMessage(e) })
            return
          }
          if (!alive()) return
          patch('rank', {
            status: 'completed',
            detail: `${ranking.unanswered_questions} unanswered question(s) ranked`,
            durationMs: Date.now() - t0,
          })
          setResults((r) => ({ ...r, ranking }))
        }

        // Sync the shared project store without re-running detection.
        await refresh({ blindspots: detection })
      } finally {
        if (alive()) setRunning(false)
      }
    },
    [selectedId, model, text, refresh],
  )

  const run = useCallback(() => execute(false), [execute])
  const retry = useCallback(() => execute(true), [execute])
  const reset = useCallback(() => {
    runId.current++
    setStages(initialStages())
    setResults(EMPTY_RESULTS)
    setRunning(false)
  }, [])

  const hasFailure = STAGE_ORDER.some((s) => stages[s].status === 'failed')
  const completed = STAGE_ORDER.every((s) => stages[s].status === 'completed')

  const value = useMemo(
    () => ({ text, setText, model, setModel, stages, results, running, hasFailure, completed, run, retry, reset }),
    [text, model, stages, results, running, hasFailure, completed, run, retry, reset],
  )

  return <DiscoveryContext.Provider value={value}>{children}</DiscoveryContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useDiscovery(): DiscoveryState {
  const ctx = useContext(DiscoveryContext)
  if (!ctx) throw new Error('useDiscovery must be used inside DiscoveryProvider')
  return ctx
}
