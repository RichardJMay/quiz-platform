import test from 'node:test'
import assert from 'node:assert/strict'
import {readChallenge,scoreLink} from '../src/app/challenge/scoreLink.ts'

test('Score challenges use only the current edition and points in a fragment',()=>{
  for(const n of [0,0.1,57.6,100]){
    const url=new URL(scoreLink('https://example.org','mo-1',n))
    assert.equal(url.pathname+url.search,'/challenge')
    assert.equal(readChallenge(url.hash,'mo-1'),n)
    assert.equal(readChallenge(url.hash,'mo-2'),'expired')
  }
  for(const value of ['','NaN','100.1','-1.0','1.0&name=x','99','1e1','999.0'])
    assert.equal(readChallenge('#beat=mo-1:'+value,'mo-1'),null)
})
