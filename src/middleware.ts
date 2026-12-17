import { NextResponse, type NextRequest } from 'next/server'
import { publicHost } from './lib/site-seo'

// Keep the same cached HTML usable on the public domain and on a preview URL.
// This only sets indexing headers and does not perform authentication.
export function middleware(request:NextRequest) {
  const response=NextResponse.next()
  if (!publicHost(request.headers.get('host'))) {
    response.headers.set('X-Robots-Tag','noindex, nofollow')
  }
  return response
}

export const config={
  matcher:['/','/why','/science','/how-it-works','/privacy','/terms','/bitesize','/bitesize/:topic','/sitemap.xml','/robots.txt']
}
