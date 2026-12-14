import { describe, expect, it } from 'vitest'
import { fieldsFromDescription, fillFromDescription } from './descriptionFields'
import { DESCRIPTION_SAMPLES } from './descriptionSamples'
import { emptyDraft } from './eventDraft'

// Quinta-feira.
const TODAY = '2026-12-10'

describe('fieldsFromDescription', () => {
  it('nome: linha curta do começo, sem emojis, só antes da vírgula, caixa alta → título', () => {
    expect(fieldsFromDescription('🔥 ZOUK WEEKEND LISBOA 🔥\nTexto', TODAY).name).toBe('Zouk Weekend Lisboa')
    expect(fieldsFromDescription('🔴 FESTA MENSAL, sábado, das 22h às 4h', TODAY).name).toBe('Festa Mensal')
    expect(fieldsFromDescription('Noite SBK no Clube', TODAY).name).toBe('Noite SBK no Clube')
    // Frase, "Mais info:", lista e duração não são nome.
    expect(fieldsFromDescription('Mais info: @x\nUma noite para dançar até tarde.\n📚 Aulas (1h cada)', TODAY).name).toBeUndefined()
  })

  it('data: escrita (pt/en, numérica) ou o próximo dia da semana citado', () => {
    expect(fieldsFromDescription('13/12 às 21h', TODAY).date).toBe('2026-12-13')
    expect(fieldsFromDescription('Sábado, 20 de dezembro', TODAY).date).toBe('2026-12-20')
    expect(fieldsFromDescription('Friday 19 Dec', TODAY).date).toBe('2026-12-19')
    expect(fieldsFromDescription('Sat Jan 10th', TODAY).date).toBe('2027-01-10')
    expect(fieldsFromDescription('Todas as quintas', TODAY).date).toBe('2026-12-10')
    expect(fieldsFromDescription('Sábado à noite', TODAY).date).toBe('2026-12-12')
    expect(fieldsFromDescription('📍 Quinta do Exemplo', TODAY).date).toBeUndefined()
    // Preço não é data.
    expect(fieldsFromDescription('Entrada 7.50€', TODAY).date).toBeUndefined()
  })

  it('horário: início é o 1º horário; fim, o mais tarde depois de "até" ou num intervalo', () => {
    expect(fieldsFromDescription('das 22h às 4h', TODAY)).toMatchObject({ startTime: '22:00', endTime: '04:00' })
    expect(fieldsFromDescription('10pm - 3am', TODAY)).toMatchObject({ startTime: '22:00', endTime: '03:00' })
    expect(fieldsFromDescription('20h00–21h30 prática\n21h30 milonga até à meia-noite', TODAY)).toMatchObject({
      startTime: '20:00',
      endTime: '00:00',
    })
    expect(fieldsFromDescription('Aula às 19:30 (1h cada)', TODAY)).toEqual({ startTime: '19:30' })
  })

  it('exemplos', () => {
    expect(DESCRIPTION_SAMPLES.map((sample) => fieldsFromDescription(sample.text, TODAY))).toEqual([
      {
        name: 'Festa Mensal',
        date: '2026-12-12',
        startTime: '22:00',
        endTime: '04:00',
        location: 'Clube Recreativo do Exemplo, Rua Exemplo 10, 1100-000 Lisboa',
      },
      { date: '2026-12-10', startTime: '20:00', endTime: '01:00', location: 'Estúdio do Exemplo, Avenida Exemplo 200, Lisboa' },
      {
        name: 'Zouk Weekend Lisboa',
        date: '2026-12-11',
        startTime: '10:30',
        endTime: '05:00',
        location: 'Hotel do Exemplo, Avenida Exemplo 1, Lisboa',
      },
      { name: 'Forró no Jardim', startTime: '17:00', location: 'Jardim do Exemplo, junto ao coreto, Lisboa' },
      { startTime: '20:00', endTime: '00:00', location: 'Sala do Exemplo, Rua Exemplo 5, 1º andar, Lisboa' },
    ])
  })
})

describe('fillFromDescription', () => {
  const defaults = emptyDraft(TODAY)
  const fields = { name: 'Festa', date: '2026-12-12', startTime: '22:00', location: 'Lux' }

  it('ao colar: só os campos vazios ou no valor padrão', () => {
    const draft = { ...defaults, name: 'Meu nome', allDay: true }
    const result = fillFromDescription(draft, fields, defaults, false)
    expect(result.filled).toEqual(['date', 'startTime', 'location'])
    expect(result.draft).toMatchObject({ name: 'Meu nome', date: '2026-12-12', startTime: '22:00', location: 'Lux', allDay: false })
  })

  it('pelo botão: troca todos os encontrados', () => {
    const result = fillFromDescription({ ...defaults, name: 'Meu nome' }, fields, defaults, true)
    expect(result.filled).toEqual(['name', 'date', 'startTime', 'location'])
  })
  it('pelo botão, mantendo o nome: troca os outros; o nome só se estiver vazio', () => {
    const kept = fillFromDescription({ ...defaults, name: 'Meu nome', location: 'Outro' }, fields, defaults, true, ['name'])
    expect(kept.filled).toEqual(['date', 'startTime', 'location'])
    expect(kept.draft).toMatchObject({ name: 'Meu nome', location: 'Lux' })
    expect(fillFromDescription(defaults, fields, defaults, true, ['name']).draft.name).toBe('Festa')
  })
})
