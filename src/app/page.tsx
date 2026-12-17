import LearningHome from './LearningHome'
import { guideMeta, organization } from '../lib/site-seo'

export const metadata=guideMeta('/')

export default function LandingPage() {
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(organization).replace(/</g,'\\u003c')}} />
    <LearningHome />
  </>
}
