import { describe, expect, it } from 'vitest'
import type { DanceEvent } from '../domain/event'
import { ogCard } from './ogCard'
import { renderEventPage } from './prerender'

const event: DanceEvent = {
  id: 'abc',
  slug: '2099-01-04-noite-latina-x1y2z',
  title: 'Noite Latina',
  genres: ['Latinas', 'Salsa', 'Bachata'],
  rawTag: 'Latinas',
  start: new Date('2099-01-04T20:00:00Z'),
  end: new Date('2099-01-04T23:00:00Z'),
  allDay: false,
  venue: { location: 'Giro', name: 'Giro Danças', address: '' },
  links: [],
  calendarUrl: '',
  source: 'pasdedeux',
}

describe('ogCard', () => {
  it('evento de um dia: uma imagem por idioma, com dia, hora e local, e só os estilos dentro do conjunto', () => {
    const card = ogCard(event, 'pt')
    expect(card.path).toBe('og/pt/2099-01-04-noite-latina-x1y2z.jpg')
    expect(card.when).toMatch(/04\/01 · 20:00 – 23:00$/)
    expect(card.venue).toBe('Giro Danças')
    expect(card.chips.map(({ label }) => label)).toEqual(['Salsa', 'Bachata'])
    expect(ogCard(event, 'en').path).toBe('og/en/2099-01-04-noite-latina-x1y2z.jpg')
    expect(ogCard({ ...event, genres: ['Latinas'] }, 'pt').chips.map(({ label }) => label)).toEqual(['Latinas'])
  })

  it('festival de vários dias: só o intervalo, sem repetir o primeiro dia', () => {
    const festival = { ...event, allDay: true, start: new Date('2099-01-08T00:00:00Z'), end: new Date('2099-01-11T00:00:00Z') }
    // O Intl usa espaços finos em volta do traço.
    expect(ogCard(festival, 'pt').when).toMatch(/^08\/01\s–\s10\/01$/)
  })

  it('cancelado aparece na imagem do dia', () => {
    expect(ogCard({ ...event, status: 'cancelled' }, 'pt').status).toBeTruthy()
  })

  it('link fixo: a mesma imagem nas duas línguas, sem data nem status', () => {
    const series = { ...event, series: 'noite-latina', status: 'cancelled' as const }
    for (const lang of ['pt', 'en'] as const) {
      const card = ogCard(series, lang)
      expect(card.path).toBe('og/noite-latina.jpg')
      expect(card.when).toBeUndefined()
      expect(card.status).toBeUndefined()
      expect(card.alt).toBe('Noite Latina · Giro Danças')
    }
  })

  it('a página do evento aponta para a imagem dele; sem imagem própria, para a geral', () => {
    const template =
      '<meta property="og:image" content="https://x/og-image.jpg" /><meta property="og:image:alt" content="geral" /><meta name="twitter:image" content="https://x/og-image.jpg" /></head>'
    const card = ogCard(event, 'pt')
    const html = renderEventPage(template, event, 'https://x/', 'pt', card)
    expect(html).toContain(`<meta property="og:image" content="https://x/${card.path}" />`)
    expect(html).toContain(`<meta name="twitter:image" content="https://x/${card.path}" />`)
    expect(html).toContain(`<meta property="og:image:alt" content="${card.alt}" />`)
    expect(renderEventPage(template, event, 'https://x/')).toContain('<meta property="og:image" content="https://x/og-image.jpg" />')
  })
})
