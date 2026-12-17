import test from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'node:module'

register('./resolve-typescript.mjs', import.meta.url)
const { sprintPoints, sprintWindow, practiceSpans } = await import('../src/app/progress/sprint-window.ts')

const run=(day,i,changes={})=>({
 id:'id'+i,quiz_id:'pack',completed_at:new Date(Date.UTC(2026,0,day,12,i)).toISOString(),total_questions:14,correct_answers:14,
 total_time_minutes:1,fluency_rate:14,completed:true,independent:true,assistance_used:false,attempt_purpose:'fluency_practice',...changes
})
const points=rows=>sprintPoints(rows,14,new Set())
const visible=frame=>frame.columns.flatMap(c=>c.points)
test('14 slots, stable numbers, no duplicates or lost attempts on partial first page',()=>{
 for (const n of [1,14,15,27,28,29,150]){
  const data=points(Array.from({length:n},(_,i)=>run(i+1,i)))
  const ids=[]
  let page=0
  while(page!==undefined){
    const frame=sprintWindow(data,'Attempts',page)
    assert.equal(frame.columns.length,14)
    assert.ok(frame.columns.every(c=>!c.label || Number(c.label)>0))
    ids.unshift(...visible(frame).map(p=>p.number))
    page=frame.older
  }
  assert.deepEqual(ids,data.map(p=>p.number))
  assert.equal(visible(sprintWindow(data,'Attempts',0)).length,Math.min(n,14))
 }
})
test('daily retries have one plotted independent point and a separate mastery marker',()=>{
 const data=points([run(1,0,{assistance_used:true}),run(1,1,{correct_answers:13}),run(1,2),run(1,3),run(4,4),run(4,5)])
 const f=sprintWindow(data,'Daily',0)
 assert.equal(f.columns.length,14)
 assert.deepEqual(f.columns.map(c=>c.points.length).slice(0,4),[4,0,0,2])
 assert.deepEqual(data.filter(p=>p.dailyProbe).map(p=>p.number),[2,5])
 assert.deepEqual(data.filter(p=>p.mastery).map(p=>p.number),[5])
 assert.equal(data[2].met,true)
 assert.equal(data[2].errorRate,0)
})
test('months away never hide the last session or invent zero rates',()=>{
 const data=points([run(1,1),run(2,2),run(150,3),run(151,4)])
 const recent=sprintWindow(data,'Daily',0)
 assert.equal(recent.columns.length,14)
 assert.equal(recent.older,1)
 assert.deepEqual(visible(recent).map(p=>p.number),[3,4])
 const old=sprintWindow(data,'Daily',recent.older)
 assert.equal(old.newer,0)
 assert.equal(old.columns[1].label,data[1].date)
 assert.deepEqual(visible(old).map(p=>p.number),[1,2])
 assert.equal(practiceSpans(data.map(p=>p.date)).length,2)
 assert.equal(practiceSpans(['2026-01-01','2026-01-15']).length,1)
 assert.equal(practiceSpans(['2026-01-01','2026-01-16']).length,2)
})
test('typed aim, supported practice and excluded entries stay separate',()=>{
 const data=sprintPoints([run(1,1),run(1,2,{hint_used_any:true}),run(2,3,{fluency_rate:6,total_time_minutes:14/6})],6,new Set(['id1']))
 assert.deepEqual(data.map(p=>p.met),[false,true])
 assert.equal(data[1].mastery,false)
})
test('an inactive short record ends on its last sprint and does not reset mastery',()=>{
 const data=points([run(1,1),run(2,2)])
 const old=sprintWindow(data,'Daily',0)
 assert.equal(old.columns[1].label,'2026-01-02')
 assert.equal(visible(old).at(-1).mastery,true)
 const back=points([run(1,1),run(2,2),run(185,3,{correct_answers:5,fluency_rate:5})])
 const latest=sprintWindow(back,'Daily',0)
 assert.equal(latest.columns[0].label,back[2].date)
 assert.equal(visible(latest).length,1)
 assert.equal(visible(sprintWindow(back,'Daily',latest.older)).at(-1).mastery,true)
})
test('a retry can earn mastery without replacing the first independent sprint',()=>{
 const data=points([run(1,0),run(2,1,{correct_answers:11}),run(2,2),run(3,3,{hint_used_any:true})])
 const daily=visible(sprintWindow(data,'Daily',0))
 assert.deepEqual(daily.map(p=>p.number),[1,2,3,4])
 assert.deepEqual(daily.filter(p=>p.dailyProbe).map(p=>p.number),[1,2])
 assert.deepEqual(visible(sprintWindow(data,'Attempts',0)).map(p=>p.number),[1,2,3,4])
 assert.equal(data[2].mastery,true)
 assert.equal(visible(sprintWindow([data[3]],'Daily',0))[0].dailyProbe,false)
})
test('sparse histories grow from the left without losing calendar gaps or duplicating dates',()=>{
 const data=points([1,2,51,55,71,72,77].map((d,i)=>run(d,i)))
 let page=0
 const seen=[]
 while(page!==undefined){
   const f=sprintWindow(data,'Daily',page)
   assert.ok(f.columns[0].points.length)
   assert.equal(f.columns.length,14)
   assert.ok(f.end-f.start<14)
   seen.unshift(...visible(f))
   page=f.older
 }
 assert.deepEqual(seen,data)
})
