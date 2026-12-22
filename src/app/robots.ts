import type { MetadataRoute } from 'next'

import { activeLocales } from '@/i18n/locale'
import { env } from '@/lib/env'

/**
 * Only the areas with nothing to index are closed to crawlers. A module in development must stay
 * crawlable, because its `noindex` header is what keeps it out of search and a crawler has to fetch
 * the page to see it.
 */
const closedAreas = ['/admin', '/dashboard']

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        ...closedAreas.flatMap((area) => [
          area,
          ...activeLocales.map((locale) => `/${locale}${area}`),
        ]),
      ],
    },
    sitemap: `${env.NEXT_PUBLIC_SITE_URL}/sitemap.xml`,
  }
}
