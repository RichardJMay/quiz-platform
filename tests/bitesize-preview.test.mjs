import test from 'node:test'
import assert from 'node:assert/strict'
import { integratedLessonsEnabled } from '../src/server/bitesize-access.ts'

test('Integrated lessons only run locally or on the dedicated Vercel preview',()=>{
  const keys=['NODE_ENV','VERCEL_ENV','VERCEL_GIT_COMMIT_REF']
  const before=keys.map(key=>process.env[key])
  const set=values=>keys.forEach((key,i)=>{
    if(values[i]===undefined)delete process.env[key]
    else process.env[key]=values[i]
  })
  try {
    const branch='behaviorlingo-phone-test'
    for(const [node,env,ref,expected] of [
      ['development',undefined,undefined,true],
      ['production','preview',branch,true],
      ['production','production',branch,false],
      ['production','preview','main',false],
      ['production','preview',undefined,false],
      ['production',undefined,undefined,false]
    ]){
      set([node,env,ref])
      assert.equal(integratedLessonsEnabled(),expected)
    }
  }finally{set(before)}
})
