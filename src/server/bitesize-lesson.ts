import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { BitesizeModule } from '../lib/bitesize'

// Only repository-authored files are executable. No URL or learner-provided paths.
export async function lessonSource(topic:BitesizeModule) {
  if(!topic.integrated || !/^[a-z0-9-]+$/.test(topic.id))throw Error('Unknown lesson')
  const root=join(process.cwd(),'bitesize')
  const shared=(file:string)=>readFile(join(root,'shared',file),'utf8')
  const [shell,css,core,teaching,mastery,progress]=await Promise.all([
    shared('shell.html'),shared('theme.css'),shared('core.js'),
    readFile(join(root,'modules',topic.id+'.js'),'utf8'),
    shared('mastery.js'),shared('progress.js')
  ])
  const {total,pass}=topic.assessment.current
  const info=JSON.stringify({name:topic.name,total,pass,requires:topic.combinationRequires,
    levels:topic.levels.map(level=>[level.id,level.title])}).replace(/</g,'\\u003c')
  const physics=topic.physics?'<script src="https://cdnjs.cloudflare.com/ajax/libs/matter-js/0.19.0/matter.min.js"></script>':''
  return shell.replace('<!-- resources -->',()=>physics)
    .replace('/* theme */',()=>css)
    .replace('/* engine */',()=>core.replace('/*MODULE_INFO*/null',()=>info))
    .replace('/* screens */',()=>mastery+'\n'+progress)
    .replace('/* teaching */',()=>teaching)
}
