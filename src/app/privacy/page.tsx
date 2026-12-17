import Link from 'next/link'
import LegalLayout from '@/components/layout/LegalLayout'

import { guideMeta } from '../../lib/site-seo'

export const metadata = guideMeta('/privacy')

export default function PrivacyPage() {
  return <LegalLayout title="Privacy notice" active="/privacy">
    <p>Your practice record helps you pick up where you left off, see which terms need more work and track your fluency over time.</p>
    <section>
      <h2>Who looks after your data?</h2>
      <p>Dr Richard May operates BehaviorLingo personally and is the data controller. For questions, requests or complaints, email <a href="mailto:support@behaviorlingo.com">support@behaviorlingo.com</a>.</p>
    </section>
    <section>
      <h2>What we collect and why</h2>
      <p id="waitlist"><strong>Beta waitlist.</strong> If you join, we store your email address and the date you joined in Supabase. With your consent, we’ll use your address to contact you about beta access. Joining does not create an account or link your email to a Battle. We remove your entry when you leave the list or the beta closes. To withdraw consent and leave, email <a href="mailto:support@behaviorlingo.com?subject=Leave%20the%20beta%20waitlist">support@behaviorlingo.com</a>.</p>
      <p><strong>Your account.</strong> We use your email address and account ID to sign you in, recover access and link your practice to you. Supabase manages your password. Your name is optional. You must confirm you are at least 18 to register.</p>
      <p><strong>Fluency feedback.</strong> Flags stay on your device until you leave the set or start another one. When you send a report, we store the question, options, any displayed example or hint included in the report, answer key, practice mode, issue, comments, date and account ID in Supabase. We use this information to review learning materials and limit misuse. Please leave out personal details.</p>
      <p><strong>Your practice.</strong> We save your packs, session dates, individual answers including typed responses, prompts used, scores and timings. We use these records to resume activities, select terms for practice, show progress and open new activities. Please leave client details and other personal information out of your answers.</p>
      <p>Our basis for the account and practice information needed to provide these features is performance of our <Link href="/terms">agreement with you</Link>. Without it, we cannot provide an account with saved progress.</p>
      <p><strong>Support and security.</strong> We use support messages and technical logs, which may include IP addresses, request times and errors, to investigate problems and prevent misuse. We rely on our legitimate interests in supporting learners and keeping the service secure.</p>
    </section>
    <section>
      <h2>How your answers shape practice</h2>
      <p>Recent errors and earlier answers help determine which terms come up again. Your recorded performance determines readiness, mastery and which activities open. The optional trend on the Choose the term chart is calculated in your browser. It does not decide whether you progress.</p>
      <p>If a result looks wrong, contact us with the pack name and date so we can investigate. <Link href="/how-it-works">See how practice works</Link>.</p>
    </section>
    <section>
      <h2>Where information goes</h2>
      <p>Supabase provides sign-in and database storage. Vercel hosts the website and processes requests to deliver it. These providers may process information outside the UK. You can contact us for details of the locations and safeguards that apply to your data.</p>
      <p>Some battle and module previews open on external sites, including ChatGPT and Claude. Their own privacy notices apply when you visit them. Avoid entering personal or confidential information there.</p>
    </section>
    <section>
      <h2>What stays on your device?</h2>
      <p>Browser storage keeps you signed in. We also use temporary tab storage to recognise related attempts in a practice session. Sign out when you finish on a shared device. Clearing browser storage does not delete your saved learning record.</p>
    </section>
    <section>
      <h2>How long we keep records</h2>
      <p>We keep your account and learning history while your account is active, including breaks between study sessions. The chart shows up to 14 days at a time. Older results remain available.</p>
      <p>You can ask us to delete your account and associated practice records by email. We may have to retain specific information to meet legal obligations. We keep support messages and technical logs only for as long as needed to resolve queries, investigate faults or address security issues.</p>
    </section>
    <section>
      <h2>Research</h2>
      <p>Using BehaviorLingo does not enrol you in a university study. Any proposed study using identifiable learning records would have its own information and participation process.</p>
    </section>
    <section>
      <h2>Your rights</h2>
      <p>You can ask for a copy of your information, ask us to correct or delete it, or request limits on how we use it. Depending on the circumstances, you can also ask for a portable copy or object to processing based on legitimate interests.</p>
      <p>Email <a href="mailto:support@behaviorlingo.com">support@behaviorlingo.com</a> to make a request or raise a concern. You can also complain to the <a href="https://ico.org.uk/make-a-complaint/">Information Commissioner’s Office</a>.</p>
    </section>
  </LegalLayout>
}
