import { useId, useState } from 'react'
import { Card } from '../../components/ui/Card'
import { Switch } from '../../components/ui/Switch'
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
      <Switch
        checked={enabled}
        onChange={(checked) => {
          setFeatureEnabled(flag, checked)
          setEnabled(checked)
        }}
        labelledBy={labelId}
        describedBy={descriptionId}
      />
    </li>
  )
}
