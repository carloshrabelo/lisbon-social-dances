import type { QueryClient } from '@tanstack/react-query'
import { fetchEvents } from '../../api/googleCalendar'
import { type DanceEvent, toDanceEvent } from '../../domain/event'
import { canonicalGenres, type GenreFilterValue, OTHER_GENRES } from '../../domain/genreFilter'
import { type Genre, GENRE_INCLUDES } from '../../domain/genres'
import { parseGenres } from '../../domain/parseGenres'
import type { Locale } from '../../i18n/locale'
import type { Messages } from '../../i18n/messages'
import { addDays, type IsoDate, lisbonMidnight } from '../../lib/dates'
import { eventUrl } from '../../seo/useDocumentHead'
import { formatDayHeading, formatShortDay } from '../events/format'
import { drawWeek } from './drawWeek'
import { fillDays, WEEK_DAYS, weekDays } from './weekShot'
import { weekText } from './weekText'

// Geração do que o botão de exportar entrega (imagem do dia, da semana, texto), sem a entrega: o botão (WeekShotButton)
// compartilha ou baixa; a prévia do Lab (/lab/week-shot) só mostra.

/** As opções do menu: a imagem do dia selecionado, a da semana a partir dele, ou a semana em texto. */
export type Shot = 'day' | 'week' | 'text'

export const shotDays = (shot: Shot) => (shot === 'day' ? 1 : WEEK_DAYS)

/** Eventos de `start` até `count` dias depois, direto da API (a lista pode não ter carregado todos), com cache de 5 min. */
export function loadShotEvents(queryClient: QueryClient, start: IsoDate, count: number): Promise<DanceEvent[]> {
  return queryClient.fetchQuery({
    queryKey: ['week-shot', start, count],
    queryFn: async ({ signal }) =>
      (await fetchEvents({ timeMin: lisbonMidnight(start), timeMax: lisbonMidnight(addDays(start, count)), signal })).map(toDanceEvent),
    staleTime: 5 * 60_000,
  })
}

/** Siglas de vários estilos (como no calendário), da maior para a menor: SBKZ antes de SBK. */
const COMBOS = ['SBKZ', 'SBK', 'Afro-Latinas'].map((name) => ({ name, genres: parseGenres(name) }))

/** Um item do título: o nome e os estilos dele (vazio em "Outros"). */
type TitleItem = { name: string; genres: readonly Genre[] }

/**
 * Gêneros do título. Com o conjunto marcado, os estilos dele não aparecem ("Latinas", não "Latinas, Salsa, Bachata"), e
 * todos os estilos de um conjunto viram o conjunto (a forma canônica do filtro, a mesma da URL). Depois, os estilos de
 * uma sigla viram a sigla, no lugar do primeiro deles: Salsa + Bachata + Kizomba → SBK; Latinas + Afro → Afro-Latinas.
 * "Outros" fica como `OTHER_GENRES`, para cada saída escrever no seu idioma.
 */
export function titleItems(genres: readonly GenreFilterValue[]): TitleItem[] {
  let items: TitleItem[] = canonicalGenres(genres).map((value) =>
    value === OTHER_GENRES ? { name: OTHER_GENRES, genres: [] } : { name: value, genres: [value] },
  )
  for (const combo of COMBOS) {
    const single = (genre: Genre) => items.findIndex((item) => item.genres.length === 1 && item.genres[0] === genre)
    if (!combo.genres.every((genre) => single(genre) >= 0)) continue
    const at = Math.min(...combo.genres.map(single))
    items = items.flatMap((item, index) =>
      index === at ? [combo] : item.genres.length === 1 && combo.genres.includes(item.genres[0]) ? [] : [item],
    )
  }
  return items
}

/**
 * Tag do evento embaixo do horário quando a imagem tem mais de um estilo: sem filtro (todos), com mais de um, com um
 * conjunto (Latinas tem Salsa, Bachata…) ou uma sigla (SBK). Com um estilo só, a tag repetiria o título.
 */
function showsEventTag(genres: readonly GenreFilterValue[]): boolean {
  const title = titleItems(genres)
  if (title.length !== 1) return true
  const [only] = title[0].genres
  return title[0].genres.length > 1 || (!!only && !!GENRE_INCLUDES[only])
}

/** Link do evento no texto: o post (Instagram/Facebook) da descrição, outro link dela, ou a página no app. */
const textLink = (event: DanceEvent) =>
  event.links.find((url) => /instagram\.com|facebook\.com|fb\.me/i.test(url)) ?? event.links[0] ?? eventUrl(event.slug)

/** A semana (ou o dia) em texto, no formato dos grupos de WhatsApp. */
export function shotText(events: readonly DanceEvent[], genres: readonly GenreFilterValue[], start: IsoDate, count: number): string {
  return weekText(
    fillDays(weekDays(events, genres, start, count), start, count),
    textLink,
    titleItems(genres).map(({ name }) => (name === OTHER_GENRES ? 'other' : name)),
  )
}

/** A imagem do dia ou da semana (PNG). */
export function shotImage(
  shot: 'day' | 'week',
  events: readonly DanceEvent[],
  genres: readonly GenreFilterValue[],
  start: IsoDate,
  t: Messages,
  locale: Locale,
): Promise<Blob> {
  return drawWeek(
    weekDays(events, genres, start, shotDays(shot)),
    {
      title: shot === 'day' ? t.weekShot.dayTitle : t.weekShot.title,
      range:
        shot === 'day'
          ? formatDayHeading(start, locale)
          : `${formatShortDay(start, locale)} – ${formatShortDay(addDays(start, WEEK_DAYS - 1), locale)}`,
      ...(genres.length
        ? { filter: titleItems(genres).map((item) => (item.name === OTHER_GENRES ? { ...item, name: t.filters.other } : item)) }
        : {}),
      empty: shot === 'day' ? t.weekShot.emptyDay : t.weekShot.empty,
      singleDay: shot === 'day',
      eventTag: showsEventTag(genres),
      footer: [t.weekShot.generatedBy, t.weekShot.maintainedBy],
      priceNote: t.weekShot.priceNote,
    },
    locale,
  )
}

/** Nome do arquivo baixado. */
export const shotFileName = (shot: 'day' | 'week', start: IsoDate) => `agenda-${shot === 'day' ? 'dia' : 'semana'}-${start}.png`
