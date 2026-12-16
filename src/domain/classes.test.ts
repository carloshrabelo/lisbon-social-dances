import { describe, expect, it } from 'vitest'
import { classHint, classStartMinutes } from './classes'

const hint = (description: string, title = 'Dance Night') => classHint({ title, description })

describe('classHint', () => {
  it('aula com horário é certa (exemplos do calendário)', () => {
    expect(hint('🕢 19:45-20:00 Warm-up<br>🕗 20:00-21:00 Workshop by Ana')).toEqual({
      certainty: 'yes',
      snippet: '🕗 20:00-21:00 Workshop by Ana',
      startMinutes: 20 * 60,
    })
    expect(hint('📚 Aulas de Abertura | 17h30 às 18h30:')?.certainty).toBe('yes')
    expect(hint('Bachata lesson (1 hour – starts at 19:00) 💃')?.certainty).toBe('yes')
    expect(hint('🕥21h30 Aula Salsa com Tanya')?.certainty).toBe('yes')
    expect(hint('📚 Opening Classes | 5:30 PM – 6:30 PM:')?.certainty).toBe('yes')
  })

  it('marcado no events-with-class.json: certa, mesmo sem a descrição dizer', () => {
    expect(classHint({ title: 'Festival "Barulho Bom"' })?.certainty).toBe('yes')
    expect(classHint({ title: 'Barulho Bom Live Music' })).toBeUndefined()
  })

  it('abertura da noite sem horário é certa', () => {
    expect(hint('SPECIAL CLASS | SOCIAL DE BACHATA COM PAULO, BEATRIZ & HUGO 🔥')?.certainty).toBe('yes')
    expect(hint('A noite começa com uma aula de salsa pela Tanya')?.certainty).toBe('yes')
    expect(hint('Our monthly party, with beginners workshop & party for only 5€.')?.certainty).toBe('yes')
    expect(hint('Aula taster de blues')?.certainty).toBe('yes')
  })

  it('só cita aula ou workshop: talvez', () => {
    expect(hint('Aula dr Bachata Miguel & Matilde')).toEqual({ certainty: 'maybe', snippet: 'Aula dr Bachata Miguel & Matilde' })
    expect(hint('Based on everyone’s feedback to my class survey, I decided…')?.certainty).toBe('maybe')
  })

  it('no título é certa', () => {
    expect(hint('', 'Party After Workshop')).toEqual({ certainty: 'yes', snippet: 'Party After Workshop' })
  })

  it('aviso de que não há aula vale mais que as outras linhas (exemplos do calendário)', () => {
    const usual = '<br>20:00 Workshop<br>21:00 Social'
    expect(hint(`No workshop this time — just great music, lots of dancing!${usual}`)).toBeUndefined()
    expect(hint(`No class this week — just an amazing sunset social 🌅${usual}`)).toBeUndefined()
    expect(hint(`Atenção: neste dia, não haverá a aula semanal no horário habitual das 20h30.${usual}`)).toBeUndefined()
    expect(hint(`Sem aula desta vez!${usual}`)).toBeUndefined()
    expect(hint('No workshop this time', 'Party with Workshop')).toBeUndefined()
  })

  it('preço sem a aula ou falta de vaga não é aviso de que não há', () => {
    expect(hint('21:00 Aula de salsa<br>Festa sem aula: 8€')?.certainty).toBe('yes')
    expect(hint('21:00 Class<br>No class: 5€')?.certainty).toBe('yes')
    expect(hint('Vagas Limitadas (não garantimos vaga de workshop no próprio dia)<br>21:00 Workshop')?.certainty).toBe('yes')
    expect(hint('Não perca! 21:00 Workshop de zouk')?.certainty).toBe('yes')
  })

  it('sem aula: undefined (palavras parecidas não contam)', () => {
    expect(hint('Mais informações e inscrições em breve. Classic tunes all night.')).toBeUndefined()
    expect(classHint({ title: 'Social' })).toBeUndefined()
  })

  it('hora da aula, da linha onde ela aparece', () => {
    expect(hint('📚 Aulas de Abertura | 17h30 às 18h30:')?.startMinutes).toBe(17 * 60 + 30)
    expect(hint('Bachata lesson (1 hour – starts at 19:00) 💃')?.startMinutes).toBe(19 * 60)
    expect(hint('🕥21h30 Aula Salsa com Tanya')?.startMinutes).toBe(21 * 60 + 30)
    expect(hint('📚 Opening Classes | 5:30 PM – 6:30 PM:')?.startMinutes).toBe(17 * 60 + 30)
    expect(hint('A noite começa com uma aula de salsa pela Tanya')?.startMinutes).toBeUndefined()
  })
})

describe('classStartMinutes', () => {
  it('aceita 20:00, 21h, 18h30 e 7pm; ignora números soltos', () => {
    expect(classStartMinutes('Aula às 21h')).toBe(21 * 60)
    expect(classStartMinutes('workshop 7pm')).toBe(19 * 60)
    expect(classStartMinutes('Aula 1 de 3, às 20:15')).toBe(20 * 60 + 15)
    expect(classStartMinutes('Aula para 20 pessoas')).toBeUndefined()
  })
})
