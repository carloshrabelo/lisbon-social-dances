// Sem imports: o playwright.config.ts também usa este arquivo. Datas em YYYY-MM-DD.
//
// TODO (a partir de 19/01/2027): remover o tour. Apagar src/features/tour/ e e2e/tour.spec.ts, e tirar o uso dele em
// Dance.tsx, `pinned` do WeekShotButton, os `data-tour`, os textos `tour` do i18n, os ids `tour.*` de track.ts, o
// `storageState` do playwright.config.ts e o `tour.tsx` do scripts/sync-puniui.ts.

/** Chave do localStorage, gravada ao terminar ou fechar o tour: com ela, ele não volta neste aparelho. */
export const TOUR_KEY = 'tour:filters-2027-01'
export const TOUR_DONE = 'done'
/** Último dia do tour (incluído); depois disso ele não abre mais. */
export const TOUR_LAST_DAY: string = '2027-01-18'

/** O tour aparece só dentro do prazo e sem registro dele no localStorage deste aparelho. */
export const shouldShowTour = (today: string, stored: string | null) => today <= TOUR_LAST_DAY && stored === null
