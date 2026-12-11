import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, getErrorMessage } from '../lib/api'
import type {
  BlindSpotResponse,
  DiscoveryHistoryResponse,
  GraphResponse,
  Project,
  ProjectCreate,
  QuestionRankingResponse,
} from '../lib/types'
import { useSystem } from './SystemContext'

export interface Intelligence {
  graph: GraphResponse | null
  blindspots: BlindSpotResponse | null
  ranking: QuestionRankingResponse | null
  history: DiscoveryHistoryResponse | null
}

const EMPTY_INTEL: Intelligence = { graph: null, blindspots: null, ranking: null, history: null }

interface RefreshOptions {
  /** Re-run BlindSpot detection (mutating). Only at explicit refresh points. */
  detect?: boolean
  /** Use an already-fetched detection result instead of calling detect again. */
  blindspots?: BlindSpotResponse
}

interface ProjectState {
  projects: Project[]
  projectsLoading: boolean
  projectsError: string | null
  reloadProjects: () => Promise<void>
  createProject: (data: ProjectCreate) => Promise<Project>

  selectedId: string | null
  project: Project | null
  selectProject: (id: string | null) => void

  intel: Intelligence
  intelLoading: boolean
  intelError: string | null
  lastUpdated: number | null
  refresh: (opts?: RefreshOptions) => Promise<void>
}

const ProjectContext = createContext<ProjectState | null>(null)
// Only the project identifier is stored — never conversation content.
const STORAGE_KEY = 'blindspot.selectedProjectId'

export function ProjectProvider({ children }: { children: ReactNode }) {
  const { connection } = useSystem()
  const [projects, setProjects] = useState<Project[]>([])
  const [projectsLoading, setProjectsLoading] = useState(true)
  const [projectsError, setProjectsError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(() => localStorage.getItem(STORAGE_KEY))
  const [intel, setIntel] = useState<Intelligence>(EMPTY_INTEL)
  const [intelLoading, setIntelLoading] = useState(false)
  const [intelError, setIntelError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)

  // Monotonic generation guards against stale responses when switching projects.
  const generation = useRef(0)
  const selectedRef = useRef(selectedId)
  selectedRef.current = selectedId

  const reloadProjects = useCallback(async () => {
    setProjectsLoading(true)
    try {
      const list = await api.listProjects()
      setProjects(list)
      setProjectsError(null)
    } catch (e) {
      setProjectsError(getErrorMessage(e))
    } finally {
      setProjectsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (connection === 'online') void reloadProjects()
  }, [connection, reloadProjects])

  const selectProject = useCallback((id: string | null) => {
    generation.current++
    setSelectedId(id)
    setIntel(EMPTY_INTEL)
    setIntelError(null)
    setLastUpdated(null)
    if (id) localStorage.setItem(STORAGE_KEY, id)
    else localStorage.removeItem(STORAGE_KEY)
  }, [])

  const createProject = useCallback(
    async (data: ProjectCreate) => {
      const created = await api.createProject(data)
      setProjects((p) => [...p.filter((x) => x.id !== created.id), created])
      selectProject(created.id)
      return created
    },
    [selectProject],
  )

  const refresh = useCallback(async (opts: RefreshOptions = {}) => {
    const id = selectedRef.current
    if (!id) return
    const gen = ++generation.current
    setIntelLoading(true)
    setIntelError(null)
    try {
      let blindspots: BlindSpotResponse | null = opts.blindspots ?? null
      if (!blindspots && opts.detect) {
        blindspots = await api.detectBlindSpots(id)
      }
      if (gen !== generation.current) return
      const [graph, ranking, history] = await Promise.allSettled([
        api.getGraph(id),
        api.rankQuestions(id),
        api.history(id),
      ])
      if (gen !== generation.current) return
      setIntel((prev) => ({
        graph: graph.status === 'fulfilled' ? graph.value : prev.graph,
        ranking: ranking.status === 'fulfilled' ? ranking.value : prev.ranking,
        history: history.status === 'fulfilled' ? history.value : prev.history,
        blindspots: blindspots ?? prev.blindspots,
      }))
      const failed = [graph, ranking, history].find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined
      if (failed) setIntelError(getErrorMessage(failed.reason))
      setLastUpdated(Date.now())
    } catch (e) {
      if (gen === generation.current) setIntelError(getErrorMessage(e))
    } finally {
      if (gen === generation.current) setIntelLoading(false)
    }
  }, [])

  // Load intelligence once when a project becomes selected (and backend is reachable).
  // Detection runs once here so BlindSpot statuses are available; answer overrides are preserved by the backend.
  useEffect(() => {
    if (selectedId && connection === 'online') void refresh({ detect: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, connection === 'online'])

  const project = useMemo(() => projects.find((p) => p.id === selectedId) ?? null, [projects, selectedId])

  // Clear a stale stored selection that no longer exists on the backend.
  useEffect(() => {
    if (!projectsLoading && !projectsError && selectedId && projects.length > 0 && !project) selectProject(null)
  }, [projectsLoading, projectsError, selectedId, projects, project, selectProject])

  const value = useMemo<ProjectState>(
    () => ({
      projects,
      projectsLoading,
      projectsError,
      reloadProjects,
      createProject,
      selectedId,
      project,
      selectProject,
      intel,
      intelLoading,
      intelError,
      lastUpdated,
      refresh,
    }),
    [projects, projectsLoading, projectsError, reloadProjects, createProject, selectedId, project, selectProject, intel, intelLoading, intelError, lastUpdated, refresh],
  )

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useProject(): ProjectState {
  const ctx = useContext(ProjectContext)
  if (!ctx) throw new Error('useProject must be used inside ProjectProvider')
  return ctx
}
