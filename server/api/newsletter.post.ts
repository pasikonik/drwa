const SIGNUP_FAILED = 'Nie udało się zapisać. Spróbuj ponownie później.'

// Strona zapisu: grupę czytamy anonimowo z Directusa (Public widzi tylko opublikowane),
// nigdy z przeglądarki — inaczej dałoby się dopisywać ludzi do dowolnej grupy.
async function landingPageGroup(directusUrl: string, page: unknown): Promise<string> {
  const rows = typeof page === 'string' && page.length <= 200
    ? (await $fetch<{ data: { mailerlite_group: string | null }[] }>(
        `${directusUrl.replace(/\/$/, '')}/items/landing_pages`,
        {
          query: {
            filter: JSON.stringify({ slug: { _eq: page }, status: { _eq: 'published' } }),
            fields: 'mailerlite_group',
            limit: 1,
          },
        },
      ).catch((err) => {
        // Bez tego wyciek FetchError daje odwiedzającemu angielskie „Server Error” i status Directusa.
        console.error('[DRWA] Landing page lookup failed:', err)
        throw createError({ statusCode: 502, message: SIGNUP_FAILED })
      })).data
    : []
  const group = rows[0]?.mailerlite_group
  if (!group) throw createError({ statusCode: 404, message: 'Nie znaleziono strony zapisu.' })
  return group
}

export default defineEventHandler(async (event) => {
  const { mailerLiteApiKey, mailerLiteGroupId, directusUrl } = useRuntimeConfig()
  const { email, name, page } = await readBody(event)

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw createError({ statusCode: 400, message: 'Nieprawidłowy adres e-mail.' })
  }

  if (!mailerLiteApiKey) {
    throw createError({ statusCode: 500, message: 'Newsletter nie jest skonfigurowany (brak MAILERLITE_API_KEY).' })
  }

  const group = page == null ? mailerLiteGroupId : await landingPageGroup(directusUrl, page)

  try {
    const response = await $fetch<{ data?: { id: string } }>(
      'https://connect.mailerlite.com/api/subscribers',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${mailerLiteApiKey}`,
        },
        body: {
          email: String(email).trim(),
          groups: [group],
          // MailerLite's default first-name field is `name`; skip when empty.
          ...(name && { fields: { name: String(name).trim().slice(0, 100) } }),
        },
      }
    )
    return { ok: true, id: response.data?.id }
  } catch (err) {
    // MailerLite answers 4xx for already-subscribed / rejected addresses, which
    // previously surfaced as an unhandled 500. Log the detail server-side and
    // return a generic message rather than proxying their response body.
    console.error('[DRWA] MailerLite subscribe failed:', err)
    throw createError({ statusCode: 502, message: SIGNUP_FAILED })
  }
})
