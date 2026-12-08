import { beforeEach, describe, expect, it, vi } from 'vitest'

// The handler runs outside Nitro: stub its auto-imports. $fetch is both Directus and MailerLite.
let body: Record<string, unknown> = {}
const fetchMock = vi.fn()
vi.stubGlobal('defineEventHandler', (fn: unknown) => fn)
vi.stubGlobal('readBody', async () => body)
vi.stubGlobal('useRuntimeConfig', () => ({
  mailerLiteApiKey: 'ml_key',
  mailerLiteGroupId: 'default-group',
  directusUrl: 'http://directus.test',
}))
vi.stubGlobal('createError', (o: { statusCode: number; message: string }) => Object.assign(new Error(o.message), o))
vi.stubGlobal('$fetch', fetchMock)
vi.spyOn(console, 'error').mockImplementation(() => {})

const { default: handler } = await import('../server/api/newsletter.post')
const run = () => (handler as (e: unknown) => Promise<unknown>)({})

const DIRECTUS = 'http://directus.test/'
const MAILERLITE = 'https://connect.mailerlite.com/'
const callsTo = (prefix: string) => fetchMock.mock.calls.filter(([url]) => String(url).startsWith(prefix))
const subscribedGroups = () => callsTo(MAILERLITE)[0]?.[1]?.body?.groups

// Directus answers the landing-page lookup with `pages`; MailerLite always accepts.
const backend = (pages: { mailerlite_group: string }[]) =>
  fetchMock.mockImplementation(async (url: string) =>
    String(url).startsWith(DIRECTUS) ? { data: pages } : { data: { id: 'sub-1' } })

// Block body: a function returned from beforeEach runs as cleanup, and mockReset() returns the mock.
beforeEach(() => {
  fetchMock.mockReset()
})

describe('POST /api/newsletter', () => {
  it('bez page zapisuje do grupy domyślnej i nie pyta Directusa', async () => {
    body = { email: 'ala@example.com', name: 'Ala' }
    backend([])
    await run()
    expect(subscribedGroups()).toEqual(['default-group'])
    expect(callsTo(DIRECTUS)).toHaveLength(0)
  })

  it('z page zapisuje do grupy opublikowanej strony, nie do grupy z przeglądarki', async () => {
    body = { email: 'ala@example.com', name: 'Ala', page: 'webinar-sketchup', group: 'evil-group' }
    backend([{ mailerlite_group: '190449406700422395' }])
    await run()
    expect(subscribedGroups()).toEqual(['190449406700422395'])
    const [url, opts] = callsTo(DIRECTUS)[0]!
    expect(url).toBe('http://directus.test/items/landing_pages')
    expect(JSON.parse(opts.query.filter)).toEqual({ slug: { _eq: 'webinar-sketchup' }, status: { _eq: 'published' } })
  })

  it('nieznana lub nieopublikowana strona → 404 i brak zapisu w MailerLite', async () => {
    body = { email: 'ala@example.com', name: 'Ala', page: 'szkic' }
    backend([])
    await expect(run()).rejects.toMatchObject({ statusCode: 404 })
    expect(callsTo(MAILERLITE)).toHaveLength(0)
  })

  it.each([
    ['liczba', 123],
    ['obiekt udający filtr', { _nnull: true }],
    ['za długi', 'x'.repeat(201)],
  ])('page: %s → 404 bez żadnych zapytań', async (_label, page) => {
    body = { email: 'ala@example.com', name: 'Ala', page }
    backend([{ mailerlite_group: '190449406700422395' }])
    await expect(run()).rejects.toMatchObject({ statusCode: 404 })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('awaria Directusa przy szukaniu strony → 502 i brak zapisu w MailerLite', async () => {
    body = { email: 'ala@example.com', name: 'Ala', page: 'webinar-sketchup' }
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).startsWith(DIRECTUS)) throw new Error('connect ECONNREFUSED 127.0.0.1:8055')
      return { data: { id: 'sub-1' } }
    })
    await expect(run()).rejects.toMatchObject({ statusCode: 502 })
    expect(callsTo(MAILERLITE)).toHaveLength(0)
  })

  it('błąd MailerLite → 502', async () => {
    body = { email: 'ala@example.com', name: 'Ala' }
    fetchMock.mockRejectedValue(new Error('422 Unprocessable Entity'))
    await expect(run()).rejects.toMatchObject({ statusCode: 502 })
  })
})
