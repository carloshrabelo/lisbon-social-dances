import { describe, expect, it } from 'vitest'
import { classHint } from './classes'

const hint = (description: string, title = 'Dance Night') => classHint({ title, description })

describe('classHint', () => {
  it('aula com horário é certa (exemplos do calendário)', () => {
    expect(hint('🕢 19:45-20:00 Warm-up<br>🕗 20:00-21:00 Workshop by Ana')).toEqual({
      certainty: 'yes',
      snippet: '🕗 20:00-21:00 Workshop by Ana',
    })
    expect(hint('📚 Aulas de Abertura | 17h30 às 18h30:')?.certainty).toBe('yes')
    expect(hint('Bachata lesson (1 hour – starts at 19:00) 💃')?.certainty).toBe('yes')
    expect(hint('🕥21h30 Aula Salsa com Tanya')?.certainty).toBe('yes')
    expect(hint('📚 Opening Classes | 5:30 PM – 6:30 PM:')?.certainty).toBe('yes')
  })

  it('abertura da noite sem horário é certa', () => {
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

  it('sem aula: undefined (palavras parecidas não contam)', () => {
    expect(hint('Mais informações e inscrições em breve. Classic tunes all night.')).toBeUndefined()
    expect(classHint({ title: 'Social' })).toBeUndefined()
  })
})
