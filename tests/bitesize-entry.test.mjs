import {test} from 'node:test'
import assert from 'node:assert/strict'
import {moduleDestination,openedKey,markLessonOpened} from '../src/lib/bitesize-entry.ts'
const guide='/bitesize/motivation'
const lesson=guide+'/learn'
test('Reading the guide does not count as opening a lesson',()=>{
  assert.equal(moduleDestination(lesson,guide,false,0,false),guide)
  assert.equal(moduleDestination(lesson,guide,false,0,false),guide)
  assert.equal(moduleDestination(lesson,undefined,false,0,false),lesson)
})
test('Any prior lesson open, saved start or completion bypasses the guide',()=>{
  for(const row of [[true,0,false],[false,0,true],[false,1,false],[false,5,false]]){
    assert.equal(moduleDestination(lesson,guide,...row),lesson)
  }
})
test('Browser marker is specific to the account and topic and tolerates blocked storage',()=>{
  const map=new Map()
  const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem:(k,v)=>map.set(k,v)}})
    markLessonOpened('motivation','first')
    assert.equal(map.get(openedKey('motivation','first')),'1')
    assert(!map.has(openedKey('motivation','second')))
    assert(!map.has(openedKey('motivation')))
    assert(!map.has(openedKey('stimulus','first')))
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('blocked')}})
    assert.doesNotThrow(()=>markLessonOpened('motivation'))
  } finally {
    if(prior)Object.defineProperty(globalThis,'localStorage',prior)
    else delete globalThis.localStorage
  }
})
