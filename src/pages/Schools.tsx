import { ChalkboardTeacherIcon } from '@phosphor-icons/react'
import { useI18n } from '../i18n/useI18n'
import { Empty } from '../puniui/components/ui/empty'
import { useDocumentHead } from '../seo/useDocumentHead'
import { usePageSeo } from '../seo/usePageSeo'

/** Escolas: ainda sem lista, um estado vazio (o Empty da PuniUI) que avisa que vem aí. */
export default function Schools() {
  const { t } = useI18n()
  const seo = usePageSeo()
  useDocumentHead({ title: seo.t.seo.schoolsTitle, description: seo.t.schools.text, ...seo.urls('schools/'), noindex: true })
  return (
    <Empty
      className="py-12"
      image={<ChalkboardTeacherIcon className="size-12 text-muted-foreground" aria-hidden="true" />}
      description={
        <section className="flex flex-col items-center gap-2">
          <h2 className="text-lg font-semibold text-foreground">{t.schools.soon}</h2>
          <p className="max-w-sm text-sm">{t.schools.text}</p>
        </section>
      }
    />
  )
}
