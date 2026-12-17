import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createClient} from '@supabase/supabase-js'
import {drawRound} from '../../../lib/battle'

const headers={'Cache-Control':'private, no-store'}
const fail=(status:number)=>new Response(null,{status,headers})
export async function POST(request:Request){
  const token=request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if(!token)return fail(401)
  const level=new URL(request.url).searchParams.get('level')
  if(level===null || !/^[0-3]$/.test(level))return fail(400)
  try{
    const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{
      global:{headers:{Authorization:'Bearer '+token}},
      auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
    })
    const {data,error}=await client.auth.getUser(token)
    if(error || !data.user)return fail(401)
    // The database checks the verified caller on each round, including rematches.
    const access=await client.rpc('bl_has_product_access')
    if(access.error || typeof access.data!=='boolean')return fail(503)
    if(!access.data)return fail(403)
    const bank=JSON.parse(await readFile(join(process.cwd(),'assessments','battle-motivation.json'),'utf8'))
    return Response.json({owner:data.user.id,round:drawRound(bank,Number(level))},{headers})
  }catch{return fail(503)}
}
