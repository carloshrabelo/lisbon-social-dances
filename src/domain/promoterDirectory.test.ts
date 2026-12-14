import { describe, expect, it } from 'vitest'
import type { DanceEvent } from './event'
import directory from '../content/promoters.json'
import names from '../content/promoter-names.json'
import {
  collectPromoters,
  eventsOf,
  mergePromoters,
  profileNames,
  type PromoterEntry,
  rankedRoles,
  similarHandles,
  socialOf,
} from './promoterDirectory'

const venue = (name: string) => ({ name, location: name, address: '' })

const event = (over: Partial<DanceEvent>): DanceEvent => ({
  id: 'x',
  slug: 'x',
  title: 'Noite',
  genres: [],
  rawTag: '',
  start: new Date('2026-11-20T20:00:00Z'),
  end: new Date('2026-11-20T23:00:00Z'),
  allDay: false,
  links: [],
  calendarUrl: '',
  source: 'pasdedeux',
  ...over,
})

describe('socialOf', () => {
  it.each([
    ['https://www.facebook.com/espacobaiao/', 'facebook', 'https://facebook.com/espacobaiao'],
    ['https://www.tiktok.com/@dalebachata?lang=pt', 'tiktok', 'https://tiktok.com/@dalebachata'],
    ['https://youtube.com/@forrovinyl', 'youtube', 'https://youtube.com/@forrovinyl'],
    ['https://linktr.ee/tropicavana', 'linktree', 'https://linktr.ee/tropicavana'],
    ['https://chat.whatsapp.com/AbC123', 'whatsapp', 'https://chat.whatsapp.com/AbC123'],
    ['https://www.espacobaiao.pt/', 'website', 'https://espacobaiao.pt'],
    ['https://bluesswinglisboa.com/eventos/x', 'website', 'https://bluesswinglisboa.com'],
    ['https://youtube.com/channel/UC123', 'youtube', 'https://youtube.com/channel/UC123'],
  ])('%s', (url, kind, clean) => {
    expect(socialOf(url)).toEqual({ kind, url: clean })
  })

  it.each([
    'https://www.facebook.com/events/123/',
    'https://www.instagram.com/espacobaiao/',
    'https://maps.app.goo.gl/abc',
    'https://www.eventbrite.pt/',
    'https://www.youtube.com/watch?v=1',
    'https://shotgun.live/pt-pt/events/x',
    'https://www.facebook.com/share/abc',
    'https://thelastseat.com/kmfas',
    'https://buytickets.at/dansunday/123',
    'https://3cket.com/event/x',
    'nao é url',
  ])('não é perfil: %s', (url) => {
    expect(socialOf(url)).toBeUndefined()
  })
})

describe('collectPromoters', () => {
  const day = (e: DanceEvent) => e.start.toISOString().slice(0, 10)

  it('junta locais, estilos e redes por perfil', () => {
    const found = collectPromoters(
      [
        event({
          description: 'Mais info: @espacobaiao',
          venue: venue('Teatro A Barraca'),
          genres: ['Forró'],
          links: ['https://facebook.com/espacobaiao'],
        }),
        event({
          description: 'Mais info: @espacobaiao',
          venue: venue('Teatro A Barraca'),
          genres: ['Forró'],
          start: new Date('2026-12-01T20:00:00Z'),
        }),
        event({
          description: 'Mais info: @espacobaiao @djay.marto',
          venue: venue('Mercado'),
          genres: ['Forró', 'Samba'],
          links: ['https://facebook.com/outro'],
        }),
      ],
      day,
    )
    expect(found.espacobaiao).toEqual({
      role: 'promoter',
      socials: { instagram: 'https://www.instagram.com/espacobaiao/', facebook: 'https://facebook.com/espacobaiao' },
      venues: ['Teatro A Barraca', 'Mercado'],
      genres: ['Forró', 'Samba'],
      lastSeen: '2026-12-01',
      // Mesmo id nos três (o padrão do teste): um evento só.
      sources: ['pasdedeux'],
      events: [['x', 'Noite']],
    })
    // Link de evento com dois promotores não é atribuído a ninguém.
    expect(found['djay.marto'].socials.facebook).toBeUndefined()
  })
})

