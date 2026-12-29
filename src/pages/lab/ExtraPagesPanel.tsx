import { Link } from 'react-router'
import { track } from '../../analytics/track'
import { CONTENT_LINK } from '../../features/content/contentLink'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import { Card } from '../../puniui/components/ui/card'
import { cn } from '../../puniui/lib/utils'
import { EXTRA_PAGES } from './extraPages'

/** O endereço de cada página fora do menu, no idioma ativo. */
export function ExtraPagesPanel() {
  const localized = useLocalizedPath()
  return (
    <Card>
      <ul className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
        {EXTRA_PAGES.map(localized).map((href) => (
          <li key={href} className="min-w-0">
            <Link {...track('lab.extra-page', href)} to={href} className={cn('break-words', CONTENT_LINK)}>
              {href}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
