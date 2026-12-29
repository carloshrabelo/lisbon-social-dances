import { describe, expect, it } from 'vitest'
import type { DanceEvent } from '../domain/event'
import { slugFromPath } from '../features/events/useSelectedEvent'
import { genrePageBySlug } from '../domain/genrePages'
import { venuePageBySlug } from '../domain/venuePages'
import {
  renderEventPage,
  renderGenrePage,
  renderGuidePage,
  renderHomePage,
  renderRedirectPage,
  renderSitemap,
  renderStaticPage,
  renderVenuePage,
} from './prerender'

const site = 'https://example.com/ai/'
const template = `<html lang="pt-BR"><head>
<title>Agenda</title>
<meta name="description" content="padrão" />
<meta name="robots" content="index, follow" />
<link rel="canonical" href="${site}" />
<link rel="alternate" hreflang="pt" href="${site}" />
<link rel="alternate" hreflang="en" href="${site}" />
<link rel="alternate" hreflang="x-default" href="${site}" />
<meta property="og:url" content="${site}" />
<meta property="og:locale" content="pt_BR" />
<meta property="og:locale:alternate" content="en_US" />
</head><body><div id="root"></div></body></html>`

const event: DanceEvent = {
  id: 'abc',
  slug: '2026-11-17-samba-no-mercado-x1y2z',
  title: 'Samba <no> Mercado',
  genres: ['Samba'],
  rawTag: 'Samba',
  start: new Date('2026-11-17T20:00:00Z'),
  end: new Date('2026-11-17T23:45:00Z'),
  allDay: false,
  venue: { location: 'Time Out', name: 'Time Out Market', address: 'Av. 24 de Julho 49' },
  description: 'Linha 1<br>Linha 2<br><br>Outro parágrafo',
  links: [],
  calendarUrl: '',
  source: 'pasdedeux',
}

describe('slugFromPath', () => {
  it('lê o slug de /event/<slug>/ (com ou sem barra final, também sob /en/)', () => {
    expect(slugFromPath('/event/2026-11-17-samba-x1y2z/')).toBe('2026-11-17-samba-x1y2z')
    expect(slugFromPath('/en/event/2026-11-17-samba-x1y2z/')).toBe('2026-11-17-samba-x1y2z')
    expect(slugFromPath('/event/2026-11-17-samba-x1y2z')).toBe('2026-11-17-samba-x1y2z')
    expect(slugFromPath('/')).toBeNull()
    expect(slugFromPath('/event/')).toBeNull()
  })
})

describe('renderRedirectPage', () => {
  it('redireciona da rota antiga para a nova, mantendo a busca', () => {
    const html = renderRedirectPage(`${site}event/abc/`)
    expect(html).toContain(`<link rel="canonical" href="${site}event/abc/">`)
    expect(html).toContain(`<meta http-equiv="refresh" content="0; url=${site}event/abc/">`)
    expect(html).toContain(`location.replace("${site}event/abc/" + location.search + location.hash)`)
  })
})

describe('renderEventPage', () => {
  const html = renderEventPage(template, event, site)
  const url = `${site}event/${event.slug}/`

  it('head próprio: título, canonical, og:url e JSON-LD', () => {
    expect(html).toContain('<title>Samba &lt;no&gt; Mercado · Terça-feira, 17/11 — Lisbon Dance</title>')
    expect(html).toContain(`<link rel="canonical" href="${url}" />`)
    expect(html).toContain(`<meta property="og:url" content="${url}" />`)
    expect(html).toContain('"@type":"DanceEvent"')
    expect(html).toContain('"@type":"BreadcrumbList"')
    expect(html).not.toContain('content="padrão"')
  })

  it('hreflang das duas versões, x-default em português', () => {
    expect(html).toContain(`<link rel="alternate" hreflang="pt" href="${url}" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="en" href="${site}en/event/${event.slug}/" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${url}" />`)
  })

  it('versão em inglês: lang, título, canonical e og:locale', () => {
    const en = renderEventPage(template, event, site, 'en')
    expect(en).toContain('<html lang="en-US">')
    expect(en).toContain(`<link rel="canonical" href="${site}en/event/${event.slug}/" />`)
    expect(en).toContain('<meta property="og:locale" content="en_US" />')
    expect(en).toContain('<meta property="og:locale:alternate" content="pt_BR" />')
    expect(en).toContain('Tuesday')
  })

  it('conteúdo do evento no #root, com HTML escapado', () => {
    expect(html).toContain('<h1 class="text-2xl font-semibold">Samba &lt;no&gt; Mercado</h1>')
    expect(html).toContain('<p>Linha 1<br>Linha 2</p><p>Outro parágrafo</p>')
    expect(html).toContain('<address>Time Out Market, Av. 24 de Julho 49</address>')
  })
})

