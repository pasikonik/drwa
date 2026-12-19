import { describe, expect, it } from 'vitest'
import { formatDateRange } from '~/utils/format'

describe('formatDateRange', () => {
  it.each([
    ['2027-06-09', '2027-06-13', { day: '9–13', month: 'czerwca', year: '2027', label: '9–13 czerwca 2027' }],
    ['2027-04-28', '2027-05-03', { day: '28–3', month: 'kwietnia\u00a0– maja', year: '2027', label: '28 kwietnia\u2009–\u20093 maja 2027' }],
    ['2026-12-28', '2027-01-03', { day: '28–3', month: 'grudnia\u00a0– stycznia', year: '2026–2027', label: '28 grudnia 2026\u2009–\u20093 stycznia 2027' }],
    ['2027-06-09', '2027-06-09', { day: '9', month: 'czerwca', year: '2027', label: '9 czerwca 2027' }],
  ])('%s → %s', (start, end, expected) => {
    expect(formatDateRange(start, end)).toEqual(expected)
  })
})
