import type { Metadata } from 'next'

export const siteOrigin='https://behaviorlingo.com'
export const homeTitle='BehaviorLingo | Learn ABA, BCBA & RBT Exam Prep'
export const homeDescription='Learn applied behavior analysis with interactive instruction, fluency practice and study games, from your first course through BCBA and RBT exam preparation.'

const pages={
  '/':[homeTitle,homeDescription],
  '/bitesize':['Bitesize ABA Modules | BehaviorLingo','Explore behavior analysis through guided examples, practice questions and mini-games. Start Motivating Operations for free without an account.'],
  '/how-it-works':['How BehaviorLingo Works','See how fluency sprints, Bitesize lessons and Battles help you learn, recall and apply behavior analysis concepts.'],
  '/science':['The Science Behind BehaviorLingo','Try examples of adaptive teaching, retrieval practice and concept learning. See how BehaviorLingo applies research on instruction to ABA study.'],
  '/why':['Why I Built BehaviorLingo | Dr Richard May','Dr Richard May shares how two decades of teaching behavior analysis shaped the interactive lessons, practice and games in BehaviorLingo.'],
  '/privacy':['Privacy Notice | BehaviorLingo','Read how BehaviorLingo handles account information, practice records and your privacy choices.'],
  '/terms':['Terms of Use | BehaviorLingo','Read the terms for using BehaviorLingo, including account access and use of the study materials.']
} as const

export const publicPaths=Object.keys(pages)
export const organization={
  '@context':'https://schema.org','@type':'Organization','@id':siteOrigin+'/#organization',
  name:'BehaviorLingo',url:siteOrigin+'/',description:homeDescription,
  founder:{'@type':'Person',name:'Richard May',url:siteOrigin+'/why'}
}

// The custom domain can serve the phone-test branch as a Preview.
// These environments may generate the public metadata. Middleware also checks the host.
export function publicBuild(environment=process.env.VERCEL_ENV,branch=process.env.VERCEL_GIT_COMMIT_REF){
  return environment==='production' || (environment==='preview' && branch==='behaviorlingo-phone-test')
}

export function publicHost(host:string|null){
  return host?.toLowerCase()==='behaviorlingo.com'
}

export function pageMeta(path:string,title:string,description:string,
  imagePath='/bl-home/reader.webp',alt='A rat reading a book',searchable=true):Metadata{
  const url=siteOrigin+path
  const image=siteOrigin+imagePath
  const index=searchable && publicBuild()
  return {
    title:{absolute:title},description,
    alternates:{canonical:url},
    robots:{index,follow:index},
    openGraph:{type:'website',title,description,siteName:'BehaviorLingo',url,locale:'en_US',images:[{url:image,alt}]},
    twitter:{card:'summary_large_image',title,description,images:[{url:image,alt}]}
  }
}

export function guideMeta(path:keyof typeof pages):Metadata{
  const [title,description]=pages[path]
  if(path==='/why')return pageMeta(path,title,description,'/richard-may.webp','Dr Richard May')
  return pageMeta(path,title,description)
}
