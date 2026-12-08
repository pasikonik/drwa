import { readItems } from '@directus/sdk'
import type { LandingPage } from '~/types/directus'
import { withRetry } from '~/utils/directus'

/**
 * Fetch a published landing page by slug. Returns null when none matches, so
 * the page can `createError(404)`.
 *
 * @example const { data: page } = await useLandingPage('webinar-sketchup')
 */
export const useLandingPage = (slug: string) => {
  const { directus } = useDirectus()

  return recoverOnClient(useAsyncData<LandingPage | null>(
    `landing-${slug}`,
    () => withRetry(async () => {
      const rows = (await directus.request(
        readItems('landing_pages', {
          filter: { status: { _eq: 'published' }, slug: { _eq: slug } },
          limit: 1,
          // No mailerlite_group: only the server reads it, when someone signs up.
          fields: ['id', 'slug', 'title', 'subtitle', 'image', 'video_url', 'body', 'button_label', 'form_note', 'success_message'],
        })
      )) as LandingPage[]
      return rows[0] ?? null
    }),
    { default: () => null }
  ))
}
