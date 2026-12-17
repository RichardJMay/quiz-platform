import type { MetadataRoute } from 'next'
import { bitesizeModules, freeLesson } from '../lib/bitesize'
import { moduleOverview } from '../lib/bitesize-overviews'
import { publicBuild, publicPaths, siteOrigin } from '../lib/site-seo'

export default function sitemap():MetadataRoute.Sitemap {
  if(!publicBuild())return []
  const lessons=bitesizeModules.filter(m=>freeLesson(m) && moduleOverview(m.id))
    .map(m=>'/bitesize/'+m.id)
  return [...publicPaths,...lessons].map(path=>({url:siteOrigin+path}))
}
