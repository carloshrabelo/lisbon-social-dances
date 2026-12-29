/**
 * Rastreamento de cliques por atributos no DOM, pronto para uma ferramenta de analytics.
 *
 * Convenção: todo elemento clicável relevante tem `data-track="<área>.<ação>"` (nome fixo, deste
 * catálogo) e, quando a ação depende de um valor, `data-track-value` (dia, slug do evento, gênero,
 * rota…). A página onde o clique aconteceu vem de `location.pathname`, então o mesmo nome serve na
 * agenda e no mapa (ex.: `event.open` na lista e no carrossel).
 *
 * Para ligar uma ferramenta, um listener só, delegado no document (ver `onTrackedClick`):
 *
 *   onTrackedClick(({ id, value, path }) => analytics.track(id, { value, path }))
 *
 * Ferramentas que leem atributos direto (Plausible com "tagged events", GTM com gatilho de clique por
 * atributo, PostHog autocapture com `data-*`) podem usar `data-track` sem código.
 */
export type TrackId =
  // Navegação (menu inferior, sidebar, logo). value: rota
  | 'nav.link'
  // Datas
  | 'dates.shortcut' // value: yesterday | today | tomorrow
  | 'dates.other-date'
  | 'dates.strip-day' // value: YYYY-MM-DD
  | 'dates.calendar-open'
  | 'dates.calendar-previous-month'
  | 'dates.calendar-next-month'
  | 'dates.calendar-day' // value: YYYY-MM-DD
  | 'dates.calendar-choose-month' // título do mês: abre a grade de meses e anos
  | 'dates.calendar-previous-year'
  | 'dates.calendar-next-year'
  | 'dates.calendar-previous-years'
  | 'dates.calendar-next-years'
  | 'dates.calendar-month' // value: nome do mês na grade de meses
  | 'dates.calendar-year' // value: YYYY
  | 'dates.preset' // value: texto do atalho ("Próximos 7 dias")
  | 'dates.range-start' // abre o calendário pelo primeiro dia do período
  | 'dates.range-end' // abre o calendário pelo último dia do período
  // Filtros
  | 'filters.open'
  | 'filters.group' // value: Latinas | Afro | BR | other-styles
  | 'filters.genre' // value: gênero
  | 'filters.clear'
  | 'filters.done'
  | 'filters.close'
  // Agenda (lista)
  | 'feed.load-more'
  | 'feed.search-more'
  | 'feed.retry'
  | 'filters.time' // value: 18-22 (ou any)
  | 'filters.price' // value: máximo em euros (ou any)
  | 'filters.price-unknown' // value: show | hide
  | 'filters.area' // value: lisbon | south | cascais | sintra | odivelas | ericeira
  | 'filters.outside' // value: show | hide
  | 'filters.distance' // value: máximo em km (ou any)
  | 'filters.class' // value: only | any
  | 'filters.location'
  // Tour das novidades. Quem viu = start; foi até o fim = finish; fechou antes = close; o resto saiu da página.
  | 'tour.start'
  | 'tour.next' // value: passo em que estava
  | 'tour.back' // value: passo em que estava
  | 'tour.finish'
  | 'tour.close' // value: passo em que fechou (botão, Esc ou "voltar")
  // Eventos
  | 'event.open' // value: slug
  | 'event.card-add-to-calendar' // value: slug
  | 'event.add-to-calendar' // value: slug (abre as opções nos detalhes)
  | 'event.add-google' // value: slug
  | 'event.add-ics' // value: slug
  | 'event.share' // value: slug
  | 'event.open-in-maps' // value: slug
  | 'event.untrack' // value: slug
  | 'event.close'
  | 'event.expand' // value: expand | collapse (desktop)
  | 'event.description-link' // value: instagram | instagram-post | facebook | link (nunca a URL)
  | 'event.change-view' // value: slug (aviso de mudança)
  | 'event.change-ok' // value: slug
  | 'event.edit' // value: slug (flag editor)
  | 'event.duplicate' // value: slug (flag editor)
  | 'event.open-google-calendar' // value: slug (flag editor)
  // Exportar a agenda (botão flutuante da lista)
  | 'export.open'
  | 'export.close'
  | 'export.shot' // value: day | week | text
  // Mapa
  | 'map.pin' // value: nome do local
  | 'map.cluster' // value: total de eventos
  | 'map.fit'
  | 'map.outside'
  | 'map.zoom-in'
  | 'map.zoom-out'
  | 'map.retry'
  // Localização
  | 'location.request'
  // Comunidade
  | 'community.link' // value: URL
  | 'community.view-calendar' // value: id do calendário
  | 'community.subscribe-google' // value: id do calendário
  | 'community.subscribe-apple' // value: id do calendário
  | 'community.copy-ics' // value: id do calendário
  // Configurações e PWA
  | 'settings.theme' // value: light | dark | system
  | 'settings.language' // value: auto | pt-BR | en-US
  | 'pwa.install'
  | 'pwa.install-dismiss'
  | 'pwa.offline-close'
  | 'about.link' // value: URL
  // Páginas de conteúdo (estilo, local e guia)
  | 'content.venue' // value: slug do local
  | 'content.style' // value: slug do estilo
  | 'content.guide'
  | 'content.install'
  | 'content.map' // value: slug do local (abre no Google Maps)
  // Erros
  | 'not-found.link' // value: rota
  | 'errors.reload'
  // Lab (ferramentas internas, ff:editor)
  | 'lab.tool' // value: rota da ferramenta (cards e contagens do índice, links entre ferramentas)
  | 'lab.extra-page' // value: rota (páginas fora do menu, no índice)
  | 'lab.tab' // value: rota da aba no cabeçalho
  | 'lab.flag' // value: nome da flag
  | 'lab.calendars' // value: id do calendário | show | hide
  | 'lab.filter' // value: opção (filtros das revisões e listas)
  | 'lab.event-select' // value: slug (linha da tabela, abre os detalhes ao lado)
  | 'lab.event-page' // value: slug
  | 'lab.event-google' // value: slug
  | 'lab.details-close'
  | 'lab.details-expand' // value: expand | collapse
  | 'lab.stored-events' // abre a lista de eventos salvos
  | 'lab.stored-event' // abre um evento salvo
  | 'review.copy-all'
  | 'review.clear-ignored'
  | 'review.copy-title' // value: slug
  | 'review.copy-description' // value: slug
  | 'review.show-description' // value: slug
  | 'review.fix'
  | 'review.ignore'
  | 'review.duplicate-open' // value: slug
  | 'review.open-osm' // value: slug
  | 'review.search-maps' // value: slug
  | 'prices.copy' // value: list | json
  | 'people.networks'
  | 'people.network' // value: rede
  | 'people.networks-clear'
  | 'people.sort'
  | 'people.sort-option' // value: opção
  | 'people.jump' // value: grupo
  | 'people.group' // value: grupo (abre e fecha)
  | 'people.open' // sem valor: o @ é de uma pessoa
  | 'people.social' // value: rede
  | 'venues.open' // sem valor
  | 'venues.group' // value: grupo (abre e fecha)
  | 'venues.map-link'
  | 'new.sample' // value: nome do exemplo
  | 'new.fill'
  | 'new.undo-fill'
  | 'new.date'
  | 'new.start-time'
  | 'new.end-time'
  | 'new.all-day'
  | 'new.status'
  | 'new.calendar'
  | 'new.clear'
  | 'new.copy-all'
  | 'new.submit'
  | 'new.copy-title'
  | 'new.format' // value: formato (bold, italic…)
  | 'new.emoji' // value: emoji
  | 'new.panel' // value: styles | people | venue | emoji
  | 'new.style' // value: tag do estilo
  | 'new.title-tag'
  | 'new.title-tag-remove' // value: tag
  | 'new.person-prefix' // value: id do prefixo
  | 'new.person-option' // sem valor: o @ é de uma pessoa
  | 'new.price'
  | 'new.price-from-name'
  | 'new.price-remove'
  | 'new.price-pick' // value: typed | suggestion
  | 'new.chip-remove'
  | 'new.chip-close'
  | 'new.chip-save'
  | 'new.venue-unlink'
  | 'new.venue-option'
  | 'design.section' // value: id da seção (índices das páginas de design)
  | 'design.docs' // value: página da documentação da PuniUI
  | 'design.option' // value: opção (controles das páginas de design)
  | 'design.copy'
  | 'design.download'
  | 'design.replay'
  | 'design.icon' // value: nome do ícone

