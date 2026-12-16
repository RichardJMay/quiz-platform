import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sprintItems,toggle,itemKey} from '../src/lib/fluency-feedback.ts'
const question={mode:'baseline',sessionId:'a',ordinal:0,prompt:'Which term?',quizId:'x',choices:['First','Second']}
test('Flags preserve the wording and options, and undo is scoped to one trial',()=>{
  const q={...question,choices:[...question.choices]}
  let flags=toggle([],q,'a')
  q.choices.reverse()
  q.prompt='New'
  assert.deepEqual(flags[0].choices,question.choices)
  assert.equal(flags[0].prompt,question.prompt)
  flags=toggle(flags,{...q,ordinal:1},'b')
  assert.deepEqual(toggle(flags,q,'c').map(x=>x.requestId),['b'])
  assert.notEqual(itemKey(q),itemKey({...q,mode:'teaching'}))
})
test('Sprints keep incorrectly chosen options, remove correct ones and omit typed input',()=>{
  const terms=['B','A','C'].map(id=>({id,term_text:id}))
  const qs=terms.map(x=>({id:x.id,question_text:'Find '+x.id}))
  const rows=[{correct:false,selected_term_id:'A'},{correct:true,selected_term_id:'A'},
    {correct:true,selected_term_id:'C',text:'private response'}]
  const items=sprintItems('quiz','choose',qs,terms,rows)
  assert.deepEqual(items.map(x=>x.choices),[['B','A','C'],['B','A','C'],['B','C']])
  const typed=sprintItems('quiz','typed',qs,terms,rows)
  assert(typed.every(q=>!q.choices.length))
  assert(!JSON.stringify(typed).includes('private response'))
  assert.equal(sprintItems('quiz','choose',qs,terms,rows.slice(0,1)).length,1)
})
test('Migration restricts review and changes only feedback records',()=>{
  const sql=readFileSync(new URL('../supabase/migrations/20261216_fluency_feedback.sql',import.meta.url),'utf8')
  assert.match(sql,/fluency_reports enable row level security/)
  assert.match(sql,/update\(status\)/)
  assert.match(sql,/s.user_id=who/)
  assert.match(sql,/unique\(reporter,request_id\)/)
  assert.doesNotMatch(sql,/(insert into|update|delete from|alter table) public\.(adaptive_|quiz_|student_)/i)
})
test('Admin routes lead to feedback and home, with no legacy email check',()=>{
  const page=path=>readFileSync(new URL('../src/app/admin/'+path,import.meta.url),'utf8')
  assert.match(page('page.tsx'),/redirect\('\/admin\/feedback'\)/)
  const inbox=page('feedback/page.tsx')
  assert.match(inbox,/href="\/"/)
  assert.doesNotMatch(inbox,/href="\/admin"/)
  assert.match(inbox,/from\('fluency_reviewers'\)/)
  assert.doesNotMatch(page('page.tsx')+inbox,/ADMIN_EMAILS|@hotmail|@gmail/)
  assert.match(page('layout.tsx'),/index: false/)
})
