import { describe, expect, it } from 'vitest'
import type { DanceEvent } from '../domain/event'
import { breadcrumbJsonLd, eventJsonLd, eventListJsonLd, jsonLdGraph, organizationJsonLd, websiteJsonLd } from './eventJsonLd'

const event: DanceEvent = {
  id: 'a',
  slug: 'a',
  title: 'Festa Mirage',
  genres: ['Kizomba'],
  rawTag: 'Kizomba',
  price: '5€',
  start: new Date('2026-07-03T21:00:00Z'),
  end: new Date('2026-07-04T03:00:00Z'),
  allDay: false,
  venue: { location: 'Mirage', name: 'Mirage Lounge', address: 'R. Heróis de Chaimite 31, Odivelas', lat: 38.79, lng: -9.18 },
  description: 'Mais info:<br>@mirage &amp; amigos',
  links: [],
  calendarUrl: '',
  source: 'pasdedeux',
}

const site = 'https://x/'

describe('eventJsonLd', () => {
  it('evento com hora, endereço em partes, coordenadas, organizador e preço simples', () => {
    expect(eventJsonLd(event, 'https://x/event/a/', site)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'DanceEvent',
      name: 'Festa Mirage',
      startDate: '2026-07-03T21:00:00.000Z',
      endDate: '2026-07-04T03:00:00.000Z',
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      url: 'https://x/event/a/',
      // Já passou: só a imagem geral.
      image: ['https://x/og-image.jpg'],
      description: 'Mais info:\n@mirage & amigos',
      keywords: 'Kizomba',
      location: {
        '@type': 'Place',
        name: 'Mirage Lounge',
        address: { '@type': 'PostalAddress', streetAddress: 'R. Heróis de Chaimite 31, Odivelas' },
        geo: { '@type': 'GeoCoordinates', latitude: 38.79, longitude: -9.18 },
      },
      organizer: { '@type': 'Organization', name: '@mirage', url: 'https://www.instagram.com/mirage/' },
      offers: {
        '@type': 'Offer',
        price: 5,
        priceCurrency: 'EUR',
        url: 'https://x/event/a/',
        availability: 'https://schema.org/InStock',
      },
    })
  })

  it('endereço do Google Maps: rua, código postal, localidade e país', () => {
    const venue = {
      location: 'A Voz do Operário, R. da Voz do Operário 13, 1100-621 Lisboa, Portugal',
      name: 'A Voz do Operário',
      address: 'R. da Voz do Operário 13, 1100-621 Lisboa, Portugal',
    }
    expect(eventJsonLd({ ...event, venue }, 'u', site).location).toEqual({
      '@type': 'Place',
      name: 'A Voz do Operário',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'R. da Voz do Operário 13',
        postalCode: '1100-621',
        addressLocality: 'Lisboa',
        addressCountry: 'PT',
      },
    })
  })

  it('evento por vir: a imagem dele, no idioma da página, e a geral; numa série, a do link fixo', () => {
    const next = { ...event, start: new Date('2099-01-04T20:00:00Z'), end: new Date('2099-01-04T23:00:00Z') }
    expect(eventJsonLd(next, 'u', site, 'en').image).toEqual(['https://x/og/en/a.jpg', 'https://x/og-image.jpg'])
    expect(eventJsonLd({ ...next, series: 'mirage' }, 'u', site, 'en').image).toEqual(['https://x/og/mirage.jpg', 'https://x/og-image.jpg'])
  })

  it('calendário só com o nome de um local conhecido: o endereço da página do local', () => {
    const venue = { location: 'Jazzy Dance Studios (Jazzy Santos)', name: 'Jazzy Dance Studios (Jazzy Santos)', address: '' }
    expect(eventJsonLd({ ...event, venue }, 'u', site).location).toEqual({
      '@type': 'Place',
      name: 'Jazzy Dance Studios (Jazzy Santos)',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Av. Brasília 254',
        postalCode: '1200-109',
        addressLocality: 'Lisboa',
        addressCountry: 'PT',
      },
    })
  })

  it('local sem endereço fica com o nome (nada inventado)', () => {
    const venue = { location: 'Mirage', name: 'Mirage', address: '' }
    expect(eventJsonLd({ ...event, venue }, 'u', site).location).toEqual({ '@type': 'Place', name: 'Mirage', address: 'Mirage' })
  })

  it('DJs e professores viram performers; "Organização:" vira organizador', () => {
    const description = 'Organização: WCS Portugal<br>🎧 DJ Oksi @ksuh_oh<br>Workshop com @dcasty'
    const ld = eventJsonLd({ ...event, description }, 'u', site)
    expect(ld.organizer).toEqual({ '@type': 'Organization', name: 'WCS Portugal' })
    expect(ld.performer).toEqual([
      { '@type': 'Person', name: '@ksuh_oh', url: 'https://www.instagram.com/ksuh_oh/' },
      { '@type': 'Person', name: '@dcasty', url: 'https://www.instagram.com/dcasty/' },
    ])
  })

  it('sem descrição: estilos e local; preço com opções usa o menor; grátis', () => {
    const ld = eventJsonLd({ ...event, description: undefined, price: '5€ ou 7€' }, 'u', site)
    expect(ld.description).toBe('Kizomba · Mirage Lounge')
    expect(ld.offers).toMatchObject({ price: 5 })
    expect(ld).not.toHaveProperty('organizer')
    const free = eventJsonLd({ ...event, price: 'Grátis' }, 'u', site)
    expect(free).toMatchObject({ offers: { price: 0 }, isAccessibleForFree: true })
    expect(eventJsonLd({ ...event, price: 'Pago' }, 'u', site)).not.toHaveProperty('offers')
  })

  it('cancelado e dia inteiro', () => {
    const ld = eventJsonLd(
      { ...event, status: 'cancelled', allDay: true, start: new Date('2026-07-29T23:00:00Z'), end: new Date('2026-08-02T23:00:00Z') },
      'u',
      site,
    )
    expect(ld).toMatchObject({ eventStatus: 'https://schema.org/EventCancelled', startDate: '2026-07-30', endDate: '2026-08-03' })
    expect(ld.offers).not.toHaveProperty('availability')
  })

  it('evento sem local fica fora da lista (o Google exige location)', () => {
    const list = eventListJsonLd([{ ...event, venue: undefined }, event], (e) => `u/${e.id}`, site)
    expect(list.itemListElement).toMatchObject([{ position: 1, item: { url: 'u/a' } }])
  })

  it('lista com posições', () => {
    const list = eventListJsonLd([event, { ...event, id: 'b' }], (e) => `u/${e.id}`, site)
    expect(list).toMatchObject({ '@type': 'ItemList', itemListElement: [{ position: 1 }, { position: 2 }] })
  })
})

describe('site, organização, trilha e @graph', () => {
  it('WebSite no idioma da página e Organization com logo e perfis', () => {
    expect(websiteJsonLd('https://x/en/', 'en')).toMatchObject({ '@type': 'WebSite', url: 'https://x/en/', inLanguage: 'en-US' })
    expect(organizationJsonLd(site)).toMatchObject({ '@type': 'Organization', url: site, logo: 'https://x/pwa-512x512.png' })
  })

  it('BreadcrumbList com posições e @graph sem @context repetido', () => {
    const graph = jsonLdGraph([
      breadcrumbJsonLd([
        { name: 'Lisbon Dance', url: site },
        { name: 'Zouk in Lisbon', url: `${site}en/zouk/` },
      ]),
    ])
    expect(graph).toEqual({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Lisbon Dance', item: site },
            { '@type': 'ListItem', position: 2, name: 'Zouk in Lisbon', item: `${site}en/zouk/` },
          ],
        },
      ],
    })
  })
})
