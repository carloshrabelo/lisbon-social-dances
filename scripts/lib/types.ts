// Tipos mínimos dos módulos de src/ que os scripts carregam pelo Vite (ssrLoadModule). Os scripts não
// importam os tipos de src/ direto: o código do app usa recursos do Vite (import.meta.env, JSON sem
// atributos) que o TypeScript do Node não aceita.

export type IsoDate = string

export type ScriptEvent = {
  /** Id do calendário (Google). */
  id: string
  title: string
  /** Calendário de onde veio (pasdedeux, tangolx, tradicionais). */
  source: string
  slug: string
  /** Slug fixo da série, se o evento se repete. */
  series?: string
  /** Link fixo, na próxima edição de uma série (src/domain/series.ts). */
  pageSlug?: string
  start: Date
  end: Date
  venue?: { location: string; name: string }
}

/** Dados da imagem de compartilhamento de um evento (src/seo/ogCard.ts). */
export type OgCard = {
  path: string
  title: string
  when?: string
  status?: string
  venue?: string
  chips: { label: string; className: string }[]
  alt: string
}

export type DatesModule = {
  todayIso: () => IsoDate
  agendaToday: () => IsoDate
  addDays: (date: IsoDate, days: number) => IsoDate
  lisbonDate: (at: Date) => IsoDate
  lisbonMidnight: (day: IsoDate) => Date
}