/** Atributos de rastreamento para espalhar num elemento: `<button {...track('filters.open')}>`. */
export function track(id: TrackId, value?: string | number) {
  return value === undefined ? { 'data-track': id } : { 'data-track': id, 'data-track-value': String(value) }
}

export type TrackedClick = { id: TrackId; value?: string; path: string }

/**
 * Ações contadas pelo código (`reportAction`), quando acontecem, e não pelo clique: arrastar um slider no celular ou
 * mexer nele pelo teclado não gera clique, tocar no texto de um switch gera dois, e o tour também termina com Esc.
 * Os elementos continuam com `data-track` (o nome da ação), mas o clique neles não conta.
 */
const REPORTED: ReadonlySet<TrackId> = new Set([
  'filters.time',
  'filters.price',
  'filters.price-unknown',
  'filters.distance',
  'filters.class',
  'filters.outside',
  'tour.start',
  'tour.finish',
  'tour.close',
])

const reportListeners = new Set<(action: TrackedClick) => void>()

/** Conta uma ação de REPORTED. */
export function reportAction(id: TrackId, value?: string | number) {
  const action = { id, value: value === undefined ? undefined : String(value), path: window.location.pathname }
  for (const listener of reportListeners) listener(action)
}

/**
 * Chama `send` a cada clique num elemento com `data-track` (ou dentro dele) e a cada `reportAction`. Fase de captura:
 * pega também cliques que componentes param a propagação (popovers, mapa). Devolve a função que desliga.
 */
export function onTrackedClick(send: (click: TrackedClick) => void): () => void {
  const listener = (event: MouseEvent) => {
    const element = (event.target as Element | null)?.closest?.<HTMLElement>('[data-track]')
    if (!element || REPORTED.has(element.dataset.track as TrackId)) return
    send({ id: element.dataset.track as TrackId, value: element.dataset.trackValue, path: window.location.pathname })
  }
  document.addEventListener('click', listener, true)
  reportListeners.add(send)
  return () => {
    document.removeEventListener('click', listener, true)
    reportListeners.delete(send)
  }
}
