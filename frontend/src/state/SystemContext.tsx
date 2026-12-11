import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, getErrorMessage } from '../lib/api'
import type { Capabilities, OllamaModel } from '../lib/types'

export type ConnectionState = 'checking' | 'online' | 'offline'

interface SystemState {
  connection: ConnectionState
  capabilities: Capabilities | null
  capabilitiesError: string | null
  models: OllamaModel[]
  modelsError: string | null
  modelsLoading: boolean
  refreshCapabilities: () => Promise<void>
  refreshModels: () => Promise<void>
}

const SystemContext = createContext<SystemState | null>(null)

const HEALTH_INTERVAL_MS = 15_000

export function SystemProvider({ children }: { children: ReactNode }) {
  const [connection, setConnection] = useState<ConnectionState>('checking')
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null)
  const [capabilitiesError, setCapabilitiesError] = useState<string | null>(null)
  const [models, setModels] = useState<OllamaModel[]>([])
  const [modelsError, setModelsError] = useState<string | null>(null)
  const [modelsLoading, setModelsLoading] = useState(false)

  const refreshCapabilities = useCallback(async () => {
    try {
      setCapabilities(await api.capabilities())
      setCapabilitiesError(null)
    } catch (e) {
      setCapabilitiesError(getErrorMessage(e))
    }
  }, [])

  const refreshModels = useCallback(async () => {
    setModelsLoading(true)
    try {
      const res = await api.models()
      setModels(res.models)
      setModelsError(null)
    } catch (e) {
      setModels([])
      setModelsError(getErrorMessage(e))
    } finally {
      setModelsLoading(false)
    }
  }, [])

  // Lightweight health polling (pauses while the tab is hidden).
  useEffect(() => {
    let cancelled = false
    let prev: ConnectionState = 'checking'
    const check = async () => {
      if (document.hidden) return
      try {
        await api.health()
        if (!cancelled) {
          setConnection('online')
          if (prev !== 'online') {
            void refreshCapabilities()
            void refreshModels()
          }
          prev = 'online'
        }
      } catch {
        if (!cancelled) {
          setConnection('offline')
          prev = 'offline'
        }
      }
    }
    void check()
    const t = window.setInterval(check, HEALTH_INTERVAL_MS)
    return () => {
      cancelled = true
      window.clearInterval(t)
    }
  }, [refreshCapabilities, refreshModels])

  const value = useMemo(
    () => ({
      connection,
      capabilities,
      capabilitiesError,
      models,
      modelsError,
      modelsLoading,
      refreshCapabilities,
      refreshModels,
    }),
    [connection, capabilities, capabilitiesError, models, modelsError, modelsLoading, refreshCapabilities, refreshModels],
  )

  return <SystemContext.Provider value={value}>{children}</SystemContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSystem(): SystemState {
  const ctx = useContext(SystemContext)
  if (!ctx) throw new Error('useSystem must be used inside SystemProvider')
  return ctx
}
