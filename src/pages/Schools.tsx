import { ChalkboardTeacherIcon } from '@phosphor-icons/react'
import { useI18n } from '../i18n/useI18n'
import { siteUrl, useDocumentHead } from '../seo/useDocumentHead'

export default function Schools() {
  const { t } = useI18n()
  useDocumentHead({ title: t.seo.schoolsTitle, description: t.schools.text, canonical: `${siteUrl()}schools/`, noindex: true })
  return (
    <section className="flex flex-col items-center gap-4 py-12 text-center">
      <ChalkboardTeacherIcon className="size-12 text-muted-foreground" aria-hidden="true" />
      <h2 className="text-lg font-semibold">{t.schools.soon}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{t.schools.text}</p>
    </section>
  )
}
