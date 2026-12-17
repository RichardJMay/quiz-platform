import type { MetadataRoute } from 'next'
import { publicBuild, siteOrigin } from '../lib/site-seo'

export default function robots():MetadataRoute.Robots {
  // Crawlers need to fetch pages to see their noindex metadata.
  return {
    rules:{userAgent:'*',allow:'/'},
    ...(publicBuild()?{sitemap:siteOrigin+'/sitemap.xml'}:{})
  }
}
