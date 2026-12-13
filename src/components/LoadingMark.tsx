import { Outfit } from 'next/font/google'
import styles from './LoadingMark.module.css'

const outfit = Outfit({subsets:['latin']})

export default function LoadingMark({label='Loading…', inline=false}: {
  label?:string; inline?:boolean
}) {
  return (
    <div className={outfit.className+' '+(inline ? styles.inline : styles.page)}
      role="status" aria-live="polite" aria-atomic="true">
      <div className={styles.content}>
        <svg width="24" height="24" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path d="M7 0h6v7h7v6h-7v7H7v-7H0V7h7z"/>
        </svg>
        <span>{label}</span>
      </div>
    </div>
  )
}
