// @vitest-environment jsdom
import '../test/dom'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { byLabel } from '../lib/trackLabels'
import { TrackArea } from './TrackArea'

describe('TrackArea', () => {
  it('marca os clicáveis de dentro com o nome e o valor da opção', () => {
    render(
      <TrackArea id="lab.filter" value={byLabel([{ value: 'yes', label: 'Tem aula' }])}>
        <button type="button">Tem aula</button>
        <span>texto</span>
      </TrackArea>,
    )
    const button = screen.getByRole('button')
    expect(button.dataset.track).toBe('lab.filter')
    expect(button.dataset.trackValue).toBe('yes')
  })

  it('`tag` troca o nome de um clicável específico', () => {
    render(
      <TrackArea id="new.date" tag={(element) => (element.textContent === 'Abrir' ? { id: 'dates.calendar-open' } : undefined)}>
        <button type="button">Abrir</button>
        <button type="button">Outro</button>
      </TrackArea>,
    )
    expect(screen.getByRole('button', { name: 'Abrir' }).dataset.track).toBe('dates.calendar-open')
    expect(screen.getByRole('button', { name: 'Outro' }).dataset.track).toBe('new.date')
  })
})
