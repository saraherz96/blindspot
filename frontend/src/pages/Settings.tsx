import { useEffect, useState, type ReactNode } from 'react'
import { CloudOff, Cpu, HardDrive, MemoryStick, RefreshCw, Server, Sparkles } from 'lucide-react'
import { api, API_BASE_URL, getErrorMessage } from '../lib/api'
import type { SystemResources } from '../lib/types'
import { formatBytes, formatDateTime } from '../lib/format'
import { useSystem } from '../state/SystemContext'
import { Badge, Button, ErrorBanner, PageHeader, Panel, Skeleton } from '../components/ui'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/60 py-2.5 text-sm last:border-0">
      <span className="text-muted">{label}</span>
      <span className="text-right text-text">{children}</span>
    </div>
  )
}

const MODE_LABEL: Record<string, string> = { local_full: 'Local · full', local_lite: 'Local · lite', graph_only: 'Graph only' }

export default function SettingsPage() {
  const { connection, capabilities, capabilitiesError, models, modelsError, modelsLoading, refreshCapabilities, refreshModels } = useSystem()
  const [resources, setResources] = useState<SystemResources | null>(null)
  const [resError, setResError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const [r] = await Promise.all([api.systemResources(), refreshCapabilities(), refreshModels()])
      setResources(r)
      setResError(null)
    } catch (e) {
      setResError(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const memPct = resources?.memory_usage_percent ?? capabilities?.memory_usage_percent ?? null

  return (
    <>
      <PageHeader eyebrow="System" title="Settings" description="Live runtime information from the local backend."
        actions={<Button onClick={() => void load()} loading={loading} icon={<RefreshCw className="h-4 w-4" aria-hidden />}>Refresh</Button>} />
      {(resError || capabilitiesError) && <div className="mb-4"><ErrorBanner message={(resError ?? capabilitiesError)!} onRetry={() => void load()} /></div>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Backend" icon={<Server className="h-4 w-4" />}>
          <Row label="API base URL"><code className="font-mono text-xs">{API_BASE_URL}</code></Row>
          <Row label="Connection">
            <Badge color={connection === 'online' ? '#34D399' : connection === 'offline' ? '#FB7185' : '#94A3B8'}>{connection}</Badge>
          </Row>
          <Row label="Ollama">
            {capabilities ? <Badge color={capabilities.ollama_available ? '#34D399' : '#FB7185'}>{capabilities.ollama_available ? 'available' : 'unavailable'}</Badge> : '—'}
          </Row>
          <Row label="Cloud fallback">
            {capabilities ? <Badge color={capabilities.cloud_fallback_enabled ? '#FBBF24' : '#34D399'}><CloudOff className="h-3 w-3" aria-hidden />{capabilities.cloud_fallback_enabled ? 'enabled' : 'disabled'}</Badge> : '—'}
          </Row>
        </Panel>

        <Panel title="Hardware" icon={<Cpu className="h-4 w-4" />}>
          {!resources && !capabilities ? <Skeleton className="h-32" /> : (
            <>
              <Row label="Total RAM">{resources?.total_ram_gb ?? capabilities?.total_ram_gb} GB</Row>
              <Row label="Available RAM">{resources?.available_ram_gb ?? capabilities?.available_ram_gb} GB</Row>
              {memPct !== null && (
                <div className="py-2.5">
                  <div className="mb-1.5 flex justify-between text-xs"><span className="flex items-center gap-1.5 text-muted"><MemoryStick className="h-3.5 w-3.5" />Memory in use</span><span className="tabular-nums">{memPct}%</span></div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-bg">
                    <div className="h-full rounded-full transition-all" style={{ width: `${memPct}%`, background: memPct > 85 ? '#FB7185' : memPct > 70 ? '#FBBF24' : '#34D399' }} />
                  </div>
                </div>
              )}
              <Row label="Physical CPU cores">{capabilities?.cpu_cores ?? '—'}</Row>
              <Row label="Logical processors">{capabilities?.logical_processors ?? resources?.cpu_count ?? '—'}</Row>
            </>
          )}
        </Panel>

        <Panel title="Inference recommendation" icon={<Sparkles className="h-4 w-4" />}>
          {!capabilities ? <Skeleton className="h-24" /> : (
            <>
              <Row label="Recommended mode"><Badge color="#A78BFA">{MODE_LABEL[capabilities.recommended_mode] ?? capabilities.recommended_mode}</Badge></Row>
              <Row label="Recommended model">{capabilities.recommended_model ?? <span className="text-muted">none (insufficient free memory)</span>}</Row>
              {capabilities.recommendation_is_estimate && <p className="pt-2 text-[11px] text-faint">Recommendation is an estimate based on currently available memory.</p>}
            </>
          )}
        </Panel>

        <Panel title="Installed models" icon={<HardDrive className="h-4 w-4" />}
          actions={<Button size="sm" variant="ghost" onClick={() => void refreshModels()} loading={modelsLoading}>Reload</Button>}>
          {modelsError ? <p className="text-sm text-critical">{modelsError}</p> : models.length === 0 ? <p className="text-sm text-muted">No models installed.</p> : (
            <ul className="divide-y divide-border/60">
              {models.map((m) => (
                <li key={m.name} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 truncate font-mono text-sm">
                      {m.name}
                      {m.name === capabilities?.recommended_model && <Badge color="#A78BFA">recommended</Badge>}
                    </p>
                    <p className="text-[11px] text-faint">
                      {[m.details?.family, m.details?.parameter_size, m.details?.quantization_level].filter(Boolean).join(' · ')}
                      {m.modified_at ? ` · updated ${formatDateTime(m.modified_at)}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs tabular-nums text-muted">{formatBytes(m.size)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  )
}
