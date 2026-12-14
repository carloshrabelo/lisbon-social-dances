import { describe, expect, it } from 'vitest'
import { toDanceEvent } from '../../../domain/event'
import { labeledPrice } from '../../../domain/price/labeledPrice'
import {
  checkPrice,
  descriptionPriceSuggestions,
  draftAsText,
  draftFromEvent,
  draftPrice,
  draftStyles,
  draftSummary,
  draftToGCalEvent,
  emptyDraft,
  type EventDraft,
  googleCalendarCreateUrl,
  pickTitleStyle,
  withName,
  placeStyle,
  priceSuggestions,
  readsFromDescription,
} from './eventDraft'

const draft = (patch: Partial<EventDraft> = {}): EventDraft => ({
  ...emptyDraft('2026-12-12'),
  tags: ['SBK'],
  name: 'Festa na Aerlis',
  price: '7€ (4€ Sócios)',
  location: 'Aerlis, Rua X 1, Lisboa',
  ...patch,
})

describe('draftSummary', () => {
  it('monta "Tag • Nome • Preço" e pula partes vazias', () => {
    expect(draftSummary(draft())).toBe('SBK • Festa na Aerlis • 7€ (4€ Sócios)')
    expect(draftSummary(draft({ price: ' ' }))).toBe('SBK • Festa na Aerlis')
    expect(draftSummary(draft({ tags: [], description: 'Aula de Salsa' }))).toBe('Salsa • Festa na Aerlis • 7€ (4€ Sócios)')
    // Estilo no nome também conta.
    expect(draftSummary(draft({ tags: [], name: 'Noite de Forró' }))).toBe('Forró • Noite de Forró • 7€ (4€ Sócios)')
    // Juntos formam SBK: a sigla vai no título.
    expect(draftSummary(draft({ tags: [], description: 'Salsa, Bachata e Kizomba' }))).toBe('SBK • Festa na Aerlis • 7€ (4€ Sócios)')
    // Vários sem combinação: sem tag.
    expect(draftSummary(draft({ tags: [], description: 'Salsa e Kizomba' }))).toBe('Festa na Aerlis • 7€ (4€ Sócios)')
    // Salsa já está em Latinas: conta um estilo só.
    expect(draftSummary(draft({ tags: [], description: 'Latinas, com aula de Salsa' }))).toBe('Latinas • Festa na Aerlis • 7€ (4€ Sócios)')
    expect(draftSummary(draft({ status: 'cancelled' }))).toBe('(Cancelado) SBK • Festa na Aerlis • 7€ (4€ Sócios)')
  })
})

describe('estilos e preço: título ou descrição', () => {
  it('mostra os estilos do nome, da tag e da descrição, sem repetir', () => {
    expect(draftStyles(draft({ name: 'Noite de Salsa', tags: ['Salsa', 'Forró'], description: 'Kizomba e Forró' }))).toEqual([
      { tag: 'Salsa', source: 'name' },
      { tag: 'Forró', source: 'tag' },
      { tag: 'Kizomba', source: 'description' },
    ])
  })

  it('estilo que cabe na tag do título fica nela', () => {
    expect(placeStyle(draft({ tags: ['Salsa', 'Bachata'] }), 'Kizomba')).toEqual({
      tags: ['Salsa', 'Bachata', 'Kizomba'],
      toDescription: [],
    })
  })

  it('estilo que não cabe vai para a descrição, com os escolhidos que deixam de caber', () => {
    expect(placeStyle(draft({ tags: ['Forró'] }), 'Tango')).toEqual({ tags: [], toDescription: ['Forró', 'Tango'] })
    // Salsa está no nome: já está no título.
    expect(placeStyle(draft({ tags: [], name: 'Noite de Salsa' }), 'Kizomba')).toEqual({ tags: [], toDescription: ['Kizomba'] })
  })

  it('preço: do título, da descrição ou um valor no nome', () => {
    expect(draftPrice(draft())).toEqual({ price: '7€ (4€ Sócios)', source: 'title' })
    expect(draftPrice(draft({ price: '', description: 'Preço: 10€ | 15€' }))).toEqual({ price: '10€ | 15€', source: 'description' })
    expect(draftPrice(draft({ price: '', name: 'Baile 10 €' }))).toEqual({ price: '10€', source: 'name' })
    expect(draftPrice(draft({ price: '', description: 'Festa\nPreço: Entrada 10€' }))).toEqual({
      price: 'Entrada 10€',
      source: 'description',
      unread: true,
    })
    expect(draftPrice(draft({ price: '' }))).toBeUndefined()
  })

  it('linha de preço que o app lê na descrição', () => {
    expect(readsFromDescription('10€ | 15€')).toBe(true)
    expect(readsFromDescription('Gratuito')).toBe(true)
    expect(readsFromDescription('Entrada 10€')).toBe(false)
  })
})

