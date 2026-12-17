import type {ReactNode} from 'react'
import FluencyAccess from '../../components/FluencyAccess'

export default function Layout({children}:{children:ReactNode}){
  return <FluencyAccess>{children}</FluencyAccess>
}
