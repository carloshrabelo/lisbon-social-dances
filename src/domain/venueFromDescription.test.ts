import { describe, expect, it } from 'vitest'
import { locationFromDescription } from './venueFromDescription'

const VENUES = {
  'Lisboa Ginásio Clube, Rua Jardim do Regedor 37, 1150-193 Lisboa, Portugal': { name: 'Lisboa Ginásio Clube' },
}

describe('locationFromDescription', () => {
  it.each([
    ['Mais info\n🎟️ 3 options: 45€\n📍Casa do Alentejo\nVisit: x', 'Casa do Alentejo'],
    ['📍 Rua das Flores 10, Lisboa', 'Rua das Flores 10, Lisboa'],
    ['<p>📍 <b>Lugar Novo</b></p><p>Outra linha</p>', 'Lugar Novo'],
    ['📍Lugar Novo.', 'Lugar Novo'],
    ['📍 Lugar Um\n📍 Lugar Dois', 'Lugar Um'],
    // Formatação do WhatsApp: *negrito*, _itálico_, ~riscado~ (o _ do meio de uma palavra fica).
    ['📍 *Casa do Alentejo*', 'Casa do Alentejo'],
    ['📍*_Rua das Flores 10_*, ~Lisboa~', 'Rua das Flores 10, Lisboa'],
    ['📍 **Espaço_Baião**', 'Espaço_Baião'],
  ])('linha do 📍: %s', (description, location) => {
    expect(locationFromDescription(description, VENUES)).toBe(location)
  })

  it('nome de um local do venues.json → a chave dele (com coordenadas)', () => {
    expect(locationFromDescription('📍lisboa ginasio clube', VENUES)).toBe(
      'Lisboa Ginásio Clube, Rua Jardim do Regedor 37, 1150-193 Lisboa, Portugal',
    )
  })

  it('o 📍 com o nome do evento não é local', () => {
    const description = '📍 TROPICAL OPORTO DANCE CONGRESS\n📅 24 al 26 de julio'
    expect(locationFromDescription(description, VENUES, 'Festival Tropical Oporto Dance Congress')).toBeUndefined()
    expect(locationFromDescription(description, VENUES, 'Festival Tropical Oporto Dance')).toBeUndefined()
    expect(locationFromDescription('📍 Lux Frágil', VENUES, 'Kizomba no Lux')).toBe('Lux Frágil')
    expect(locationFromDescription('📍Lisboa Ginásio Clube', VENUES, 'Festival TIPDI Duo')).toBe(
      'Lisboa Ginásio Clube, Rua Jardim do Regedor 37, 1150-193 Lisboa, Portugal',
    )
  })

  it.each(['Sem alfinete: Local: Casa do Alentejo', '📍 Lisboa', '📍 Lisbon, Portugal', '📍', '📍 123', '', undefined])(
    'sem local: %s',
    (description) => {
      expect(locationFromDescription(description, VENUES)).toBeUndefined()
    },
  )
})