describe('mergePromoters', () => {
  const entry = (over: Partial<PromoterEntry> = {}): PromoterEntry => ({
    role: 'promoter',
    socials: {},
    venues: [],
    genres: [],
    lastSeen: '2026-01-01',
    ...over,
  })

  it('mantém o que estava (nome, foto, papel, redes), acrescenta o novo e avança lastSeen', () => {
    const merged = mergePromoters(
      {
        zeta: entry({ venues: ['A'] }),
        baiao: entry({
          name: 'Espaço Baião',
          photo: 'promoters/baiao.webp',
          role: 'teacher',
          socials: { facebook: 'https://facebook.com/manual' },
          venues: ['A'],
          genres: ['Forró'],
          lastSeen: '2026-10-01',
        }),
      },
      {
        baiao: entry({
          socials: { instagram: 'https://www.instagram.com/baiao/', facebook: 'https://facebook.com/auto' },
          venues: ['B', 'A'],
          genres: ['Samba'],
          lastSeen: '2026-11-01',
        }),
      },
    )
    expect(Object.keys(merged)).toEqual(['baiao', 'zeta'])
    expect(merged.baiao).toEqual({
      name: 'Espaço Baião',
      photo: 'promoters/baiao.webp',
      role: 'teacher',
      socials: { instagram: 'https://www.instagram.com/baiao/', facebook: 'https://facebook.com/manual' },
      venues: ['A', 'B'],
      genres: ['Forró', 'Samba'],
      lastSeen: '2026-11-01',
    })
  })

  it('estilos corrigidos à mão (genresFixed) não ganham os dos eventos', () => {
    const merged = mergePromoters(
      { rolezouk: entry({ genres: ['Zouk'], genresFixed: true }) },
      { rolezouk: entry({ genres: ['Kizomba', 'Zouk'], lastSeen: '2026-02-01' }) },
    )
    expect(merged.rolezouk).toMatchObject({ genres: ['Zouk'], genresFixed: true, lastSeen: '2026-02-01' })
  })

  it('incorpora os aliases ao perfil certo (do arquivo e do que foi encontrado)', () => {
    const merged = mergePromoters(
      {
        'dale.events': entry({ aliases: ['dale.eventss'], venues: ['A'] }),
        'dale.eventss': entry({ venues: ['B'], lastSeen: '2026-05-01' }),
      },
      {
        'dale.eventss': entry({ socials: { instagram: 'https://www.instagram.com/dale.eventss/' }, venues: ['C'], lastSeen: '2026-12-01' }),
      },
    )
    expect(Object.keys(merged)).toEqual(['dale.events'])
    expect(merged['dale.events']).toMatchObject({
      aliases: ['dale.eventss'],
      socials: { instagram: 'https://www.instagram.com/dale.events/' },
      venues: ['A', 'B', 'C'],
      lastSeen: '2026-12-01',
    })
  })
})

describe('collectPromoters: papel', () => {
  it('promotor se veio em "Mais info"; senão o papel mais comum', () => {
    const day = () => '2026-11-20'
    const found = collectPromoters(
      [
        event({ description: 'DJ @x.som<br>Mais info: @casa' }),
        event({ description: 'DJ @x.som e aula com @prof' }),
        event({ description: 'Mais info: @x.som' }),
      ],
      day,
    )
    expect(found['x.som'].role).toBe('promoter')
    expect(found.casa.role).toBe('promoter')
  })
})

