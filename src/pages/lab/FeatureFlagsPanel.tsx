import { useId, useState } from 'react'
import { Card } from '../../components/ui/Card'
import { FEATURE_FLAGS, type FeatureFlag, isFeatureEnabled, setFeatureEnabled } from '../../lib/featureFlags'

/** Switches das feature flags (src/lib/featureFlags.ts) no topo do /lab. Valem só neste aparelho. */
export function FeatureFlagsPanel() {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">Feature flags</h2>
      <p className="text-sm text-fg-muted">
        Recursos extras para quem mantém o calendário, salvos neste aparelho (
        <code className="rounded bg-surface-muted px-1">localStorage</code>, chave{' '}
        <code className="rounded bg-surface-muted px-1">ff:&lt;nome&gt;</code>).
      </p>
      <Card as="div">
        <ul className="divide-y-2 divide-border">
          {(Object.keys(FEATURE_FLAGS) as FeatureFlag[]).map((flag) => (
            <FlagSwitch key={flag} flag={flag} />
          ))}
        </ul>
      </Card>
    </section>
  )
}

function FlagSwitch({ flag }: { flag: FeatureFlag }) {
  const [enabled, setEnabled] = useState(() => isFeatureEnabled(flag))
  const labelId = useId()
  const descriptionId = useId()

  const toggle = () => {
    setFeatureEnabled(flag, !enabled)
    setEnabled(!enabled)
  }

  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p id={labelId} className="font-mono font-semibold">
          ff:{flag}
        </p>
        <p id={descriptionId} className="text-sm text-fg-muted">
          {FEATURE_FLAGS[flag]}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-labelledby={labelId}
        aria-describedby={descriptionId}
        onClick={toggle}
        className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
          enabled ? 'border-brand bg-brand' : 'border-border bg-surface-muted'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-5' : ''}`}
        />
      </button>
    </li>
  )
}
