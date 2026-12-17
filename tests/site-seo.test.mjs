import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {guideMeta,organization,pageMeta,publicBuild,publicHost,publicPaths,siteOrigin} from '../src/lib/site-seo.ts'
import {bitesizeModules,freeLesson} from '../src/lib/bitesize.ts'
import {moduleOverview} from '../src/lib/bitesize-overviews.ts'

function withEnv(env,check){
  const old=process.env.VERCEL_ENV
  const ref=process.env.VERCEL_GIT_COMMIT_REF
  delete process.env.VERCEL_GIT_COMMIT_REF
  try {
    if(env)process.env.VERCEL_ENV=env
    else delete process.env.VERCEL_ENV
    check()
  } finally {
    if(ref===undefined)delete process.env.VERCEL_GIT_COMMIT_REF
    else process.env.VERCEL_GIT_COMMIT_REF=ref
    if(old===undefined)delete process.env.VERCEL_ENV
    else process.env.VERCEL_ENV=old
  }
}
test('Public pages have canonical URLs, social cards and exact titles',()=>withEnv('production',()=>{
  const home=guideMeta('/')
  assert.equal(home.title.absolute,'BehaviorLingo | Learn ABA, BCBA & RBT Exam Prep')
  assert.equal(organization.url,home.alternates.canonical)
  assert.equal(organization['@type'],'Organization')
  for(const path of publicPaths){
    const m=guideMeta(path)
    assert.equal(m.robots.index,true)
    assert.equal(m.alternates.canonical,siteOrigin+path)
    assert.equal(m.openGraph.url,m.alternates.canonical)
    assert.equal(m.twitter.title,m.title.absolute)
    assert(m.openGraph.images[0].url.startsWith(siteOrigin+'/'))
  }
}))
test('No indexing for local or unrelated preview builds, including new lessons',()=>{
  for(const env of [undefined,'development','preview','staging'])withEnv(env,()=>{
    for(const path of publicPaths)assert.equal(guideMeta(path).robots.index,false)
    assert.equal(pageMeta('/bitesize/motivation','A','B').robots.index,false)
  })
})
test('Private routes inherit noindex. Ghost and score links share a noindex page',()=>withEnv('production',()=>{
  const read=path=>readFileSync(new URL('../src/app/'+path,import.meta.url),'utf8')
  assert.match(read('layout.tsx'),/robots:\s*\{\s*index:\s*false/)
  assert.match(read('challenge/page.tsx'),/pageMeta\('\/challenge'[^;]*,false\)/)
  assert.match(read('bitesize/[topic]/learn/page.tsx'),/robots:\s*\{\s*index:\s*false/)
  assert.equal(pageMeta('/challenge','Battle','Play',undefined,undefined,false).robots.index,false)
  for(const path of ['/admin','/admin/feedback','/quiz','/battles','/progress','/challenge','/reset-password'])
    assert(!publicPaths.includes(path))
  const topics=bitesizeModules.filter(m=>freeLesson(m)&&moduleOverview(m.id))
  assert(topics.some(t=>t.id==='motivation'))
  for(const topic of topics)assert(topic.integrated && topic.free)
}))

test('Only the public hostname can serve indexable pages on the phone-test build',()=>{
  assert(publicBuild('preview','behaviorlingo-phone-test'))
  assert(!publicBuild('preview','other'))
  assert(publicHost('behaviorlingo.com'))
  for(const host of ['preview.vercel.app','behaviorlingo.vercel.app','localhost:3000','behaviorlingo.com.example.org',null]){
    assert(!publicHost(host))
  }
})
