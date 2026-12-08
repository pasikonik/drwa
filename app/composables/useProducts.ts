import { readItems } from '@directus/sdk'
import type { Product, ProductVariant, ProductType } from '~/types/directus'
import { normalizeProduct } from '~/utils/product'
import { withRetry } from '~/utils/directus'

// Returned by useProducts — contains both products and their variants in one
// round-trip so pages can await a single composable.
export interface ProductsWithVariants {
  products: Product[]
  variants: ProductVariant[]
}

/**
 * Fetch products of a given kind + all their variants.
 *
 * There is no `type` column on `products`; the kind is derived from which 1:1
 * extension (workshop / course) a product carries, so we fetch all products
 * with their (shallow) extensions and filter by the derived type in memory.
 * Results are cached by Nuxt's useAsyncData with a stable key.
 *
 * Directus is remote, so the read is wrapped in `withRetry` (transient socket
 * drops) and `recoverOnClient` (SSR failed → refetch after hydration). Without
 * both, one dropped connection renders the page as an empty catalogue and it
 * stays that way until the visitor reloads by hand.
 *
 * @example const { data } = await useProducts('merch')
 * @example const { data } = await useProducts('workshop')
 */
export const useProducts = (type: ProductType) => {
  const { directus } = useDirectus()

  return recoverOnClient(useAsyncData<ProductsWithVariants>(
    `products-${type}`,
    () => withRetry(async () => {
      const raw = (await directus.request(
        readItems('products', {
          sort: ['id'],
          limit: -1,
          fields: [
            'id', 'title', 'slug', 'price', 'description', 'image', 'short_description',
            {
              workshop: [
                'id', 'product_id', 'date_start', 'date_end', 'location',
                'spots_total', 'spots_booked', 'advance', 'level', 'blogpost_link',
                { instructors: [{ instructors_id: ['id', 'name', 'photo', 'role', 'bio'] }] },
              ],
            },
            { course: ['id', 'product_id', 'sort', 'subtitle'] },
            // Needs Public read on `merch` + `merch_files`, else `merch` is silently omitted.
            { merch: ['id', { gallery: ['id', 'sort', 'directus_files_id'] }] } as never, // SDK can't type the M2M expansion
          ],
        })
      )) as unknown[]

      const products = raw.map(normalizeProduct).filter((p) => p.type === type)

      const ids = products.map((p) => p.id)

      const variants =
        ids.length > 0
          ? ((await directus.request(
              readItems('product_variants', {
                filter: { product_id: { _in: ids } },
                fields: ['id', 'product_id', 'sku', 'size', 'color'],
                // Creation order = colour order from the merch form (the flow loops colours first).
                sort: ['id'],
                limit: -1, // Directus default is 100; one polo alone can be 31 colours × 7 sizes
              })
            )) as ProductVariant[])
          : []

      return { products, variants }
    }),
    {
      default: (): ProductsWithVariants => ({ products: [], variants: [] }),
    }
  ))
}
