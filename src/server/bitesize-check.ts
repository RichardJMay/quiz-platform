import { createHash, randomInt } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { BitesizeModule } from '../lib/bitesize'

type Item = {id:string; revision:number; skill?:string; instruction?:string; preferred?:boolean; prompt:string; sit:string; options:string[]; answer:string; why:string}
type Bank = {version:string; choices:Record<string,string>; items:Item[]}
type Ref = {id:string; revision:number; options:string[]}
type Pick = {id:string; choice:string}
type Row = {
  id:string; assessment_version:string; assessment_sha256:string; possible_score:number; pass_score:number
  item_refs:Ref[]; responses:Pick[]|null; submitted_at:string|null; abandoned_at:string|null
  score:number|null; passed:boolean|null
}
type Form=BitesizeModule['assessment']['current']
const digest=(text:string)=>createHash('sha256').update(text).digest('hex')

export async function loadBank(topic:BitesizeModule):Promise<Bank>{
  const form=topic.assessment.current
  if(!/^[a-z0-9-]+$/.test(topic.id)||!/^[a-z0-9.-]+$/.test(form.version))throw Error('Invalid assessment path')
  const bank:Bank=JSON.parse(await readFile(join(process.cwd(),'assessments',topic.id+'-v'+form.version+'.json'),'utf8'))
  if (bank.version!==form.version || digest(JSON.stringify(bank))!==form.sha256) throw Error('Assessment snapshot mismatch')
  if(!Array.isArray(bank.items) || skills(bank).length!==form.total ||
      new Set(bank.items.map(it=>it.id)).size!==bank.items.length ||
      bank.items.some(it=>!it.id || !it.prompt || !Number.isInteger(it.revision) ||
        it.options.length<2 || !it.options.includes(it.answer) ||
        new Set(it.options).size!==it.options.length || it.options.some(k=>typeof bank.choices[k]!=='string')))
    throw Error('Invalid mastery bank')
  return bank
}
// The existing v1 snapshot uses answer categories as skill IDs.
// New banks can target distinct skills that share the same correct choice.
const skill=(it:Item)=>it.skill??it.answer
const skills=(bank:Bank)=>[...new Set(bank.items.map(skill))]
export function capacity(bank:Bank){
  return Math.min(...skills(bank).map(key=>bank.items.filter(it=>skill(it)===key).length))
}
function shuffled<T>(values:T[]){
  const out=values.slice()
  for(let i=out.length-1;i>0;i--){
    const j=randomInt(i+1)
    const temp=out[i]
    out[i]=out[j]
    out[j]=temp
  }
  return out
}
export function selectForm(bank:Bank,used:Set<string>):Ref[]|null{
  const refs:Ref[]=[]
  for(const key of skills(bank)){
    const candidates=bank.items.filter(it=>skill(it)===key && !used.has(it.id))
    if(!candidates.length)return null
    const preferred=candidates.filter(it=>it.preferred)
    const pool=preferred.length?preferred:candidates
    const it=pool[randomInt(pool.length)]
    refs.push({id:it.id,revision:it.revision,options:shuffled(it.options)})
  }
  return shuffled(refs)
}
function resolve(bank:Bank,ref:Ref){
  const it=bank.items.find(i=>i.id===ref.id && i.revision===ref.revision)
  if(!it || ref.options.length!==it.options.length || !it.options.every(c=>ref.options.includes(c)))throw Error('Unknown item')
  return it
}
export function questions(bank:Bank,refs:Ref[]){
  return refs.map(ref=>{
    const it=resolve(bank,ref)
    return {id:it.id,prompt:it.prompt,sit:it.sit,
      instruction:it.instruction??(it.skill?'Choose the best answer.':it.options.includes('c1')?'Which effect is described?':it.options.includes('c5')?'Which process explains the stated change?':'Choose the best classification.'),
      options:ref.options.map(id=>({id,label:bank.choices[id]}))}
  })
}
export function scoreForm(bank:Bank,refs:Ref[],answers:unknown){
  if(!Array.isArray(answers)||refs.length!==skills(bank).length||answers.length!==refs.length)return null
  const responses=[]
  for(const [i,ref] of refs.entries()){
    const pick=answers[i]
    if(!pick || pick.id!==ref.id || !ref.options.includes(pick.choice))return null
    const it=resolve(bank,ref)
    responses.push({id:it.id,revision:it.revision,choice:String(pick.choice),correct:pick.choice===it.answer})
  }
  return {responses,score:responses.filter(r=>r.correct).length}
}
const columns='id,assessment_version,assessment_sha256,possible_score,pass_score,item_refs,responses,submitted_at,abandoned_at,score,passed'
const headers={'Cache-Control':'private, no-store'}
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers})
const conflict=()=>reply({error:'reload'},409)
function compatible(row:Row,form:Form){
  return row.assessment_version===form.version && row.assessment_sha256===form.sha256 &&
    row.possible_score===form.total && row.pass_score===form.pass && row.item_refs.length===form.total
}

