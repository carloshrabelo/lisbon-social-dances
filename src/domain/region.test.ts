import { describe, expect, it } from 'vitest'
import type { Venue } from './event'
import { regionOf } from './region'

const at = (location: string, lat?: number, lng?: number) =>
  regionOf({ location, name: location.split(',')[0], address: '', lat, lng } satisfies Venue)

describe('regionOf', () => {
  it('pelo código postal, completo ou só os 4 dígitos', () => {
    expect(at('Rua do Possolo 5-9, 1350-252 Lisboa, Portugal')).toBe('lisbon')
    expect(at('Cais das Pombas, Misericórdia, 1200 Lisboa, Portugal')).toBe('lisbon')
    expect(at('Casa Amarela, Estrada dos Álamos, 2810-144 Almada, Portugal')).toBe('south')
    expect(at('Split Sky Club, R. Guilherme Gomes Fernandes 13, 2900-633 Setúbal, Portugal')).toBe('south')
    expect(at('Mirage Lounge, R. Heróis de Chaimite 31, 2675-376 Odivelas, Portugal')).toBe('odivelas')
    expect(at('BreakPoint Ericeira, 2655-319 Ericeira, Portugal')).toBe('ericeira')
    expect(at('Casa do Fauno, Caminho dos Frades 1, 2710-560 Sintra, Portugal')).toBe('sintra')
    expect(at('Casa da Praia, Av. Marginal, 2775-604 Carcavelos, Portugal')).toBe('cascais')
  })

  it('códigos que começam por 1 fora do concelho de Lisboa', () => {
    expect(at('Fábrica de Alternativas, R. Sofia Carvalho 1A, 1495-122 Algés, Portugal')).toBe('cascais')
    expect(at('Avenida 25 de Abril, 1675-185 Odivelas')).toBe('odivelas')
  })

  it('endereço terminado em Lisboa vale mais que as coordenadas; "Região de Lisboa" é só um nome', () => {
    expect(at('Rua de Santa Apolonia n 59 Lisboa', 38.723, -9.31)).toBe('lisbon')
    expect(at('Aerlis - Associação Empresarial da Região de Lisboa', 38.703, -9.301)).toBe('cascais')
  })

  it('pelas coordenadas', () => {
    expect(at('U Dance School', 38.705, -9.157)).toBe('lisbon')
    expect(at('Praça 25 de Abril de 1974, Algés, Portugal', 38.699, -9.23)).toBe('cascais')
    expect(at('Recreios Desportivos da Trafaria', 38.672598, -9.231537)).toBe('south')
    expect(at('Iate Ben', 38.6968, -9.4215)).toBe('cascais')
    expect(at('Balagan', 38.955, -9.41)).toBe('ericeira')
    expect(at('Palácio Valenças', 38.796, -9.389)).toBe('sintra')
    expect(at('Associação Luiz Pereira Motta', 38.832, -9.178)).toBe('odivelas')
  })

  it('pelo nome da localidade', () => {
    expect(at('Arroios, Lisboa (call number)')).toBe('lisbon')
    expect(at('Costa de Caparica, Praia do Barbas')).toBe('south')
    expect(at('Smile & move, Rua das Tulipas 44, carcavelos')).toBe('cascais')
  })

  it('fora da Grande Lisboa', () => {
    expect(at('Largo S. Pedro 49, 4300-473 Porto')).toBe('outside')
    expect(at('Évora', 38.570774, -7.909281)).toBe('outside')
    expect(at('Mercado Municipal do Montijo', 38.706, -8.974)).toBe('south')
  })

  it('desconhecido: nenhuma', () => {
    expect(at('A anunciar')).toBeUndefined()
    expect(regionOf(undefined)).toBeUndefined()
  })
})
