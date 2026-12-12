# Timing readiness and chart display

## Install locally

From your BehaviorLingo repository on `behaviorlingo-redesign`:

```sh
git apply --check BehaviorLingo-timing-readiness-and-charts.patch
git apply BehaviorLingo-timing-readiness-and-charts.patch
```

Open `supabase/migrations/20261004_timing_term_readiness.sql`, copy its complete contents into the Supabase SQL editor and run it. It is one transaction: a failure rolls back that run. This affects the shared database even while your website runs locally. Apply it before testing the new client. The existing deployed client continues saving its original attempt records; it does not submit timing readiness evidence.

Then run `npm run build` and `npm run dev`. Do not commit/push until your local checks pass.

## Behavior

- Only new completed options timings saved through the new RPC supply term evidence. No historical backfill: old response records cannot reliably be linked to their timing or per-item help state.
- A term needs correct independent answers in two distinct completed sessions (baseline, teaching and/or options timings) and its latest qualifying answer must be correct. They can happen on the same day. One remaining option still counts, as agreed for the pilot.
- A prompt or reduced-options aid excludes that item's answer, including when reduced options are restored before answering. Other unassisted items in the same run can contribute. Any help still excludes the whole run from independent fluency mastery/model estimation.
- Timing evidence updates readiness only. Bayesian knowledge probabilities and teaching response counts remain driven by baseline and teaching. Term errors require another check; already-unlocked typed access remains available, as before.
- Each completed timing has its own attempt/session ID. Retrying an identical save uses that ID and cannot add another session. A changed request for an existing ID is rejected. Timings interrupted before completion supply no readiness evidence.
- Red / Needs practice: no successful session or latest independent answer incorrect. Amber / Check again: some successful evidence, not yet certified. Green / Ready: certified. Text accompanies each colour.
- Both chart formats use the same 90-day window and 0.1–30/minute logarithmic scale. Options retain separate correct and error series in the same chart. Zero/sub-0.1 rates appear below the scale; >30 rates appear at its top edge with their actual values retained in the record. Model fitting, bands, five-day display rule and fluency aims are unchanged.

The SQL saves attempt, item responses and evidence atomically. It computes correctness and checks the active question/answer bank on the server. Evidence can only be read by its owner; helper tables/functions have no anonymous or authenticated client write access. The existing trust model remains: clients report elapsed time and help use. This is a practice tool, not a tamper-proof examination.

## Manual checks

1. Complete an options timing after baseline. On Progress, confirm the attempt appears and independently correct items gain readiness evidence.
2. Complete another timing correctly on the same day. Distinct successful timings can turn terms green. The daily probe/model display rules stay unchanged.
3. Make a later independent error: that term turns red; correct independent rechecking can restore green once two successful sessions exist.
4. Use help on an item: that item gains no timing credit. Unassisted items still count; the run is labelled supported.
5. Exit before finishing: no partial timing contributes. If saving fails, use **Retry saving this timing** on the result screen. Repeating the save must produce only one attempt/evidence set.
6. Check both graph formats, narrow/mobile layouts, existing teaching feedback and the typed unlock. Check a second test account sees only its own evidence.

## Undo

Retain a copy of `supabase/rollback/20261004_timing_term_readiness.sql` before reversing the patch. Stop the local server, reverse the patch with `git apply -R BehaviorLingo-timing-readiness-and-charts.patch`, run the retained rollback SQL in Supabase, then restart the previous client.

Rollback keeps attempts, responses and evidence. It disables new timing credit, recomputes accuracy-only certification, restores the original teaching function, and removes only feature-created permanent unlocks that lack accuracy-only evidence. Older permanent unlocks remain. Tables are retained for auditing; there is no destructive data deletion. Reapplying the migration/client can enable timing credit again.

## Verification limits

39 automated checks passed (including 8 progress/readiness checks), alongside integration assertions and parsing of the six changed TSX files. Patch application and reversal were checked against the source baseline. A full Next.js build and execution of the migration against your database must be checked in your environment. No production database changes or GitHub push were performed here.
