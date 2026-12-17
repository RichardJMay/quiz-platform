import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as nodeModule from 'node:module'
const stripTypeScriptTypes=nodeModule.stripTypeScriptTypes ??
  (source=>nodeModule.createRequire(import.meta.url)('typescript').transpileModule(source,{
    compilerOptions:{target:9}
  }).outputText)

// Exercise the real route with a fake Supabase client and a bank read counter.
// No credentials, network, or database writes.
const source=readFileSync('src/app/battles/round/route.ts','utf8')
const code=stripTypeScriptTypes(source.replace(/^import .*$/gm,'').replace('export async function POST','async function POST'))
const route=new Function('createClient','readFile','join','drawRound',code+'\nreturn POST')
for(const [name,token,verified,access,status] of [
  ['guest',null,false,null,401],
  ['bad session','invalid',false,null,401],
  ['free user','valid',true,{data:false},403],
  ['active tester','valid',true,{data:true},200],
  ['missing RPC','valid',true,{error:{},data:true},503],
  ['invalid result','valid',true,{data:'true'},503]
]){
  test('Battle access: '+name,async()=>{
    let reads=0,checks=0
    const POST=route((url,key,opts)=>({
      auth:{getUser:async t=>({data:{user:verified && t===token?{id:'owner'}:null}})},
      rpc:async (fn,...args)=>{
        assert.equal(opts.global.headers.Authorization,'Bearer '+token)
        assert.equal(fn,'bl_has_product_access')
        assert.equal(args.length,0)
        checks++
        return access
      }
    }),async()=>{reads++;return '{}'},()=>'',()=>({questions:[]}))
    const result=await POST(new Request('https://example.org/battles/round?level=0',{
      method:'POST',headers:token?{Authorization:'Bearer '+token}:{}
    }))
    assert.equal(result.status,status)
    assert.equal(checks,verified?1:0)
    assert.equal(reads,status===200?1:0)
    assert.match(result.headers.get('Cache-Control'),/no-store/)
  })
}
