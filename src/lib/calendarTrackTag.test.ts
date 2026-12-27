// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { calendarTrackTag } from './calendarTrackTag'

const tag = calendarTrackTag({
  previousMonth: 'Mês anterior',
  nextMonth: 'Próximo mês',
  previousYear: 'Ano anterior',
  nextYear: 'Próximo ano',
  previousYears: 'Anos anteriores',
  nextYears: 'Próximos anos',
  chooseMonth: 'Escolher mês e ano',
  presets: 'Atalhos',
  rangeStart: 'Escolher o primeiro dia',
  rangeEnd: 'Escolher o último dia',
})

function make(html: string) {
  const host = document.createElement('div')
  host.innerHTML = html
  return host.querySelector<HTMLElement>('button')!
}

describe('calendarTrackTag', () => {
  it('dia: o valor é a data', () => {
    expect(tag(make('<button data-day="2026-12-27">27</button>'))).toEqual({ id: 'dates.calendar-day', value: '2026-12-27' })
  })

  it('setas e botões dos campos, pelo aria-label', () => {
    expect(tag(make('<button aria-label="Próximo mês"></button>'))).toEqual({ id: 'dates.calendar-next-month' })
    expect(tag(make('<button aria-label="Anos anteriores"></button>'))).toEqual({ id: 'dates.calendar-previous-years' })
    expect(tag(make('<button aria-label="Escolher o último dia"></button>'))).toEqual({ id: 'dates.range-end' })
  })

  it('título do mês', () => {
    expect(tag(make('<button aria-label="Dezembro de 2026, Escolher mês e ano"></button>'))).toEqual({
      id: 'dates.calendar-choose-month',
    })
  })

  it('atalhos: o valor é o texto', () => {
    expect(tag(make('<div role="group" aria-label="Atalhos"><button> Próximos 7 dias </button></div>'))).toEqual({
      id: 'dates.preset',
      value: 'Próximos 7 dias',
    })
  })

  it('grade de meses e de anos', () => {
    expect(tag(make('<div role="group" aria-label="2026"><button aria-pressed="false">março</button></div>'))).toEqual({
      id: 'dates.calendar-month',
      value: 'março',
    })
    expect(tag(make('<div role="group" aria-label="Anos"><button aria-pressed="true">2027</button></div>'))).toEqual({
      id: 'dates.calendar-year',
      value: '2027',
    })
  })

  it('outros botões ficam sem marca', () => {
    expect(tag(make('<button>Outro</button>'))).toBeUndefined()
  })
})
