export async function waitlistRequest(req:Request, add:(email:string)=>Promise<void>){
  const reply=(status:number)=>new Response(null,{status,headers:{'Cache-Control':'no-store'}})
  const origin=req.headers.get('origin')
  if ((origin && origin!==new URL(req.url).origin) ||
      (req.headers.has('sec-fetch-site') && req.headers.get('sec-fetch-site')!=='same-origin')) return reply(403)
  if (req.headers.get('content-type')?.split(';')[0].trim()!=='application/json') return reply(415)
  if (Number(req.headers.get('content-length'))>1024) return reply(413)
  let data
  try {
    const text=await req.text()
    if(text.length>1024) return reply(413)
    data=JSON.parse(text)
  } catch { return reply(400) }
  if(!data || data.consent!==true || typeof data.email!=='string') return reply(400)
  if(data.website) return reply(204)
  const email: string = data.email.trim().toLowerCase()
  const [local,domain,...rest]=email.split('@')
  if(email.length>254 || !local || local.length>64 || !domain || rest.length ||
     !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) || /^\.|\.\.|\.$/.test(local) ||
     !domain.includes('.') || domain.split('.').some(part=>!/^([a-z0-9]|[a-z0-9][a-z0-9-]{0,61}[a-z0-9])$/.test(part))) return reply(400)
  try { await add(email); return reply(204) }
  catch { return reply(503) }
}
