'use client'
import {useEffect,useRef,useState} from 'react'
import {scoreLink,readChallenge} from './scoreLink'
import s from './score.module.css'

type Result={mine:number;other:number;correct:number;seconds:number}
type Props={name:string;topic:string;difficulty:string;week:string;result:Result}

export function FriendScore({week,result}:{week:string;result:Result|null}){
  const [target,setTarget]=useState<number|'expired'|null>(null)
  useEffect(()=>{
    const update=()=>setTarget(readChallenge(location.hash,week))
    update()
    window.addEventListener('hashchange',update)
    return ()=>window.removeEventListener('hashchange',update)
  },[week])
  if(target===null)return null
  if(target==='expired')return result?null:<p className={s.friend}>That battle has ended. Try the new one below.</p>
  return <p className={s.friend}>{result?
    (result.mine>target?'You beat':result.mine===target?'You matched':'Try again to beat')+' your friend’s '+target.toFixed(1)+' points'+(result.mine<target?'.':'!'):
    'A friend scored '+target.toFixed(1)+'. Can you beat them?'}</p>
}

const ink='#122823',sun='#ffdc46',paper='#fffef8'
export async function drawCard(canvas:HTMLCanvasElement,{name,topic,difficulty,result:r}:Props){
  const context=canvas.getContext('2d')
  if(!context)throw Error(); const c=context
  const win=r.mine>r.other,draw=r.mine===r.other
  const face=new Image()
  face.src='/bl-battles/'+name+'-'+(draw?'neutral':win?'lose':'win')+'.svg'
  const font=getComputedStyle(canvas).fontFamily
  await Promise.all([face.decode(),...['700 88px BLRace','700 36px BLMatch','700 60px '+font].map(f=>document.fonts.load(f).catch(()=>[]))])
  canvas.width=1080
  canvas.height=1350
  c.textAlign='center'
  function label(text:string,y:number,size:number,family='BLMatch',color=ink,x=540,width=964){
    c.font='700 '+size+'px '+family
    c.fillStyle=color
    c.fillText(text,x,y,width)
  }
  c.fillStyle=paper
  c.fillRect(0,0,1080,1350)
  c.fillStyle='#ecebe1'
  for(let y=15;y<1200;y+=23)for(let x=15;x<1080;x+=23)c.fillRect(x,y,3,3)
  c.save()
  c.font='700 67px '+font
  c.letterSpacing='-3px'
  const left=c.measureText('behavior').width,right=c.measureText('lingo').width
  const split=540+(left-right)/2
  c.fillStyle='#171815'
  c.fillText('behavior',split-left/2-11,99)
  c.fillText('lingo',split+right/2+11,99)
  c.fillStyle='#f7bf00'
  c.fillRect(split-11,52,22,6)
  c.fillRect(split-3,44,6,22)
  c.restore()
  label('B A T T L E S',151,32,'BLRace')
  label(topic,226,52,font)
  label(difficulty.toUpperCase(),278,30,'BLMatch','#49635a')
  c.save()
  c.translate(540,533)
  c.rotate(-.055)
  c.lineWidth=8
  c.strokeStyle=ink
  c.fillStyle=ink
  c.fillRect(-212,-202,450,450)
  c.fillStyle=win?'#deded8':'#ff9b71'
  c.fillRect(-225,-218,450,450)
  c.strokeRect(-225,-218,450,450)
  c.beginPath()
  c.rect(-221,-214,442,442)
  c.clip()
  c.drawImage(face,-225,-209,450,450)
  c.restore()
  // Pixel greyscale works on mobile browsers without canvas filter support.
  if(win){
    const pixels=c.getImageData(280,290,520,510),p=pixels.data
    for(let i=0;i<p.length;i+=4)p[i]=p[i+1]=p[i+2]=.299*p[i]+.587*p[i+1]+.114*p[i+2]
    c.putImageData(pixels,280,290)
  }
  c.save()
  c.translate(540,767)
  c.rotate(.036)
  c.fillStyle=sun
  c.fillRect(-364,-65,728,126)
  c.lineWidth=7
  c.strokeStyle=ink
  c.strokeRect(-364,-65,728,126)
  label((draw?'Draw with '+name:win?'I beat '+name+'!':name+' wins!').toUpperCase(),30,94,'BLRace',ink,0,690)
  c.restore()
  label('ME',918,36,'BLMatch',ink,322)
  label(name.toUpperCase(),918,36,'BLMatch',ink,758)
  label(r.mine.toFixed(1),1054,161,'BLRace',ink,322)
  label(r.other.toFixed(1),1054,161,'BLRace',ink,758)
  label('vs',1015,48)
  label(r.correct+'/10 correct   ·   '+r.seconds.toFixed(1)+' seconds',1147,46,font)
  c.fillStyle=ink
  c.fillRect(0,1202,1080,148)
  label('CAN YOU BEAT MY SCORE?',1301,75,'BLRace',sun)
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error()),'image/png'))
}

