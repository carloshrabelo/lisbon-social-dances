import { useId, useState } from 'react'
import { Card } from '../../puniui/components/ui/card'
import { Switch } from '../../puniui/components/ui/switch'
import { FEATURE_FLAGS, type FeatureFlag, isFeatureEnabled, setFeatureEnabled } from '../../lib/featureFlags'
import { track } from '../../analytics/track'
import { TrackArea } from '../../components/TrackArea'

/** Switches das feature flags (src/lib/featureFlags.ts), no topo do /lab. Valem só neste aparelho. */
export function FeatureFlagsPanel() {
  return (
    <Card as="div" className="p-0!">
      <ul className="divide-y-2 divide-border">
        {(Object.keys(FEATURE_FLAGS) as FeatureFlag[]).map((flag) => (
          <FlagSwitch key={flag} flag={flag} />
        ))}
      </ul>
    </Card>
  )
}

function FlagSwitch({ flag }: { flag: FeatureFlag }) {
  const [enabled, setEnabled] = useState(() => isFeatureEnabled(flag))
  const labelId = useId()
  const descriptionId = useId()
  const toggle = (checked: boolean) => {
    setFeatureEnabled(flag, checked)
    setEnabled(checked)
  }

  return (
    // A linha toda liga e desliga (o clique no próprio switch já é tratado por ele).
    <li
      {...track('lab.flag', flag)}
      className="flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-muted"
      onClick={(event) => {
        if (!(event.target as HTMLElement).closest('[role="switch"]')) toggle(!enabled)
      }}
    >
      <div className="min-w-0 flex-1">
        <p id={labelId} className="font-mono font-semibold">
          ff:{flag}
        </p>
        <p id={descriptionId} className="text-sm text-muted-foreground">
          {FEATURE_FLAGS[flag]}
        </p>
      </div>
      <TrackArea id="lab.flag" value={flag}>
        <Switch checked={enabled} onChange={toggle} labelledBy={labelId} describedBy={descriptionId} />
      </TrackArea>
    </li>
  )
}
