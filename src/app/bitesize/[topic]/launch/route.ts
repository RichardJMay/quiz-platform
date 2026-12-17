import { integratedLessonsEnabled } from '../../../../server/bitesize-access'
import { lessonSource } from '../../../../server/bitesize-lesson'
import { capacity, handleCheck, loadBank } from '../../../../server/bitesize-check'
import { freeLesson, bitesizeModule, checkSummaryColumns, bitesizeRecord, canStudyBitesize } from '../../../../lib/bitesize'
import { checkpoint, creditRow } from '../../../../lib/bitesize-checkpoint'

const headers = { 'Cache-Control': 'private, no-store' }
const fail = (status:number) => new Response(null, { status, headers })

export async function POST(request:Request,{params}:{params:Promise<{topic:string}>}) {
  const topic=bitesizeModule((await params).topic)
  if (!topic?.integrated || (!freeLesson(topic) && !integratedLessonsEnabled())) return fail(404)
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return fail(401)
  const body = await request.text()
  if (body.length>4096) return fail(400)
  let payload:unknown
  try { payload = body ? JSON.parse(body) : null } catch { return fail(400) }
  const event = checkpoint(payload,topic)
  const action=payload as {kind?:unknown;id?:unknown;answers?:unknown}|null
  const check=action?.kind==='begin'||action?.kind==='submit'
  if (body && !event && !check && action?.kind!=='summary') return fail(400)
  try {
    const { createClient } = await import('@supabase/supabase-js')
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const options = {
      auth: { persistSession:false, autoRefreshToken:false, detectSessionInUrl:false },
      global: { fetch:(input:RequestInfo | URL, init?:RequestInit) =>
        fetch(input, { ...init, cache:'no-store', signal:AbortSignal.timeout(12000) }) }
    }
    const client = createClient(url,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,options)
    const { data, error } = await client.auth.getUser(token)
    if (error || !data.user) return fail(error?.status && error.status >= 500 ? 503 : 401)
    // Only explicitly free modules are available to every verified account.
    const grants = new Set<string>()
    if (!freeLesson(topic) && !canStudyBitesize(topic.id, grants)) return fail(403)
    const owner = data.user.id
    const scope = { user_id:owner, module_id:topic.id }
    const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!secret) return fail(501)
    // Separate server client. Never attach a user session or return this key.
    const db = createClient(url,secret,options)
    if (action?.kind==='summary') {
      const [checks,pointer]=await Promise.all([
        db.from('bitesize_attempts').select(checkSummaryColumns)
          .match({...scope,assessment_id:topic.assessment.id}),
        db.from('bitesize_progress').select('last_level_id').match(scope).maybeSingle()
      ])
      if (checks.error) return fail(503)
      const {mastered,earlierPass}=bitesizeRecord(topic,owner,{levels:[],attempts:checks.data})
      const started=checks.data.length>0 || !!pointer.data?.last_level_id
      return Response.json({owner,mastered,earlierPass,started},{headers})
    }
    if (action && (action.kind==='begin'||action.kind==='submit')) {
      return await handleCheck(topic,db,owner,{kind:action.kind,id:action.id,answers:action.answers})
    }
    if (event) {
      if (event.kind==='complete') {
        const result = await db.from('bitesize_levels').upsert(creditRow(owner,event,topic),
          {onConflict:'user_id,module_id,level_id,rule_version',ignoreDuplicates:true})
        if (result.error) return fail(503)
      } else {
        const pointer = { last_level_id:event.level, content_release:topic.release }
        // The DB permits updates only to the pointer columns, never to key columns.
        const updated = await db.from('bitesize_progress')
          .update({...pointer,last_visited_at:'now'})
          .match(scope).select('last_level_id').maybeSingle()
        if (updated.error) return fail(503)
        if (!updated.data) {
          const created = await db.from('bitesize_progress').insert({...scope,...pointer})
          // Another device may have opened the same module during first use.
          if (created.error && created.error.code!=='23505') return fail(503)
        }
      }
      return new Response(null,{status:204,headers})
    }
    const [html,levels,pointer,checks,bank] = await Promise.all([
      lessonSource(topic),
      db.from('bitesize_levels').select('user_id,module_id,level_id,rule_version').match(scope),
      db.from('bitesize_progress').select('user_id,module_id,last_level_id').match(scope).maybeSingle(),
      db.from('bitesize_attempts').select(checkSummaryColumns).match({...scope,assessment_id:topic.assessment.id})
        .order('started_at',{ascending:true}),loadBank(topic)
    ])
    if (levels.error || pointer.error || checks.error) return fail(503)
    const {completed,resume,mastered,earlierPass} = bitesizeRecord(topic,owner,{
      levels:levels.data, pointer:pointer.data ?? undefined, attempts:checks.data
    })
    const attempts=checks.data.filter(r=>r.submitted_at && !r.abandoned_at)
      .map(r=>({correct:r.score,total:r.possible_score}))
    const limit=capacity(bank)
    const taken=checks.data.filter(r=>r.assessment_version===bank.version && r.submitted_at).length
    const pending=checks.data.some(r=>!r.submitted_at && !r.abandoned_at)
    // Do not send identifiers, credentials or answer keys to the sandbox.
    const state = JSON.stringify({completed,resume,mastered,earlierPass,attempts,pending,limit,taken,release:topic.release}).replace(/</g,'\\u003c')
    const marker = '/*ACCOUNT_LEVELS*/null'
    if (!html.includes(marker)) return fail(503)
    return Response.json({ owner, completed, html:html.replace(marker,()=>state) }, { headers })
  } catch {
    return fail(503)
  }
}
