import styles from './SocialIcons.module.css'

const profiles=[
  {name:'Instagram',icon:<g fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.3"/><circle cx="17.6" cy="6.5" r="1.2" stroke="none" fill="currentColor"/></g>},
  {name:'Facebook',icon:<path d="M23 12a11 11 0 1 0-12.7 10.87v-7.7H7.5V12h2.8V9.58c0-2.74 1.63-4.25 4.13-4.25.8 0 1.7.1 2.45.22v2.7H15.5c-1.36 0-1.79.85-1.79 1.72V12h3.04l-.49 3.17h-2.55v7.7A11 11 0 0 0 23 12Z"/>},
  {name:'TikTok',icon:<path d="M13.1 2h3.6c.25 2.91 2.16 4.86 5.05 5.11v3.65a9.4 9.4 0 0 1-5.03-1.65v6.36a6.85 6.85 0 1 1-7.83-6.78v3.74a3.2 3.2 0 1 0 4.21 3.04Z"/>}
]

export default function SocialIcons({home=false}:{home?:boolean}){
  return <div className={home ? styles.home : undefined}>
    {profiles.map(({name,icon})=>
      <span key={name} role="img" aria-label={name} title={name}>
        <svg width="27" height="27" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{icon}</svg>
      </span>
    )}
  </div>
}