export default function ScoreCard(props:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const canvas=useRef<HTMLCanvasElement>(null)
  const [link,setLink]=useState('')
  const [file,setFile]=useState<File|null>(null)
  const [failed,setFailed]=useState(false)
  const [message,setMessage]=useState('')
  const [manual,setManual]=useState(false)
  const [busy,setBusy]=useState(false)
  const {name,result:r,week,topic,difficulty}=props
  const text='I scored '+r.mine.toFixed(1)+' against '+name+' on '+topic+'. Can you beat my score?'
  const share={text:text+'\n'+link,files:file?[file]:[]}
  const withImage=!!(file&&typeof navigator!=='undefined'&&navigator.canShare?.(share))
  const native=!!link&&typeof navigator!=='undefined'&&!!navigator.share
  useEffect(()=>{
    if(!link)return
    let active=true
    drawCard(canvas.current!,{name,topic,difficulty,result:r,week}).then(blob=>{
      if(active)setFile(new File([blob],'behaviorlingo-'+name+'.png',{type:'image/png'}))
    }).catch(()=>{if(active)setFailed(true)})
    return ()=>{active=false}
  },[link,name,topic,difficulty,r,week])
  async function send(image:boolean){
    setBusy(true)
    setMessage('')
    try{await navigator.share(image?share:{text,url:link})}
    catch(e){if((e as Error).name!=='AbortError')setMessage('Couldn’t open sharing. Copy the link below.')}
    finally{setBusy(false)}
  }
  async function copy(){
    try{await navigator.clipboard.writeText(link);setMessage('Challenge link copied.')}
    catch{setManual(true);setMessage('Select and copy your link below.')}
  }
  function save(){
    if(!file)return
    const a=document.createElement('a')
    a.href=URL.createObjectURL(file)
    a.download=file.name
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  }
  return <>
    <button className={s.open} onClick={()=>{
      setLink(scoreLink(location.origin,week,r.mine))
      setMessage('')
      setManual(false)
      dialog.current?.showModal()
    }}>Share my score <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V2m-5 5 5-5 5 5M4 12v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8"/></svg></button>
    <dialog ref={dialog} className={s.dialog} aria-label="Share my score">
      <div className={s.top}><h2>Share my score</h2><button aria-label="Back to results" onClick={()=>dialog.current?.close()}>×</button></div>
      <canvas ref={canvas} hidden={!file} role="img" aria-label={'My score '+r.mine.toFixed(1)+' vs '+name+' '+r.other.toFixed(1)+', '+r.correct+' out of 10 in '+r.seconds.toFixed(1)+' seconds'}/>
      {!file&&<p role="status">{failed?'Your image is unavailable. You can still share your score by link.':'Drawing your scorecard…'}</p>}
      <p>Friends can play against your score until the opponent changes.</p>
      {native?<button disabled={busy||(!file&&!failed)} className={s.primary} onClick={()=>send(withImage)}>{withImage?'Share scorecard':'Share challenge link'}</button>:
        <button className={s.primary} onClick={copy}>Copy challenge link</button>}
      <div className={s.actions}>{native&&<button onClick={copy}>Copy link</button>}{file&&<button onClick={save}>Save image</button>}</div>
      {withImage&&<small>Some apps share only the image. Copy the link to include it separately.</small>}
      <div role="status">{message}</div>
      {manual&&<input aria-label="Challenge link" readOnly value={link} onFocus={e=>e.currentTarget.select()}/>}
    </dialog>
  </>
}
