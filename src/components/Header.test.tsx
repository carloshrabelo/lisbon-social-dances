// @vitest-environment jsdom
import '../test/dom'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { setFeatureEnabled } from '../lib/featureFlags'
import Header from './Header'

const renderAt = (path: string) => {
  const router = createMemoryRouter([{ path: '*', element: <Header /> }], { initialEntries: [path] })
  render(<RouterProvider router={router} />)
}

describe('Header: Criar evento', () => {
  afterEach(() => setFeatureEnabled('editor', false))

  it('sem a ff:editor, não aparece', () => {
    renderAt('/')
    expect(screen.queryByRole('link', { name: /criar evento|create event/i })).toBeNull()
  })

  it('com a ff:editor, leva para /new', () => {
    setFeatureEnabled('editor', true)
    renderAt('/')
    expect(screen.getByRole('link', { name: /criar evento|create event/i }).getAttribute('href')).toBe('/new')
  })

  it('na própria página /new, some', () => {
    setFeatureEnabled('editor', true)
    renderAt('/new')
    expect(screen.queryByRole('link', { name: /criar evento|create event/i })).toBeNull()
  })
})

describe('Header: páginas dentro de uma área (Lab)', () => {
  const renderWith = (path: string, handle: object) => {
    const router = createMemoryRouter([{ path: '*', element: <Header />, handle }], { initialEntries: [path] })
    render(<RouterProvider router={router} />)
  }
  const back = { to: '/lab', section: 'Lab', label: () => 'Voltar ao Lab' }

  it('mostra o voltar e "Lab · <página>" no lugar do nome do app', () => {
    renderWith('/lab/people', { title: () => 'Pessoas', back })
    expect(screen.getByRole('link', { name: 'Voltar ao Lab' }).getAttribute('href')).toBe('/lab')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Lab·Pessoas')
  })

  it('com abas, mostra a lista de abas com a atual marcada', () => {
    const tabs = [
      { to: '/review', label: 'Texto' },
      { to: '/review/no-price', label: 'Preço' },
    ]
    renderWith('/review/no-price', { title: () => 'Revisão', back, tabs })
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Preço')
  })

  it('sem área, mantém o nome do app e não tem voltar', () => {
    renderAt('/')
    expect(screen.queryByRole('link', { name: 'Voltar ao Lab' })).toBeNull()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Lisbon Dance')
  })
})
