// @vitest-environment jsdom
import '../test/dom'
import { act, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { eventsInfiniteQueryOptions } from '../api/queries'
import { renderWithProviders, testQueryClient } from '../test/render'
import { OfflineBanner } from './OfflineBanner'

const START = '2026-12-02'

function setOnline(value: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value)
  window.dispatchEvent(new Event(value ? 'online' : 'offline'))
}

afterEach(() => vi.restoreAllMocks())

describe('OfflineBanner', () => {
  it('não aparece com internet', () => {
    setOnline(true)
    renderWithProviders(<OfflineBanner startDate={START} />)
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('sem internet e com eventos salvos: diz de quando eles são', () => {
    setOnline(false)
    const queryClient = testQueryClient()
    queryClient.setQueryData(
      eventsInfiniteQueryOptions(START).queryKey,
      { pages: [], pageParams: [] },
      {
        updatedAt: Date.parse('2026-12-01T14:32:00Z'),
      },
    )
    renderWithProviders(<OfflineBanner startDate={START} />, { queryClient })
    expect(screen.getByRole('status').textContent).toMatch(/^Sem internet: mostrando os eventos salvos em 01\/12\/2026,? \d{2}:32\.$/)
  })

  it('sem internet e sem nada salvo', () => {
    setOnline(false)
    renderWithProviders(<OfflineBanner startDate={START} />)
    expect(screen.getByRole('status').textContent).toBe('Sem internet e sem eventos salvos no aparelho.')
  })

  it('some quando a conexão volta', () => {
    setOnline(false)
    renderWithProviders(<OfflineBanner startDate={START} />)
    expect(screen.getByRole('status')).toBeTruthy()
    act(() => setOnline(true))
    expect(screen.queryByRole('status')).toBeNull()
  })
})
