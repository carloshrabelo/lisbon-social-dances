import { VENUE_PAGES, venuePagePath } from '../../domain/venuePages'

/** Páginas públicas que não estão no menu: o guia e os locais. */
export const EXTRA_PAGES = ['/guide/', ...VENUE_PAGES.map(({ slug }) => venuePagePath(slug))]
