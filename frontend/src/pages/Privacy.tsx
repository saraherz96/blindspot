import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { AlertTriangle, Check, CloudOff, Cpu, Database, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react'
import { api, getErrorMessage } from '../lib/api'
import type { PrivacyStatus } from '../lib/types'
import { useSystem } from '../state/SystemContext'
import { Badge, ErrorBanner, PageHeader, Panel, Skeleton } from '../components/ui'

function Control({ icon, title, ok, value, description, i }: { icon: ReactNode; title: string; ok: boolean; value: string; description: string; i: number }) {
  const color = ok ? '#34D399' : '#FBBF24'
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="panel p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: `${color}14`, color }}>{icon}</div>
        <Badge color={color}>{ok ? <Check className="h-3 w-3" aria-hidden /> : <X className="h-3 w-3" aria-hidden />}{value}</Badge>
      </div>
      <h3 className="mt-4 text-sm font-medium">{title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>
    </motion.div>
  )
}

export default function PrivacyPage() {
  const { capabilities } = useSystem()
  const [status, setStatus] = useState<PrivacyStatus | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = async (signal?: AbortSignal) => {
    try {
      setStatus(await api.privacyStatus({ signal }))
      setError(null)
    } catch (e) {
      if (!signal?.aborted) setError(getErrorMessage(e))
    }
  }
  useEffect(() => {
    const c = new AbortController()
    void load(c.signal)
    return () => c.abort()
  }, [])

  return (
    <>
      <PageHeader eyebrow="Trust" title="Privacy Center" description="What BlindSpot does — and does not do — with client context. Reported directly by the backend privacy status endpoint." />
      {error && <div className="mb-4"><ErrorBanner message={error} onRetry={() => void load()} /></div>}
      {!status ? (
        !error && <div className="grid gap-4 md:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-40" />)}</div>
      ) : (
        <>
          <div className="panel relative mb-6 overflow-hidden p-6">
            <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-success/10 blur-3xl" aria-hidden />
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-success/10 ring-1 ring-success/30">
                <ShieldCheck className="h-7 w-7 text-success" aria-hidden />
              </div>
              <div>
                <h2 className="text-lg font-semibold">Local-first processing</h2>
                <p className="mt-1 max-w-3xl text-sm text-muted">
                  Inference runs on a local Ollama instance and the knowledge graph lives in an embedded {status.database_type} database on this device.
                  Security level reported by the backend: <span className="text-warning">{status.security_level}</span>.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Control i={0} icon={<Cpu className="h-5 w-5" />} title="Local inference" ok={status.processing_mode === 'local'} value={status.processing_mode}
              description="Context extraction is executed by a model running in Ollama on this machine." />
            <Control i={1} icon={<Database className="h-5 w-5" />} title="Embedded graph database" ok value={status.database_type}
              description="Each project is a separate embedded database file in the local data directory." />
            <Control i={2} icon={<EyeOff className="h-5 w-5" />} title="Sensitive data masking" ok={status.sensitive_data_masking} value={`${status.masking_method} masking`}
              description="Recognized patterns are replaced with placeholders before inference and before graph persistence." />
            <Control i={3} icon={<CloudOff className="h-5 w-5" />} title="External API usage" ok={!status.external_api_used_by_service} value={status.external_api_used_by_service ? 'Used' : 'None'}
              description={`The service does not call external AI APIs.${capabilities ? ` Cloud fallback: ${capabilities.cloud_fallback_enabled ? 'enabled' : 'disabled'}.` : ''}`} />
            <Control i={4} icon={<Lock className="h-5 w-5" />} title="Raw input persistence" ok={!status.raw_input_persisted_by_service} value={status.raw_input_persisted_by_service ? 'Persisted' : 'Not persisted'}
              description="Raw conversations are not stored by the service; the frontend keeps them in memory only and never in browser storage." />
            <Control i={5} icon={<KeyRound className="h-5 w-5" />} title="Encryption at rest" ok={status.encryption_at_rest} value={status.encryption_at_rest ? 'Enabled' : 'Not implemented'}
              description="Graph files are stored unencrypted. Use full-disk encryption on devices holding client data." />
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <Panel title="Supported sensitive data categories" icon={<EyeOff className="h-4 w-4" />}>
              <div className="flex flex-wrap gap-2">
                {status.supported_categories.map((c) => (
                  <span key={c} className="rounded-md border border-border bg-bg/50 px-2.5 py-1 font-mono text-xs text-text/90">[{c}_n]</span>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted">Pattern-based detection. Names, addresses and free-form identifiers outside these categories are not masked.</p>
            </Panel>
            <Panel title="Known limitations" icon={<AlertTriangle className="h-4 w-4 text-warning" />}>
              <ul className="space-y-2 text-sm text-muted">
                {[
                  !status.encryption_at_rest && 'Encryption at rest is not implemented.',
                  'Production-grade authentication and authorization are not implemented; the API is intended for local use.',
                  `Masking is ${status.masking_method}-based and can miss sensitive data that does not match a known pattern.`,
                  'Sanitized answers and evidence excerpts are persisted in the local graph.',
                  'BlindSpot is a prototype and makes no claim of regulatory compliance or complete anonymity.',
                ].filter(Boolean).map((l) => (
                  <li key={l as string} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-warning" />{l}</li>
                ))}
              </ul>
            </Panel>
          </div>
        </>
      )}
    </>
  )
}