describe('draftToGCalEvent', () => {
  it('sem tag no título, o app lê o nome, o preço e os estilos da descrição', () => {
    const event = toDanceEvent(draftToGCalEvent(draft({ tags: [], description: 'Salsa e Kizomba' }))!)
    expect(event).toMatchObject({ title: 'Festa na Aerlis', price: '7€ (4€ Sócios)', genres: ['Salsa', 'Kizomba'], rawTag: '' })
  })

  it('o app lê o rascunho como foi preenchido', () => {
    const event = toDanceEvent(draftToGCalEvent(draft())!)
    expect(event).toMatchObject({ title: 'Festa na Aerlis', price: '7€ (4€ Sócios)', genres: ['Salsa', 'Bachata', 'Kizomba'] })
    expect(event.start.toISOString()).toBe('2026-12-12T21:00:00.000Z')
    // Fim antes do início: dia seguinte.
    expect(event.end.toISOString()).toBe('2026-12-13T02:00:00.000Z')
  })

  it('horário de verão de Lisboa (UTC+1)', () => {
    const event = toDanceEvent(draftToGCalEvent(draft({ date: '2026-07-10', startTime: '20:00', endTime: '23:30' }))!)
    expect(event.start.toISOString()).toBe('2026-07-10T19:00:00.000Z')
    expect(event.end.toISOString()).toBe('2026-07-10T22:30:00.000Z')
  })

  it('dia inteiro e data inválida', () => {
    expect(draftToGCalEvent(draft({ allDay: true }))).toMatchObject({ start: { date: '2026-12-12' }, end: { date: '2026-12-13' } })
    expect(draftToGCalEvent(draft({ date: '' }))).toBeUndefined()
  })
})

describe('googleCalendarCreateUrl', () => {
  it('abre o Google Agenda preenchido, em hora de Lisboa', () => {
    const url = new URL(googleCalendarCreateUrl(draft({ description: 'Aula às 21h', calendar: 'pasdedeux' }))!)
    expect(url.searchParams.get('action')).toBe('TEMPLATE')
    expect(url.searchParams.get('text')).toBe('SBK • Festa na Aerlis • 7€ (4€ Sócios)')
    expect(url.searchParams.get('dates')).toBe('20261212T210000/20261213T020000')
    expect(url.searchParams.get('ctz')).toBe('Europe/Lisbon')
    expect(url.searchParams.get('details')).toBe('Aula às 21h')
    expect(url.searchParams.get('location')).toBe('Aerlis, Rua X 1, Lisboa')
    expect(url.searchParams.get('src')).toBe('pasdedeux.pt@gmail.com')
  })

  it('dia inteiro: fim exclusivo', () => {
    expect(new URL(googleCalendarCreateUrl(draft({ allDay: true }))!).searchParams.get('dates')).toBe('20261212/20261213')
  })
})

it('draftAsText traz título, data, local e o link', () => {
  const text = draftAsText(draft())
  expect(text).toContain('Título: SBK • Festa na Aerlis • 7€ (4€ Sócios)')
  expect(text).toContain('Quando: sábado, 12 de dezembro de 2026, 21:00–02:00')
  expect(text).toContain('Local: Aerlis, Rua X 1, Lisboa')
  expect(text).toContain('Google Agenda: https://calendar.google.com/')
})

describe('checkPrice', () => {
  it.each(['10€', '5€ ou 10€', 'Gratuito', 'Pago', '5€ a 15€ (flexível)', '10€ sócios / 15€ não sócios'])('%s: ok', (price) => {
    expect(checkPrice(price).level).toBe('ok')
  })

  it('sem € nem palavra de preço: vira nome', () => {
    expect(checkPrice('10').level).toBe('error')
    expect(checkPrice('10€ • x').level).toBe('error')
  })

  it('sem tag no título, o preço precisa começar pelo valor', () => {
    expect(checkPrice('10€', false).level).toBe('ok')
    expect(checkPrice('Entrada 10€', true).level).not.toBe('error')
    expect(checkPrice('Entrada 10€', false).level).toBe('error')
  })

  it('rótulo desconhecido: aviso', () => {
    expect(checkPrice('10€ (com jantar)')).toMatchObject({ level: 'warning' })
  })
})

