import Link from 'next/link'
import LegalLayout from '@/components/layout/LegalLayout'

import { guideMeta } from '../../lib/site-seo'

export const metadata = guideMeta('/terms')

export default function TermsPage() {
  return <LegalLayout title="Terms of use" active="/terms">
    <p>BehaviorLingo is an online study service for adults aged 18 and over. Dr Richard May runs the service personally.</p>
    <section>
      <h2>Your account</h2>
      <p>Use an email address you control. Keep your password private and use your own account so that your progress reflects your practice. Let us know promptly if you think someone else has accessed it.</p>
      <p>Our <Link href="/privacy">privacy notice</Link> explains what we save and how we use your answers to personalise practice.</p>
    </section>
    <section>
      <h2 id="exam-preparation">Exam preparation</h2>
      <p>BCBA®, BCaBA®, and RBT® are registered certification marks of the Behavior Analyst Certification Board® (BACB®). We refer to these credentials to help you identify relevant study materials.</p>
      <p>BehaviorLingo develops its own practice questions independently of the BACB. These are study exercises, not official exam questions. Please do not submit actual or recalled exam questions when sending us feedback.</p>
    </section>
    <section>
      <h2>What your results mean</h2>
      <p>Readiness and mastery describe how you performed on particular practice tasks. The targets are study goals. A score or estimated trend cannot establish clinical competence or guarantee an exam result or certification.</p>
      <p>Use these materials alongside your training and current professional guidance. They do not provide individual clinical advice or supervision. If you spot a mistake, please tell us which pack and term were involved.</p>
    </section>
    <section>
      <h2>Using the materials</h2>
      <p>Use the activities for your own study. Please do not share account access, extract question banks, republish materials or sell access without permission. This does not limit uses permitted by law.</p>
      <p>Do not interfere with the site, bypass access controls or try to view another learner’s data. Never enter identifying details about clients, students or colleagues in practice answers.</p>
    </section>
    <section>
      <h2>Access and previews</h2>
      <p>Activities vary by pack. The <Link href="/how-it-works">pack map guide</Link> explains how activities open. Some previews run on other sites, where separate terms apply. Progress there may not appear in your account.</p>
      <p>If we introduce paid access, we will explain the price, duration and cancellation terms before you decide whether to buy. Creating a study account does not authorise future charges.</p>
    </section>
    <section>
      <h2>Changes and leaving the service</h2>
      <p>We may update content and features or interrupt access for maintenance. We will give appropriate notice of changes that materially affect your account or access. Nothing in these terms limits your statutory rights.</p>
      <p>You can stop using the service at any time. For account deletion, questions or complaints, contact <a href="mailto:support@behaviorlingo.com">support@behaviorlingo.com</a>.</p>
    </section>
  </LegalLayout>
}
