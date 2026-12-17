'use client'

import type {ReactNode} from 'react'
import {useProductAccess} from './useProductAccess'
import ProductInvite,{BetaNote} from './ProductInvite'
import LoadingMark from './LoadingMark'
import styles from './FluencyAccess.module.css'

export default function FluencyAccess({children}:{children:ReactNode}){
  const access=useProductAccess()
  return <FluencyGate access={access}>{children}</FluencyGate>
}

export function FluencyGate({children,access,catalogue=false}:{
  children:ReactNode; access:ReturnType<typeof useProductAccess>; catalogue?:boolean
}){
  const {status,retry}=access
  if(status==='checking')return <LoadingMark inline={catalogue} label="Checking fluency access…"/>
  if(status==='member' || (catalogue && (status==='guest' || status==='preview')))return <>{children}</>
  return <main className={styles.page}>
    <div>
      <a className={styles.back} href="/">← Home</a>
      {status==='preview' || status==='guest' ? <>
        <h1>Fluency</h1>
        <BetaNote/>
        <ProductInvite className={styles.go}/>
        <a className={styles.extra} href="/#modules">Browse Fluency packs →</a>
        <a className={styles.extra} href="/bitesize">Explore Bitesize →</a>
        <a className={styles.extra} href="/challenge">Play the free weekly Battle →</a>
      </> : <>
        <h1>We couldn’t check your access</h1>
        <p role="alert">Check your connection and try again.</p>
        <button type="button" className={styles.go} onClick={retry}>Try again</button>
      </>}
    </div>
  </main>
}
