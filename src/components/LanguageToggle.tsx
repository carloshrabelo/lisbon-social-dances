import { TranslateIcon } from '@phosphor-icons/react'
import { useLocation, useNavigate } from 'react-router'
import { type LocaleMode, modeLocale, setLocaleMode, useLocaleState } from '../i18n/locale'
import { localizedPath, pageLangOf } from '../i18n/localePath'
import { useI18n } from '../i18n/useI18n'
import { TrackedSegmented } from './TrackedSegmented'

/** Bandeira do idioma (pt-BR e en-US: as variantes dos textos do app), decorativa. */
function Flag({ emoji }: { emoji: string }) {
  return (
    <span aria-hidden="true" className="text-base leading-none">
      {emoji}
    </span>
  )
}

/**
 * Seletor de idioma: Automático (idioma do navegador, com o ícone de tradução) / Português / English (com bandeira).
 * Numa página com idioma na URL (/en/*, /bachata/), trocar o idioma leva à mesma página no outro idioma; e o
 * seletor mostra o idioma da URL quando ele é outro que o escolhido.
 */
export default function LanguageToggle({ className = '' }: { className?: string }) {
  const { mode, urlLocale } = useLocaleState()
  const { t } = useI18n()
  const { pathname, search, hash } = useLocation()
  const navigate = useNavigate()

  const change = (next: LocaleMode) => {
    setLocaleMode(next)
    const target = localizedPath(pathname, pageLangOf(modeLocale(next)))
    // Páginas sem prefixo seguem o idioma escolhido: para o português, ficam onde estão; para o inglês, vão para /en/.
    if (target !== pathname) void navigate({ pathname: target, search, hash }, { replace: true, preventScrollReset: true })
  }

  return (
    <TrackedSegmented
      label={t.info.language}
      trackId="settings.language"
      value={urlLocale && urlLocale !== modeLocale(mode) ? urlLocale : mode}
      onChange={change}
      className={className}
      // O nome de cada idioma fica na própria língua.
      options={[
        { value: 'auto', label: t.info.languageAuto, icon: <TranslateIcon className="size-5" aria-hidden="true" /> },
        { value: 'pt-BR', label: 'Português', lang: 'pt-BR', icon: <Flag emoji="🇧🇷" /> },
        { value: 'en-US', label: 'English', lang: 'en-US', icon: <Flag emoji="🇺🇸" /> },
      ]}
    />
  )
}