describe('similarHandles', () => {
  it('acha grafias parecidas', () => {
    expect(
      similarHandles([
        'dale.events',
        'dale.eventss',
        'tropicavana.bar',
        'tropicavana_bar',
        'dansundayoficial',
        'dancesundayoficial',
        'dalesalsa.pt',
        'dalebachata.pt',
      ]),
    ).toEqual([
      ['dale.events', 'dale.eventss'],
      ['dancesundayoficial', 'dansundayoficial'],
      ['tropicavana.bar', 'tropicavana_bar'],
    ])
  })
})

describe('collectPromoters: citados só pelo nome', () => {
  it('entram com a chave name:<nome>, o nome e o papel', () => {
    const event = {
      description: '🎶 DJ Duarte Ferreira – Pista Salsa\nProfessores: Marta',
      venue: undefined,
      genres: [],
      links: [],
    } as unknown as DanceEvent
    const directory = collectPromoters([event], () => '2026-12-20')
    expect(directory['name:duarte ferreira']).toMatchObject({ name: 'Duarte Ferreira', role: 'dj', socials: {}, lastSeen: '2026-12-20' })
    expect(directory['name:marta']).toMatchObject({ name: 'Marta', role: 'teacher' })
    expect(similarHandles(Object.keys(directory))).toEqual([])
  })
})

describe('mergePromoters: citado pelo nome ligado a um perfil', () => {
  it('"name:<nome>" em aliases junta as citações pelo nome no @', () => {
    const existing = {
      raydjmusic: {
        name: 'Ray DJ Music',
        role: 'dj',
        aliases: ['name:ray dj music'],
        socials: { instagram: 'https://www.instagram.com/raydjmusic/' },
        venues: [],
        genres: [],
        lastSeen: '2026-12-19',
      },
    } satisfies Record<string, PromoterEntry>
    const event = { description: '🎶 Ray DJ Music – Pista Bachata', venue: venue('Udance'), genres: [], links: [] } as unknown as DanceEvent
    const merged = mergePromoters(
      existing,
      collectPromoters([event], () => '2026-12-27'),
    )
    expect(Object.keys(merged)).toEqual(['raydjmusic'])
    expect(merged.raydjmusic).toMatchObject({
      name: 'Ray DJ Music',
      socials: { instagram: 'https://www.instagram.com/raydjmusic/' },
      venues: ['Udance'],
      lastSeen: '2026-12-27',
    })
  })
})

describe('eventsOf', () => {
  const event = (id: string, description: string) => ({ id, description }) as unknown as DanceEvent
  const entry = (aliases?: string[]): PromoterEntry => ({
    role: 'dj',
    socials: {},
    venues: [],
    genres: [],
    lastSeen: '',
    ...(aliases ? { aliases } : {}),
  })
  const events = [
    event('a', 'DJ @ric.ornelas'),
    event('b', '🎶 DJ Ornelas – Pista Salsa'),
    event('c', 'Mais info: @outro'),
    event('d', 'Com @RIC.ORNELAS'),
  ]

  it('pelo @, pelas grafias (inclusive o nome sem @) e sem diferenciar maiúsculas', () => {
    expect(eventsOf('ric.ornelas', entry(['name:ornelas']), events).map((e) => e.id)).toEqual(['a', 'b', 'd'])
    expect(eventsOf('ric.ornelas', entry(), events).map((e) => e.id)).toEqual(['a', 'd'])
  })

  it('quem só tem nome, pelo nome', () => {
    expect(eventsOf('name:ornelas', { ...entry(), name: 'Ornelas' }, events).map((e) => e.id)).toEqual(['b'])
  })
})

