// @vitest-environment jsdom
import '../test/dom'
import { act, render } from '@testing-library/react'
import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { describe, expect, it } from 'vitest'
import { applyTrackTag, type TrackTag, useTrackTags } from './useTrackTags'

describe('applyTrackTag', () => {
  it('põe o nome e o valor', () => {
    const button = document.createElement('button')
    applyTrackTag(button, { id: 'feed.load-more', value: 'x' })
    expect(button.dataset.track).toBe('feed.load-more')
    expect(button.dataset.trackValue).toBe('x')
  })

  it('tira um valor antigo quando o novo não tem', () => {
    const button = document.createElement('button')
    applyTrackTag(button, { id: 'dates.preset', value: 'Hoje' })
    applyTrackTag(button, { id: 'dates.calendar-open' })
    expect(button.dataset.track).toBe('dates.calendar-open')
    expect(button.dataset.trackValue).toBeUndefined()
  })
})

const tagByText: TrackTag = (element) => ({ id: 'lab.filter', value: element.textContent ?? undefined })

function Area({ labels, popup }: { labels: string[]; popup?: string[] }) {
  const ref = useRef<HTMLDivElement>(null)
  useTrackTags(ref, 'button', tagByText)
  return (
    <div ref={ref}>
      {labels.map((label) => (
        <button key={label} type="button">
          {label}
        </button>
      ))}
      {popup && (
        <>
          <button type="button" aria-controls="popup" aria-expanded="true">
            abrir
          </button>
          {createPortal(
            <div id="popup">
              {popup.map((label) => (
                <button key={label} type="button">
                  {label}
                </button>
              ))}
            </div>,
            document.body,
          )}
        </>
      )}
    </div>
  )
}

const tracked = () => [...document.querySelectorAll<HTMLElement>('[data-track]')].map((element) => element.dataset.trackValue)

describe('useTrackTags', () => {
  it('marca os clicáveis de dentro, inclusive os que aparecem depois', async () => {
    const { rerender } = render(<Area labels={['a']} />)
    expect(tracked()).toEqual(['a'])
    rerender(<Area labels={['a', 'b']} />)
    await act(() => Promise.resolve())
    expect(tracked()).toEqual(['a', 'b'])
  })

  it('segue o popup aberto num portal (aria-controls)', async () => {
    render(<Area labels={[]} popup={['dia 1', 'dia 2']} />)
    await act(() => Promise.resolve())
    expect(tracked()).toEqual(['abrir', 'dia 1', 'dia 2'])
  })
})
