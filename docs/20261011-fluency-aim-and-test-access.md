# Options fluency aim and temporary development access

Apply the patch from the project folder with `git apply --check BehaviorLingo-fluency-14-and-test-access.patch`, then `git apply BehaviorLingo-fluency-14-and-test-access.patch`. Run `npm run build` locally.

Run the full `supabase/migrations/20261011_fluency_aim_and_test_access.sql` in Supabase SQL Editor. It changes the shared database access rule immediately, including for the older deployed website. Test locally before pushing the matching frontend changes. The old deployed UI may continue to display 15/min until deployed.

## Earned access

Options aim is now 14 correct/min. Every term must also meet the existing readiness criterion. Either route can meet the fluency requirement:

1. The first eligible independent options probe of a day has 100% accuracy and at least 14 correct/min.
2. Three consecutive completed options timings on the same day are each independent and 100% accurate, and their arithmetic mean of correct/min is at least 14. Individual rates can be below 14 if their mean meets the aim.

Windows move forward one timing at a time. Errors or support break the window; three further independent perfect runs can qualify. Completed supported timings remain in the sequence, rather than being discarded to pick favourable runs. Baseline/teaching sets and partial/invalid timings are not completed options timings. Duplicate records from one session cannot count as multiple timings. Existing valid legacy timings remain eligible under their existing independence compatibility convention.

Once earned, access stays unlocked, even after later errors. Historical qualifying windows are recognised when the pack is next checked. Timings and term records are not rewritten. Both terms-in-context and examples/nonexamples remain separate activities. Typed retains its existing 6/min rule. The first daily probe selection, 90-day plots, model fitting and raw timing data remain unchanged; only the options aim line and access/mastery assessment change.

## Optional test access for your account

Open `docs/20261011-enable-temporary-test-access.sql`. Replace `REPLACE_WITH_YOUR_LOGIN_EMAIL` with your BehaviorLingo sign-in email and run its main transaction in SQL Editor. It grants only the Schedules of Reinforcement 1 options pack for seven days, without fabricating attempts, readiness or permanent unlocks. Return to the category page: it displays Temporary test access and the unlocked generalisation activities. The table is separate, RLS restricts reads to its owner, and learners cannot create or extend access themselves.

The commented revocation statement at the bottom removes access immediately. Otherwise it expires automatically, checked in the database. To extend later, rerun the main transaction; no application change is needed. Do not commit a copy containing your actual email. Test access also works on the deployed site for that account because Supabase is shared; it is not a localhost-only bypass.

Real practice undertaken through test access still saves real practice records, separately from timings. Expiry does not delete them. If the account later earns the normal criterion, that earned unlock remains valid.

## Local checks

- Apply migration and optional account access, start both generalisation activities and confirm they are separate.
- Test access does not change the readiness or cumulative mastery displays.
- A different, unqualified account is still locked.
- Revoke/expire access: an unqualified account loses access; genuinely earned access survives.
- A 100% first probe at exactly 14 qualifies, while 13.9 does not.
- After a failed first probe, three consecutive independent perfect timings with rates 13, 14, 15 qualify.
- One error, hint/support, different day, or duplicated session cannot complete that three-run window.

Automated checks use isolated PostgreSQL and fixtures for the existing accuracy-readiness function; they do not inspect your live database. A full Next.js build must run on your machine.
