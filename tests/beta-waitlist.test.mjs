import test from 'node:test'
import assert from 'node:assert/strict'
import {waitlistRequest} from '../src/server/waitlist.ts'
const item={email:' Learner+Beta@Example.org ',consent:true,website:''}
const request=(body,origin='https://example.org')=>new Request('https://example.org/api/waitlist',{
  method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)})
test('Waitlist only passes the normalised address to storage',async()=>{
  const seen=new Set()
  for(let i=0;i<2;i++){
    const response=await waitlistRequest(request({...item,score:98,ghost:'ignored'}),async email=>{seen.add(email)})
    assert.equal(response.status,204)
    assert.equal(await response.text(),'')
  }
  assert.deepEqual([...seen],['learner+beta@example.org'])
})
test('No consent, invalid address, cross-origin, oversized and bot submissions do not write',async()=>{
  let count=0
  const write=async()=>{count++}
  for(const email of ['bad','a@b','a@b..com','a@@b.co','a@b.c\nname','a..b@a.co',null])
    assert.equal((await waitlistRequest(request({...item,email}),write)).status,400)
  assert.equal((await waitlistRequest(request({...item,consent:false}),write)).status,400)
  assert.equal((await waitlistRequest(request(item,'https://other.example'),write)).status,403)
  assert.equal((await waitlistRequest(request({...item,website:'filled'}),write)).status,204)
  assert.equal((await waitlistRequest(request({...item,extra:'a'.repeat(1100)}),write)).status,413)
  assert.equal(count,0)
})
test('Database errors are not disclosed and never show a successful signup',async()=>{
  const response=await waitlistRequest(request(item),async()=>{throw Error('internal')})
  assert.equal(response.status,503)
  assert.equal(await response.text(),'')
})
