import Weekly,{Masthead,Social} from './Weekly'
import {currentBattle} from './server'
import {editions} from './promo'
import {Outfit} from 'next/font/google'
import { pageMeta } from '../../lib/site-seo'
import s from './weekly.module.css'

const font=Outfit({subsets:['latin']})
export const dynamic='force-dynamic'

export const metadata = pageMeta('/challenge','Featured Battle | BehaviorLingo','Ten questions. One minute. Can you beat the featured opponent?',
  '/bl-home/keys.webp','Two pigeons facing off',false)
export default async function Page(){
  const row=await currentBattle().catch(()=>undefined)
  const bank=row && Object.prototype.hasOwnProperty.call(editions,row.bank)?editions[row.bank]:null
  return <main className={font.className+' '+s.shell}>
    {bank && row?<Weekly key={row.edition} bank={bank} week={row.edition}/>:
      <div className={s.home}><Masthead/>
        <p>{row===null?'A new opponent is on the way.':'The arena is temporarily unavailable. Please try again shortly.'}</p>
        <footer className={s.footer}><a className={s.brand} href="/">Explore <strong>behavior<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M36 0H64V36H100V64H64V100H36V64H0V36H36Z"/></svg>lingo</strong> ↗</a><Social/></footer></div>}
  </main>
}
