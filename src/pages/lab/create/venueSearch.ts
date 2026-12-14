import venues from '../../../content/venues.json'
import { createSearch } from '../../../lib/search'

/** Locais com coordenadas (src/content/venues.json): a lista do campo Local e do chip de local da descrição. */
export const KNOWN_VENUES = Object.keys(venues)

/** Busca dos locais (src/lib/search): palavras em qualquer ordem, começo de palavra e erro de digitação. */
export const searchVenues = createSearch(KNOWN_VENUES, { fields: { venue: (venue) => venue }, primary: (venue) => venue })
