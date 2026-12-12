import { supabase, supabasePublic } from '@/lib/supabase'
import { unlockedOptionsPacks, type UnlockAttempt } from '@/lib/options-unlock'
import { londonToday, OPTIONS_FLUENCY_AIM } from '@/lib/daily-progress'
import { pathwayOrder } from '@/lib/quiz-pathway'

export type Area = { id: string; name: string }
export type Pack = { id: string; title: string; category_id: string; description: string | null; response_mode: string | null }
type Timing = UnlockAttempt & {
  fluency_rate: number | null; hint_used_any: boolean | null; fewer_options_used: boolean | null
  total_time_minutes: number | null
}
type Term = { id: string; quiz_id: string }
type Certificate = { term_id: string; quiz_id: string }
type Link = { options_quiz_id: string; typed_quiz_id: string }
type Session = { quiz_id: string; kind: string; status: string }
export type Evidence = {
  started: boolean; days: number; total: number; ready: number; baseline: boolean
  adaptive: boolean; unlocked: boolean; hasTyped: boolean; typedDays: number
  baselinePending: boolean; contextDone: boolean; conceptDone: boolean; conceptPending: boolean
  typed?: string; context: boolean; temporary: boolean
}

// A count of observed dates, independent of test access or the server's stage gates.
export function sprintDays(rows: Timing[], aim: number = OPTIONS_FLUENCY_AIM) {
  const days = new Set<string>()
  for (const r of rows) {
    if (r.attempt_purpose !== 'fluency_probe' && r.attempt_purpose !== 'fluency_practice') continue
    if (!r.completed || !r.independent || r.assistance_used !== false ||
        r.hint_used_any || r.fewer_options_used || r.terminal_option_condition === false) continue
    if (!r.total_questions || r.total_questions < 1 || r.correct_answers !== r.total_questions ||
        !(Number(r.total_time_minutes) > 0) || !(Number(r.fluency_rate) >= aim) ||
        !r.completed_at || !Number.isFinite(Date.parse(r.completed_at))) continue
    days.add(r.learner_local_date || r.completed_day_ldn || londonToday(new Date(r.completed_at)))
  }
  return days.size
}

type Result = { data: unknown; error: unknown }
function rows<T>(result: Result): T[] {
  if (result.error) throw result.error
  return (result.data ?? []) as T[]
}

async function collect<T>(query: (start: number, end: number) => PromiseLike<Result>) {
  const all: T[] = []
  for (let start = 0; ; start += 500) {
    const page = rows<T>(await query(start, start + 499))
    all.push(...page)
    if (page.length < 500) return all
  }
}

export async function catalogue(areaId?: string) {
  const areas = rows<Area>(await supabasePublic.from('quiz_categories')
    .select('id, name').eq('is_active', true).order('display_order'))
  const area = areas.find(a => a.id === areaId)
  const ids = areaId ? (area ? [area.id] : []) : areas.map(a => a.id)
  const quizzes = ids.length ? await collect<Pack>((from, to) => supabasePublic.from('quizzes')
    .select('id,title,description,category_id,response_mode')
    .eq('quiz_mode','banked').eq('is_listed',true).in('category_id',ids)
    .order('created_at',{ascending:false}).order('id').range(from,to)) : []
  const packs = quizzes.filter(q => (q.response_mode ?? 'options') === 'options').sort(pathwayOrder)
  return { areas, area, packs, typed: new Set(quizzes.filter(q => q.response_mode === 'typed').map(q => q.id)) }
}
export type Catalogue = Awaited<ReturnType<typeof catalogue>>