describe('mergePromoters: eventos', () => {
  it('acrescenta os novos, sem repetir o id, e não apaga os que saíram da busca', () => {
    const base: PromoterEntry = {
      role: 'dj',
      socials: {},
      venues: [],
      genres: [],
      lastSeen: '2026-11-01',
      events: [
        ['a', 'Antigo'],
        ['b', 'Festa'],
      ],
    }
    const extra: PromoterEntry = {
      role: 'dj',
      socials: {},
      venues: [],
      genres: [],
      lastSeen: '2026-12-01',
      events: [
        ['b', 'Festa (novo nome)'],
        ['c', 'Nova'],
      ],
    }
    expect(mergePromoters({ p: base }, { p: extra }).p.events).toEqual([
      ['a', 'Antigo'],
      ['b', 'Festa (novo nome)'],
      ['c', 'Nova'],
    ])
  })
})

describe('profileNames', () => {
  it('nome → Instagram e nome completo de quem tem "name:<nome>" nos aliases', () => {
    const entry = (over: Partial<PromoterEntry>): PromoterEntry => ({
      role: 'dj',
      socials: {},
      venues: [],
      genres: [],
      lastSeen: '',
      ...over,
    })
    expect(
      profileNames({
        raydjmusic: entry({ aliases: ['name:ray dj music'], socials: { instagram: 'https://www.instagram.com/raydjmusic/' } }),
        'ric.ornelas': entry({ name: 'Ricardo Ornelas', aliases: ['name:ornelas', 'ricornelas'] }),
        outro: entry({}),
        'name:fulano': entry({ aliases: ['name:fulaninho'] }),
      }),
    ).toEqual({
      ornelas: { url: 'https://www.instagram.com/ric.ornelas/', name: 'Ricardo Ornelas' },
      'ray dj music': { url: 'https://www.instagram.com/raydjmusic/' },
    })
  })

  it('src/content/promoter-names.json em dia com o promoters.json (senão: pnpm promoters:update)', () => {
    expect(names).toEqual(profileNames(directory as unknown as Record<string, PromoterEntry>))
  })

  it('notLinks: o link que não é da pessoa não entra, e o já gravado sai; bilheteria também não', () => {
    const entry = (socials: PromoterEntry['socials'], notLinks?: string[]): PromoterEntry => ({
      role: 'promoter',
      socials,
      venues: [],
      genres: [],
      lastSeen: '2026-01-01',
      ...(notLinks ? { notLinks } : {}),
    })
    const existing = {
      forro: entry({ instagram: 'https://www.instagram.com/forro/', website: 'https://bilhetes.example' }, [
        'bilhetes.example',
        'https://facebook.com/outra',
      ]),
      outro: entry({ website: 'https://book.stripe.com' }),
    }
    const found = { forro: entry({ facebook: 'https://facebook.com/outra', tiktok: 'https://tiktok.com/@forro' }) }
    const merged = mergePromoters(existing, found)
    expect(merged.forro.socials).toEqual({ instagram: 'https://www.instagram.com/forro/', tiktok: 'https://tiktok.com/@forro' })
    expect(merged.forro.notLinks).toEqual(['bilhetes.example', 'https://facebook.com/outra'])
    expect(merged.outro.socials).toEqual({})
  })

  it('rankedRoles: professor antes de DJ e dos demais', () => {
    const entry = (role: PromoterEntry['role'], otherRoles?: PromoterEntry['role'][]): PromoterEntry => ({
      role,
      ...(otherRoles ? { otherRoles } : {}),
      socials: {},
      venues: [],
      genres: [],
      lastSeen: '',
    })
    expect(rankedRoles(entry('dj', ['teacher']))).toEqual(['teacher', 'dj'])
    expect(rankedRoles(entry('other', ['dj', 'promoter']))).toEqual(['promoter', 'dj', 'other'])
    expect(rankedRoles(entry('venue'))).toEqual(['venue'])
  })
})

describe('promoters.json', () => {
  it('quem é professor e DJ tem professor como papel principal', () => {
    const entries = Object.entries(directory as Record<string, PromoterEntry>)
    const djFirst = entries.filter(([, entry]) => entry.role === 'dj' && entry.otherRoles?.includes('teacher')).map(([key]) => key)
    expect(djFirst).toEqual([])
  })
})
