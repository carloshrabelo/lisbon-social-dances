import { TranslateIcon } from '@phosphor-icons/react'
import { setLocaleMode, useLocaleState } from '../i18n/locale'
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

/** Seletor de idioma: Automático (idioma do navegador, com o ícone de tradução) / Português / English (com bandeira). */
export default function LanguageToggle({ className = '' }: { className?: string }) {
  const { mode } = useLocaleState()
  const { t } = useI18n()
  return (
    <TrackedSegmented
      label={t.info.language}
      trackId="settings.language"
      value={mode}
      onChange={setLocaleMode}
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