// Results always come from the committed row, even on a retry from another tab.
function outcome(bank:Bank,row:Row,form:Form){
  if(!row.responses || !row.submitted_at || !compatible(row,form))return conflict()
  const responses=row.responses
  const review=row.item_refs.map((ref,i)=>{
    const it=resolve(bank,ref)
    return {prompt:it.prompt,sit:it.sit,answer:bank.choices[it.answer],why:it.why,chosen:bank.choices[responses[i].choice]}
  })
  return reply({kind:'result',id:row.id,score:row.score,total:row.possible_score,passed:row.passed,review})
}

export async function handleCheck(topic:BitesizeModule,db:SupabaseClient,owner:string,action:{kind:string;id?:unknown;answers?:unknown}){
  const {id:assessment_id,current:form}=topic.assessment
  const scope={user_id:owner,module_id:topic.id,assessment_id}
  const bank=await loadBank(topic)
  const table=()=>db.from('bitesize_attempts')
  if(action.kind==='submit'){
    if(typeof action.id!=='string'||!/^[a-f0-9-]{36}$/.test(action.id))return reply({},400)
    const filter={...scope,id:action.id}
    const read=async()=>{
      const {data,error}=await table().select(columns).match(filter).maybeSingle()
      if(error)throw error
      return data as Row|null
    }
    const row=await read()
    if(!row || row.abandoned_at || !compatible(row,form))return conflict()
    if(row.submitted_at)return outcome(bank,row,form)
    const result=scoreForm(bank,row.item_refs,action.answers)
    if(!result)return reply({},400)
    const saved=await table().update({...result,submitted_at:'now'}).match(filter)
      .is('submitted_at',null).is('abandoned_at',null).select(columns).maybeSingle()
    if(saved.error)throw saved.error
    const final=(saved.data as Row|null)??await read()
    return final?outcome(bank,final,form):conflict()
  }
  if(action.kind!=='begin')return reply({},400)
  for(let retry=0;retry<2;retry++){
    const {data,error}=await table().select(columns).match(scope)
    if(error)throw error
    const rows=data as Row[]
    const open=rows.find(r=>!r.submitted_at&&!r.abandoned_at)
    if(open){
      if(!compatible(open,form))return conflict()
      return reply({kind:'form',id:open.id,questions:questions(bank,open.item_refs),resumed:true})
    }
    const refs=selectForm(bank,new Set(rows.flatMap(r=>r.item_refs.map(ref=>ref.id))))
    if(!refs)return reply({kind:'exhausted'})
    // Identical start races share a primary key, even if the winning request has already submitted.
    const key=digest([owner,topic.id,assessment_id,form.sha256,rows.length].join('|'))
    const id=[key.slice(0,8),key.slice(8,12),'4'+key.slice(13,16),'a'+key.slice(17,20),key.slice(20,32)].join('-')
    const created=await table().insert({...scope,id,content_release:topic.release,
      assessment_version:form.version,assessment_sha256:form.sha256,
      possible_score:form.total,pass_score:form.pass,item_refs:refs})
    if(!created.error)return reply({kind:'form',id,questions:questions(bank,refs),resumed:false})
    if(created.error.code!=='23505')throw created.error
  }
  return conflict()
}
