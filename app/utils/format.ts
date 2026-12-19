// DRWA — formatting helpers shared across pages.

const PL = 'pl-PL'

/**
 * 14500 → '14 500 zł'. Accepts the raw Directus value as well: `decimal`
 * columns arrive as strings ('1450.00'), so coerce here rather than relying on
 * Intl's own string handling and on every call site remembering `Number()`.
 *
 * Note: pl-PL sets minimumGroupingDigits=2, so four-digit amounts are not
 * grouped — 1450 formats as '1450 zł', not '1 450 zł'.
 */
export const formatPrice = (price: number | string): string => {
  const n = Number(price)
  return new Intl.NumberFormat(PL).format(Number.isFinite(n) ? n : 0) + ' zł'
}

/** ISO datetime → '4 maja 2026' */
export const formatDate = (dateStr: string): string =>
  new Intl.DateTimeFormat(PL, { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(dateStr)
  )

/**
 * Two ISO datetimes → { day: '28–3', month: 'kwietnia – maja', year: '2027',
 * label: '28 kwietnia – 3 maja 2027' }. Months come in the genitive, which Intl
 * only produces when a day is formatted alongside — hence the range parts.
 * Used for multi-day workshop date display (day/month/year = the list's date tile).
 */
export const formatDateRange = (
  startStr: string,
  endStr: string
): { day: string; month: string; year: string; label: string } => {
  const fmt = new Intl.DateTimeFormat(PL, { day: 'numeric', month: 'long', year: 'numeric' })
  const start = new Date(startStr)
  const end = new Date(endStr)
  const parts = fmt.formatRangeToParts(start, end)
  const pick = (type: Intl.DateTimeFormatPartTypes, sep: string) =>
    parts.filter((p) => p.type === type).map((p) => p.value).join(sep)
  return { day: pick('day', '–'), month: pick('month', '\u00a0– '), year: pick('year', '–'), label: fmt.formatRange(start, end) }
}

/** Strip HTML tags and truncate to maxLen chars with ellipsis. */
export const stripHtml = (html: string, maxLen = 160): string => {
  const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  if (text.length <= maxLen) return text
  const cut = text.lastIndexOf(' ', maxLen)
  return text.slice(0, cut > 0 ? cut : maxLen) + '…'
}

/** Rough reading-time estimate — ~200 wpm. Pass short=true for "4 min" (no suffix). */
export const readTime = (html: string, short = false): string => {
  const words = html.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length
  const mins = Math.max(1, Math.round(words / 200))
  return short ? `${mins} min` : `${mins} min czytania`
}

/** Derive spots label and tone from capacity/booked fields. */
export const workshopSpots = (
  capacity: number | null,
  booked: number | null
): { label: string; tone: 'success' | 'warning' | 'danger' } => {
  if (!capacity) return { label: 'Dostępne miejsca', tone: 'success' }
  const free = capacity - (booked ?? 0)
  if (free <= 0) return { label: 'Brak miejsc', tone: 'danger' }
  if (free <= 2) return { label: `Ostatnie ${free} ${free === 1 ? 'miejsce' : 'miejsca'}`, tone: 'warning' }
  return { label: `${free} wolnych miejsc`, tone: 'success' }
}
