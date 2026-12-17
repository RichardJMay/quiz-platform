import { bitesizeModule, freeLesson } from '../../../../lib/bitesize'
import { lessonSource } from '../../../../server/bitesize-lesson'

// One identical teaching document for all guests. No session, progress or check bank.
export async function GET(_request:Request,{params}:{params:Promise<{topic:string}>}) {
  const topic=bitesizeModule((await params).topic)
  if(!topic || !freeLesson(topic))return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}})
  return Response.json({html:await lessonSource(topic)}, {headers:{
    'Cache-Control':'public, max-age=0, must-revalidate',
    'Vercel-CDN-Cache-Control':'public, s-maxage=3600',
    'X-Robots-Tag':'noindex',
    'X-Content-Type-Options':'nosniff'
  }})
}
