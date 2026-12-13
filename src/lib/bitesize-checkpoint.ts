import type { BitesizeModule } from './bitesize'

export type Checkpoint = { kind:'visit'|'complete'; level:string; release:string }

// Only accept teaching events. The server supplies ownership and credit rules.
export function checkpoint(value:unknown,topic:BitesizeModule):Checkpoint|null {
  if (!value || typeof value !== 'object') return null
  const {kind,level,release} = value as Partial<Checkpoint>
  if ((kind!=='visit' && kind!=='complete') || release!==topic.release ||
      typeof level!=='string' || !topic.levels.some(l=>l.id===level)) return null
  return {kind,level,release}
}

export function creditRow(owner:string,event:Checkpoint,topic:BitesizeModule) {
  const level = topic.levels.find(l=>l.id===event.level)
  if (!level || event.kind!=='complete' || event.release!==topic.release) throw new Error('Invalid credit')
  return { user_id:owner, module_id:topic.id, content_release:topic.release,
    level_id:level.id, rule_version:level.ruleVersion }
}
