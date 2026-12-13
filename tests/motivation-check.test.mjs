import test from 'node:test'
import assert from 'node:assert/strict'
import {loadBank,capacity,selectForm,questions,scoreForm,handleCheck} from '../src/server/bitesize-check.ts'

import {bitesizeModule} from '../src/lib/bitesize.ts'
const mo=bitesizeModule('motivation')
const bank=await loadBank(mo)
const answer=id=>bank.items.find(it=>it.id===id).answer
test('Frozen MO bank has two fresh balanced checks and permanent unique IDs',()=>{
  assert.equal(bank.items.length,97)
  assert.equal(new Set(bank.items.map(i=>i.id)).size,97)
  assert.equal(capacity(bank),2)
  const used=new Set()
  for(let n=0;n<2;n++){
    const form=selectForm(bank,used)
    assert.equal(new Set(form.map(r=>answer(r.id))).size,14)
    for(const q of questions(bank,form)){
      assert(!used.has(q.id))
      assert(!('answer' in q || 'skill' in q || 'why' in q))
      assert(q.options.some(o=>o.id===answer(q.id)))
      used.add(q.id)
    }
  }
  assert.equal(selectForm(bank,used),null)
})
test('Missing, duplicate, reordered and impossible choices cannot score',()=>{
  const refs=selectForm(bank,new Set())
  const picks=refs.map(r=>({id:r.id,choice:answer(r.id)}))
  assert.equal(scoreForm(bank,refs,picks).score,14)
  for(const bad of [null,picks.slice(1),picks.slice().reverse(),picks.map(()=>picks[0]),picks.map(p=>({...p,choice:'unknown'}))]){
    assert.equal(scoreForm(bank,refs,bad),null)
  }
})
function mock(){
  const rows=[]
  const db={from(name){
    assert.equal(name,'bitesize_attempts')
    let filter={},changes
    const matches=()=>rows.filter(r=>Object.entries(filter).every(([k,v])=>r[k]===v))
    return {
      select(){return this},
      match(f){filter={...filter,...f};return this},
      is(k,v){filter[k]=v;return this},
      update(patch){changes=patch;return this},
      then(resolve){resolve({data:matches()})},
      async maybeSingle(){
        const data=matches()[0]
        if(changes && data){
          assert(!data.submitted_at)
          Object.assign(data,changes,{passed:changes.score>=data.pass_score})
        }
        return {data:data?structuredClone(data):null}
      },
      async insert(row){
        if(rows.some(r=>r.id===row.id))return {error:{code:'23505'}}
        rows.push({...row,submitted_at:null,abandoned_at:null})
        return {}
      }
    }
  }}
  return {rows,db}
}
test('A reload reopens the same check and only the owner can submit. First result wins.',async()=>{
  const {db,rows}=mock()
  const begin=async()=> (await handleCheck(mo,db,'a',{kind:'begin'})).json()
  const first=await begin()
  assert.deepEqual((await begin()).questions,first.questions)
  assert.equal(rows.length,1)
  const answers=first.questions.map(q=>({id:q.id,choice:answer(q.id)}))
  const submit=(user,answers)=>handleCheck(mo,db,user,{kind:'submit',id:first.id,answers,score:14,passed:true})
  assert.equal((await submit('b',answers)).status,409)
  assert.equal((await submit('a',answers.slice(1))).status,400)
  const miss=structuredClone(answers)
  miss[0].choice=first.questions[0].options.find(o=>o.id!==answers[0].choice).id
  const result=await (await submit('a',miss)).json()
  assert.equal(result.score,13)
  assert.equal(result.passed,false)
  assert.deepEqual(await (await submit('a',answers)).json(),result)
  const next=await begin()
  assert(!next.questions.some(q=>answers.some(a=>a.id===q.id)))
  const passed=await (await handleCheck(mo,db,'a',{kind:'submit',id:next.id,
    answers:next.questions.map(q=>({id:q.id,choice:answer(q.id)}))})).json()
  assert.equal(passed.passed,true)
  assert.equal((await begin()).kind,'exhausted')
  assert.equal(rows.length,2)
})

test('An unlisted two-skill template uses the same server and cannot mix credit with MO',async()=>{
  const {createHash}=await import('node:crypto')
  const {readFileSync}=await import('node:fs')
  const snapshot=JSON.parse(readFileSync('assessments/starter-v1.json','utf8'))
  const sha256=createHash('sha256').update(JSON.stringify(snapshot)).digest('hex')
  const topic={...mo,id:'starter',assessment:{...mo.assessment,current:{version:'1',total:2,pass:2,sha256}}}
  const {db,rows}=mock()
  const form=await (await handleCheck(topic,db,'a',{kind:'begin'})).json()
  assert.equal(form.questions.length,2)
  assert.equal(rows[0].module_id,'starter')
  const submit={kind:'submit',id:form.id,answers:form.questions.map(q=>({id:q.id,choice:snapshot.items.find(it=>it.id===q.id).answer}))}
  assert.equal((await handleCheck(mo,db,'a',submit)).status,409)
  assert.equal((await (await handleCheck(topic,db,'a',submit)).json()).passed,true)
  assert.equal((await (await handleCheck(topic,db,'a',{kind:'begin'})).json()).kind,'exhausted')
})
