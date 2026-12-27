import { describe, expect, it } from 'vitest'
import { pt } from '../i18n/messages/pt'
import { en } from '../i18n/messages/en'
import { GENRE_PAGES, genrePageAt, genrePageFor, genrePageOf } from './genrePages'
import { GENRES, genreSlug } from './genres'

describe('páginas de estilo', () => {
  it('todo estilo tem página, exceto as variações (juntadas ao pai) e os conjuntos internos', () => {
    const withPage = new Set<string>(GENRE_PAGES.map((page) => page.filter))
    expect(GENRES.filter((genre) => !withPage.has(genre))).toEqual(['Salsa Cubana', 'Balboa', 'American', 'Salão', 'BR'])
  })

  it('slugs únicos, no formato da URL, iguais ao do filtro (menos Tradicionais → balfolk)', () => {
    const slugs = GENRE_PAGES.map((page) => page.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const page of GENRE_PAGES) expect(page.slug).toBe(page.filter === 'Tradicionais' ? 'balfolk' : genreSlug(page.filter))
  })

  it('variações contam como a página do pai; sem página exata', () => {
    expect(genrePageFor('Salsa Cubana')?.slug).toBe('salsa')
    expect(genrePageFor('Balboa')?.slug).toBe('swing')
    expect(genrePageOf('Salsa Cubana')).toBeUndefined()
    expect(genrePageFor('BR')).toBeUndefined()
    expect(genrePageFor('Outros')).toBeUndefined()
  })

  it('caminho → página, com ou sem barra final', () => {
    expect(genrePageAt('/bachata/')?.filter).toBe('Bachata')
    expect(genrePageAt('/west-coast-swing')?.filter).toBe('West Coast Swing')
    expect(genrePageAt('/map')).toBeUndefined()
    expect(genrePageAt('/')).toBeUndefined()
  })

  it('textos nas duas línguas para toda página', () => {
    for (const { slug } of GENRE_PAGES) {
      for (const texts of [pt.genrePages[slug], en.genrePages[slug]]) {
        expect(texts.heading).toBeTruthy()
        expect(texts.intro.length).toBeGreaterThan(40)
      }
    }
    expect(pt.genrePages.bachata.heading).toBe('Dançar bachata em Lisboa')
    expect(en.genrePages.zouk.heading).toBe('Zouk in Lisbon')
  })
})
