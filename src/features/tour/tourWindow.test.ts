import { expect, test } from 'vitest'
import { shouldShowTour, TOUR_DONE, TOUR_LAST_DAY } from './tourWindow'

test('o tour aparece até o último dia, a quem ainda não o viu', () => {
  expect(shouldShowTour('2026-12-29', null)).toBe(true)
  expect(shouldShowTour(TOUR_LAST_DAY, null)).toBe(true)
  expect(shouldShowTour('2027-01-19', null)).toBe(false)
  expect(shouldShowTour('2026-12-29', TOUR_DONE)).toBe(false)
})