describe('renderGenrePage / renderStaticPage', () => {
  const samba = genrePageBySlug('samba')!
  const salsa = { ...event, slug: 'salsa-x', title: 'Noite de salsa', genres: ['Salsa' as const] }

  it('página de estilo: h1, introdução, só os eventos do estilo e links para os outros estilos', () => {
    const html = renderGenrePage(template, samba, [event, salsa], site, 'pt')
    expect(html).toContain('<title>Dançar samba em Lisboa: festas, práticas e festivais — Lisbon Dance</title>')
    expect(html).toContain('<h1 data-seo-shown class="text-2xl font-semibold">Dançar samba em Lisboa</h1>')
    expect(html).toContain(`<link rel="canonical" href="${site}samba/" />`)
    expect(html).toContain(`<a href="${site}event/${event.slug}/">`)
    expect(html).not.toContain('Noite de salsa')
    expect(html).toContain(`<a href="${site}bachata/">Dançar bachata em Lisboa</a>`)
    expect(html).toContain('"@type":"ItemList"')
  })

  it('em inglês, com links em inglês; sem evento, o aviso', () => {
    const html = renderGenrePage(template, genrePageBySlug('zouk')!, [], site, 'en')
    expect(html).toContain('<html lang="en-US">')
    expect(html).toContain('<h1 data-seo-shown class="text-2xl font-semibold">Zouk in Lisbon</h1>')
    expect(html).toContain(`<link rel="alternate" hreflang="pt" href="${site}zouk/" />`)
    expect(html).toContain(`<a href="${site}en/bachata/">Bachata in Lisbon</a>`)
    expect(html).toContain('No events of this style in the coming days.')
  })

  it('resumo do estilo com dados da agenda, e links para as páginas de local', () => {
    const atGiro = { ...event, venue: { location: 'R. dos Fanqueiros 286, 1100-213 Lisboa, Portugal', name: 'x', address: '' } }
    const html = renderGenrePage(template, samba, [atGiro], site, 'pt', [atGiro])
    expect(html).toContain('Nas próximas duas semanas: 1 evento na região de Lisboa. Dias com mais eventos: terça-feira.')
    expect(html).toContain(`Onde: <a href="${site}venue/giro-dancas/">Giro Danças</a>.`)
    expect(renderGenrePage(template, samba, [], site, 'pt')).not.toContain('Nas próximas duas semanas')
  })

  it('página de local: só os eventos dele, Place e hreflang; guia por dia da semana', () => {
    const giro = venuePageBySlug('giro-dancas')!
    const atGiro = { ...event, title: 'Roda', venue: { location: 'Giro Danças, Lisboa', name: 'x', address: '' } }
    const html = renderVenuePage(template, giro, [atGiro, salsa], site, 'en')
    expect(html).toContain(`<link rel="canonical" href="${site}en/venue/giro-dancas/" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="pt" href="${site}venue/giro-dancas/" />`)
    expect(html).toContain('"@type":"Place"')
    expect(html).toContain('>Roda</a>')
    expect(html).not.toContain('Noite de salsa')
    const guide = renderGuidePage(template, [atGiro], site, 'pt')
    expect(guide).toContain('<h3>terça-feira</h3>')
    expect(guide).toContain(`<a href="${site}samba/">Samba</a>`)
  })

  it('página fixa com o head da página; Escolas com noindex', () => {
    expect(renderStaticPage(template, 'about/', site, 'en')).toContain(`<link rel="canonical" href="${site}en/about/" />`)
    expect(renderStaticPage(template, 'schools/', site, 'pt')).toContain('<meta name="robots" content="noindex, follow" />')
  })
})

describe('renderHomePage / renderSitemap', () => {
  it('agenda com links para as páginas dos eventos e dos estilos', () => {
    const html = renderHomePage(template, [event], site)
    expect(html).toContain(`<a href="${site}event/${event.slug}/">`)
    expect(html).toContain(`<a href="${site}zouk/">`)
    expect(html).toContain('"@type":"WebSite"')
    expect(html).toContain('"@type":"Organization"')
  })

  it('sitemap com as duas línguas e as alternativas (hreflang) em cada URL', () => {
    const xml = renderSitemap(site, ['', 'about/', 'zouk/'], [event], '2026-11-17')
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"')
    expect(xml).toContain(`<loc>${site}about/</loc>`)
    expect(xml).toContain(`<loc>${site}en/about/</loc>`)
    expect(xml).toContain(`<loc>${site}en/zouk/</loc>`)
    expect(xml).toContain(`<loc>${site}event/${event.slug}/</loc>`)
    expect(xml).toContain(`<loc>${site}en/event/${event.slug}/</loc>`)
    expect(xml).toContain(
      `<xhtml:link rel="alternate" hreflang="pt" href="${site}zouk/"/><xhtml:link rel="alternate" hreflang="en" href="${site}en/zouk/"/><xhtml:link rel="alternate" hreflang="x-default" href="${site}zouk/"/>`,
    )
  })

  it('série: uma entrada no link fixo, e as edições futuras com o canonical nele', () => {
    const next = { ...event, start: new Date('2099-01-04T20:00:00Z'), end: new Date('2099-01-04T23:00:00Z'), series: 'samba-fixo' }
    const later = {
      ...next,
      slug: '2099-01-11-samba-fixo-x',
      start: new Date('2099-01-11T20:00:00Z'),
      end: new Date('2099-01-11T23:00:00Z'),
    }
    const xml = renderSitemap(site, [''], [next, later], '2099-01-01')
    expect(xml.split(`<loc>${site}event/samba-fixo/</loc>`)).toHaveLength(2)
    expect(xml).not.toContain(later.slug)
    expect(renderEventPage(template, later, site)).toContain(`<link rel="canonical" href="${site}event/samba-fixo/" />`)
  })

  it('lastmod do evento: a última alteração no calendário (sem ela, o dia do build)', () => {
    const changed = { ...event, updated: new Date('2026-11-10T23:30:00Z') } // 10/11 23:30 UTC = 10/11 em Lisboa
    const xml = renderSitemap(site, [''], [changed, { ...event, slug: 'outro' }], '2026-11-17')
    expect(xml).toContain(`<loc>${site}event/${event.slug}/</loc><lastmod>2026-11-10</lastmod>`)
    expect(xml).toContain(`<loc>${site}en/event/${event.slug}/</loc><lastmod>2026-11-10</lastmod>`)
    expect(xml).toContain(`<loc>${site}event/outro/</loc><lastmod>2026-11-17</lastmod>`)
    expect(xml).toContain(`<loc>${site}</loc><lastmod>2026-11-17</lastmod>`)
  })
})
