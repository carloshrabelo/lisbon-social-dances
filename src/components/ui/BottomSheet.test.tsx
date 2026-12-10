// @vitest-environment jsdom
import '../../test/dom'
import { act, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BottomSheet } from './BottomSheet'

describe('BottomSheet', () => {
  it('abre como modal e trava a rolagem da página', () => {
    render(
      <BottomSheet label="Filtros" onClose={() => {}}>
        conteúdo
      </BottomSheet>,
    )
    expect(document.querySelector('dialog')?.open).toBe(true)
    expect(document.documentElement.style.overflow).toBe('hidden')
  })

  it('fechada pelo navegador (o "voltar" do Android no Chrome), avisa o dono na hora', () => {
    const onClose = vi.fn()
    const { unmount } = render(
      <BottomSheet label="Filtros" onClose={onClose}>
        conteúdo
      </BottomSheet>,
    )
    const dialog = document.querySelector('dialog')!
    act(() => {
      dialog.close()
      dialog.dispatchEvent(new Event('close'))
    })
    expect(onClose).toHaveBeenCalledTimes(1)
    unmount()
    expect(document.documentElement.style.overflow).toBe('')
  })
})
