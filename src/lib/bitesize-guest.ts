import type { BitesizeModule } from './bitesize'
import type { Checkpoint } from './bitesize-checkpoint'

// Never use guest storage for account credit, assessment state or authorization.
export function guestKey(topic:BitesizeModule) {
  return 'bl:guest:v1:'+topic.id+':'+topic.release
}

export function guestState(topic:BitesizeModule,raw:string|null) {
  let value:unknown
  try { value=JSON.parse(raw||'null') } catch { value=null }
  const saved=value as {completed?:unknown;resume?:unknown}|null
  const ids=topic.levels.map(l=>l.id)
  const list=saved?.completed
  const completed=Array.isArray(list)?ids.filter(id=>list.includes(id)):[]
  const last=saved?.resume
  const resume=typeof last==='string' && ids.includes(last) && !completed.includes(last)?last:null
  return {guest:true,release:topic.release,completed,resume}
}

export function updateGuest(topic:BitesizeModule,state:ReturnType<typeof guestState>,event:Checkpoint) {
  const completed=event.kind==='complete'?[...state.completed,event.level]:state.completed
  return guestState(topic,JSON.stringify({completed,resume:event.level}))
}

export function missingLevels(guest:ReturnType<typeof guestState>,account:readonly string[]) {
  return guest.completed.filter(id=>!account.includes(id))
}
