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
