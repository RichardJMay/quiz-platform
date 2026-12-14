import {weeklyDB} from '../server'

export async function POST(req:Request){
  const fail=(status:number)=>new Response(null,{status})
  if(req.headers.get('sec-fetch-site')!=='same-origin' || req.headers.get('content-type')!=='application/json')return fail(403)
  const size=Number(req.headers.get('content-length'))
  if(!size || size>128)return fail(413)
  let body
  try{body=await req.json()}catch{return fail(400)}
  if(!body || Object.keys(body).length!==2 || typeof body.week!=='string' ||
     !/^[a-z0-9-]{1,48}$/.test(body.week) ||
     !['start','finish','win','visit'].includes(body.event))return fail(400)
  try{
    const {error}=await weeklyDB().rpc('bl_weekly_count',{p_week:body.week,p_event:body.event})
    return fail(error?503:204)
  }catch{return fail(503)}
}