export async function evidence(user: string, library: Catalogue) {
  const ids = library.packs.map(p => p.id)
  const byPack = new Map<string, Evidence>()
  if (!ids.length) return { byPack, accessFailed: false, readinessFailed: false }
  const timingIds = library.area ? ids.concat(Array.from(library.typed)) : ids
  const [attempts, sessions, progress, readiness, access] = await Promise.all([
    collect<Timing>((a,b) => supabase.from('quiz_attempts')
      .select('quiz_id,attempt_purpose,session_id,completed,independent,assistance_used,terminal_option_condition,correct_answers,total_questions,learner_local_date,completed_day_ldn,completed_at,fluency_rate,hint_used_any,fewer_options_used,total_time_minutes')
      .eq('user_id',user).in('quiz_id',timingIds).order('completed_at').order('id').range(a,b)),
    collect<Session>((a,b) => supabase.from('adaptive_sessions').select('quiz_id,kind,status')
      .eq('user_id',user).in('quiz_id',ids).order('id').range(a,b)),
    supabase.from('adaptive_pack_progress').select('quiz_id').eq('user_id',user).in('quiz_id',ids),
    Promise.all([
      collect<Term>((a,b) => supabase.from('active_quiz_terms').select('id,quiz_id')
        .in('quiz_id',ids).order('id').range(a,b)),
      collect<Certificate>((a,b) => supabase.from('adaptive_term_state').select('quiz_id,term_id')
        .eq('user_id',user).in('quiz_id',ids).not('certified_at','is',null).order('quiz_id').order('term_id').range(a,b)),
    ]).catch(() => null),
    library.area ? Promise.all([
      supabase.from('adaptive_pack_links').select('typed_quiz_id,options_quiz_id').in('options_quiz_id',ids),
      supabase.rpc('context_practice_packs'),
      supabase.from('practice_test_access').select('quiz_id').eq('user_id',user).gt('expires_at',new Date().toISOString()),
      supabase.from('adaptive_pack_settings').select('quiz_id').in('quiz_id',ids).eq('enabled',true),
      supabase.from('context_practice_attempts').select('quiz_id,total_questions,correct_answers')
        .eq('user_id',user).in('quiz_id',ids).order('completed_at',{ascending:false}).limit(1000),
      supabase.from('concept_practice_sessions').select('quiz_id,status,item_ids,correct_answers')
        .eq('user_id',user).in('quiz_id',ids).limit(1000),
    ]).catch(() => null) : null,
  ])
  const unlocked = unlockedOptionsPacks(attempts, new Set(rows<{quiz_id:string}>(progress).map(r => r.quiz_id)))
  const links = access && !access[0].error ? rows<Link>(access[0]) : []
  const contexts = new Set(access && !access[1].error ? rows<string>(access[1]) : [])
  const tests = new Set(access && !access[2].error ? rows<{quiz_id:string}>(access[2]).map(t => t.quiz_id) : [])
  const adaptive = new Set(access && !access[3].error ? rows<{quiz_id:string}>(access[3]).map(t => t.quiz_id) : [])
  const applied = access && !access[4].error ? rows<{quiz_id:string; total_questions:number; correct_answers:number}>(access[4]) : []
  const concepts = access && !access[5].error ? rows<{quiz_id:string; status:string; item_ids:string[]; correct_answers:number}>(access[5]) : []
  const certified = new Set(readiness?.[1].map(c => c.quiz_id + '/' + c.term_id))
  for (const id of ids) {
    const timings = attempts.filter(a => a.quiz_id === id)
    const history = sessions.filter(s => s.quiz_id === id)
    const terms = readiness?.[0].filter(t => t.quiz_id === id) ?? []
    const ready = terms.filter(t => certified.has(id + '/' + t.id)).length
    const typed = links.find(l => l.options_quiz_id === id && library.typed.has(l.typed_quiz_id))
    byPack.set(id, {
      days: sprintDays(timings), total: terms.length, ready,
      started: Boolean(history.length || timings.length || ready || unlocked.has(id)),
      baseline: history.some(s => s.kind === 'baseline' && s.status === 'completed'),
      adaptive: adaptive.has(id) || history.length > 0, unlocked: unlocked.has(id),
      baselinePending: history.some(s => s.kind === 'baseline' && s.status === 'in_progress'),
      hasTyped: Boolean(typed),
      typedDays: typed ? sprintDays(attempts.filter(a => a.quiz_id === typed.typed_quiz_id),6) : 0,
      contextDone: applied.some(a => a.quiz_id === id && a.total_questions > 0 && a.correct_answers === a.total_questions),
      conceptDone: concepts.some(c => c.quiz_id === id && c.status === 'completed' && c.item_ids?.length > 0 && c.correct_answers === c.item_ids.length),
      conceptPending: concepts.some(c => c.quiz_id === id && c.status === 'in_progress'),
      typed: unlocked.has(id) ? typed?.typed_quiz_id : undefined,
      context: contexts.has(id), temporary: tests.has(id),
    })
  }
  return { byPack, readinessFailed: !readiness, accessFailed: !!library.area && (!access || access.some(r => r.error)) }
}
