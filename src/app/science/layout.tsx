import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { guideMeta } from '../../lib/site-seo'

// Preserve the page's own title and description while providing the shared
// canonical URL, social cards and indexing policy for this route.
export const metadata: Metadata = {
  ...guideMeta('/science'),
  title: { default: 'The Science Behind BehaviorLingo', template: '%s' },
}

export default function ScienceLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