describe('priceSuggestions', () => {
  it('usa os valores digitados', () => {
    const prices = priceSuggestions('8 12').map((s) => s.price)
    expect(prices).toContain('8€ ou 12€')
    expect(prices).toContain('8€ sócios / 12€ não sócios')
    expect(prices).toContain('8€ até 1h após 12€')
  })

  it('vírgula decimal', () => {
    expect(priceSuggestions('7,5')[0].price).toBe('7,5€')
  })

  it('todas as sugestões são reconhecidas pelo app, sem rótulo desconhecido', () => {
    for (const { price } of priceSuggestions('')) {
      expect(checkPrice(price), price).toMatchObject({ level: 'ok' })
      expect(checkPrice(price, false), price).toMatchObject({ level: 'ok' })
      expect(labeledPrice(price).options.length, price).toBeGreaterThan(0)
    }
  })
})

describe('descriptionPriceSuggestions', () => {
  it('só formatos que o app lê na descrição; "ou" vira "|" (a tabela de valores)', () => {
    const prices = descriptionPriceSuggestions('10 8 12').map((suggestion) => suggestion.price)
    expect(prices).toContain('10€ | 8€ | 12€')
    expect(prices).toContain('10€ sócios / 8€ não sócios')
    expect(prices).toContain('Gratuito')
    expect(prices).not.toContain('10€ ou 8€ ou 12€')
    expect(prices.every(readsFromDescription)).toBe(true)
  })
})

describe('draftFromEvent (Duplicar)', () => {
  const roundTrip = (patch: Partial<EventDraft>) => {
    const original = draft({ calendar: 'pasdedeux', ...patch })
    const gcal = draftToGCalEvent(original)
    if (!gcal) throw new Error('rascunho inválido')
    return { original, copy: draftFromEvent(toDanceEvent(gcal)) }
  }

  it('o rascunho volta igual: tag, nome, preço, dia, horário que vira a noite, local e descrição', () => {
    const { original, copy } = roundTrip({ description: 'Aula às 21h\nCom DJ @diogopto' })
    expect(copy).toEqual(original)
  })

  it('estilo no nome não vira tag; preço só na descrição fica nela; local do 📍 fica na descrição', () => {
    const { copy } = roundTrip({
      tags: [],
      name: 'Noite de Kizomba',
      price: '',
      location: '',
      description: '📍 Aerlis, Rua X 1, Lisboa\nPreço: 5€',
    })
    expect([copy.tags, copy.name, copy.price, copy.location]).toEqual([[], 'Noite de Kizomba', '', ''])
    expect(copy.description).toBe('📍 Aerlis, Rua X 1, Lisboa\nPreço: 5€')
  })

  it('dia inteiro e cancelado', () => {
    const { original, copy } = roundTrip({ allDay: true, status: 'cancelled' })
    expect([copy.allDay, copy.status, copy.date]).toEqual([true, 'cancelled', original.date])
  })
})

describe('pickTitleStyle (prefixo do nome)', () => {
  const base = draft({ tags: [], name: 'Festa' })
  it('sem nada: vira a tag; somando, se combinar; senão troca', () => {
    expect(pickTitleStyle(base, 'Salsa')).toEqual({ tags: ['Salsa'] })
    expect(pickTitleStyle({ ...base, tags: ['Salsa'] }, 'SBK')).toEqual({ tags: ['Salsa', 'SBK'] })
    expect(pickTitleStyle({ ...base, tags: ['Salsa'] }, 'Tango')).toEqual({ tags: ['Tango'] })
  })
  it('estilo do nome fica preso: só soma o que combina; o resto é recusado (nada vai para a descrição)', () => {
    const named = { ...base, name: 'Noite de Salsa' }
    expect(pickTitleStyle(named, 'SBK')).toEqual({ tags: ['SBK'] })
    expect(pickTitleStyle(named, 'Bachata')).toEqual({ reason: 'Não forma tag com Salsa (no nome)' })
    expect(pickTitleStyle(named, 'Tango')).toEqual({ reason: 'Não forma tag com Salsa (no nome)' })
  })
})

describe('withName', () => {
  it('estilo no nome tira do prefixo o escolhido que não combina; o que combina fica', () => {
    const base = draft({ tags: ['Tango'], name: '' })
    expect(withName(base, 'Noite de Kizomba').tags).toEqual([])
    expect(withName({ ...base, tags: ['SBK'] }, 'Noite de Kizomba').tags).toEqual(['SBK'])
    expect(withName(base, 'Noite especial').tags).toEqual(['Tango'])
    expect(withName(base, 'Noite de Kizomba').description).toBe(base.description)
  })
})
