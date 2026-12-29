import type { Venue } from './event'

/**
 * Lisboa (concelho) e as áreas à volta: margem sul do Tejo (Almada a Setúbal), Linha de Cascais (Algés, Oeiras,
 * Carcavelos, Cascais), Sintra e Amadora, Odivelas e Loures (até Vila Franca de Xira), Ericeira e Mafra. Juntas,
 * a Grande Lisboa.
 */
export type Region = 'lisbon' | 'south' | 'cascais' | 'sintra' | 'odivelas' | 'ericeira'
/** `outside`: fora da Grande Lisboa (Porto, Évora, Santarém…). */
type Place = Region | 'outside'
export const REGIONS: readonly Region[] = ['lisbon', 'south', 'cascais', 'sintra', 'odivelas', 'ericeira']

// "1200-109", ou só "1200" antes da localidade ("1200 Lisboa").
const POSTAL_CODE = /\b(\d{4})-\d{3}\b/u
const SHORT_POSTAL_CODE = /\b([1-8]\d{3})\s?(?=\p{Lu}\p{Ll})/u
// Endereço que termina em "Lisboa"; "Região de Lisboa" e "Museu de Lisboa" são só nomes.
const ENDS_IN_LISBON = /(?<!\bde\s)\b(?:Lisboa|Lisbon)(?:,\s*Portugal)?\s*$/u
const TOWNS: [Region, RegExp][] = [
  [
    'south',
    /(?<!\p{L})(?:Almada|Cacilhas|Caparica|Trafaria|Seixal|Amora|Corroios|Barreiro|Moita|Montijo|Alcochete|Palmela|Pinhal Novo|Set[úu]bal|Sesimbra)(?!\p{L})/iu,
  ],
  ['cascais', /(?<!\p{L})(?:Alg[ée]s|Miraflores|Linda-a-Velha|Carnaxide|Oeiras|Porto Salvo|Carcavelos|Parede|Estoril|Cascais)(?!\p{L})/iu],
  ['sintra', /(?<!\p{L})(?:Sintra|Colares|Queluz|Cac[ée]m|Amadora)(?!\p{L})/iu],
  ['odivelas', /(?<!\p{L})(?:Odivelas|Loures|Moscavide|Sacav[ée]m|Alverca|Vila Franca de Xira)(?!\p{L})/iu],
  ['ericeira', /(?<!\p{L})(?:Ericeira|Mafra|Malveira)(?!\p{L})/iu],
  // "Arroios, Lisboa (ligar antes)".
  ['lisbon', /,\s*Lisboa(?!\p{L})/u],
]

const SINTRA_AMADORA = [2605, 2610, 2614, 2650, 2700, 2705, 2710, 2714, 2715, 2720, 2724, 2725, 2735, 2745]
const ERICEIRA_MAFRA = [2640, 2644, 2655, 2665, 2669]

function byPostalCode(code: number): Place {
  // Começam por 1, mas ficam fora do concelho: Algés e Cruz Quebrada; Odivelas (Pontinha, Famões) e Moscavide.
  if (code === 1495) return 'cascais'
  if ((code >= 1675 && code <= 1699) || code === 1885 || code === 1886) return 'odivelas'
  if (code >= 1000 && code <= 1999) return 'lisbon'
  if (code >= 2800 && code <= 2999) return 'south'
  if (code < 2600 || code > 2799) return 'outside'
  if (SINTRA_AMADORA.includes(code)) return 'sintra'
  if (ERICEIRA_MAFRA.includes(code)) return 'ericeira'
  return code >= 2730 ? 'cascais' : 'odivelas'
}

function byCoords(lat: number, lng: number): Place {
  // Ao sul do rio entre Almada e Setúbal; a longitude deixa de fora Cascais (oeste) e o Alentejo (leste).
  if (lat < 38.685 && lat > 38.4 && lng > -9.3 && lng < -8.7) return 'south'
  // Montijo e Alcochete: na margem sul, mas à altura de Lisboa.
  if (lat >= 38.685 && lat < 38.8 && lng >= -9.085 && lng < -8.8) return 'south'
  if (lat >= 38.685 && lat < 38.797 && lng > -9.225 && lng < -9.085) return 'lisbon'
  if (lat < 38.65 || lat > 39.05 || lng < -9.55 || lng > -8.8) return 'outside'
  if (lat < 38.735) return 'cascais'
  if (lng > -9.2) return 'odivelas'
  return lat > 38.88 ? 'ericeira' : 'sintra'
}

/**
 * Região do local: pelo código postal; sem ele, pelo endereço terminado em "Lisboa", pelas coordenadas e, por último,
 * pelo nome da localidade. `undefined` quando não dá para saber.
 */
export function regionOf(venue: Venue | undefined): Place | undefined {
  if (!venue) return undefined
  const postal = venue.location.match(POSTAL_CODE) ?? venue.location.match(SHORT_POSTAL_CODE)
  if (postal) return byPostalCode(Number(postal[1]))
  if (ENDS_IN_LISBON.test(venue.location)) return 'lisbon'
  if (venue.lat !== undefined && venue.lng !== undefined) return byCoords(venue.lat, venue.lng)
  return TOWNS.find(([, towns]) => towns.test(venue.location))?.[0]
}
