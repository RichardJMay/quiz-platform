import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

export const dynamic = 'force-dynamic'

// Local teaching previews only. These legacy modules still contain their own answer keys.
export async function GET(_request:Request, {params}:{params:Promise<{topic:string}>}) {
  if (process.env.NODE_ENV !== 'development') return new Response(null,{status:404})
  const {topic}=await params
  if (!['motivation','schedules','stimulus'].includes(topic)) return new Response(null,{status:404})
  const html=await readFile(join(process.cwd(),'dev-previews',topic+'.html'),'utf8')
  const headers=new Headers({'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex'})
  // The MO preview uses a third-party physics library. Isolate it from site storage.
  if(topic==='motivation') headers.set('Content-Security-Policy','sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox')
  return new Response(html,{headers})
}
