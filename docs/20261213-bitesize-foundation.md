# Bitesize progress · Stage 1

Apply only the migration in supabase/migrations/20261213_bitesize_foundation.sql once, using the SQL Editor as postgres in the existing BehaviorLingo project. Run the whole file together. A duplicate table name or a failed assertion stops the transaction. The expected result is “Bitesize stage 1 passed”. If the result is unclear, check for the three tables before retrying. The separate rollback file is for an empty installation only.

No site screen, preview, payment route, Fluency table or Battle result uses these records yet. The developer previews remain separate. Never import their scores as verified mastery.

## Access when subscriptions arrive

Keep access rights separate from achievements. For example, a Bitesize subscription and an all-access subscription could both grant the Bitesize capability. Neither a Fluency-only plan nor a completed Bitesize level would confer it automatically. Product names, pricing, trial terms, grace periods and rules for finishing an assessment after expiry are still undecided.

Before enabling the first learner-facing route, use verified account identity and a single server-side entitlement check for opening protected content, saving progress, selecting items and submitting answers. Use a current grant from a trusted source. Do not infer payment from a client flag, a quiz attempt, an old pack purchase or a successful checkout redirect. Keep privileged credentials exclusively on the server. Because the server role bypasses RLS, every server query must also be scoped to the verified user, including lookups by attempt ID.

A lapsed subscription should stop new paid activity under the eventual access policy, while a signed-in learner can still read their history. Renewal resumes the existing record. Deleting the Auth account cascades to its Bitesize rows. This is a separate operation from cancellation. No subscription flag, billing identifier or test override is added to these tables.

## Integration contract

- **bitesize_progress** stores one resume pointer per user and module. Use a stable module ID and level ID, independent of titles and positions. Record the actual visit rather than a library click. Preserve the first visit date and avoid replacing a newer pointer with a stale retry. Use an explicit update list on conflict.
- **bitesize_levels** records one successful completion per user, module, level and rule version. Retry with ON CONFLICT DO NOTHING. Optional run counts cover only the successful run. They cannot measure drop-out or lifetime errors. Keep the content release distinct from the completion rule. Count each currently recognised level once, even if several historical rows qualify.
- **bitesize_attempts** distinguishes independent checks from future retention checks. Open a single attempt per user, module and assessment ID. Resume an existing open attempt on a retry. Pin the immutable form version, its SHA-256 digest, the ordered item references, possible score and pass threshold. Reserve issued items across devices, including abandoned attempts, until an explicit reuse policy exists. This conservative approach may exhaust small pools quickly.
- On submission validate all item IDs, revisions and chosen option IDs against the pinned form. Require one answer per issued item, reject duplicates and compute the score on the server. Save the score, responses and submission timestamp in a single update filtered by user, attempt ID and both end timestamps being null. If no row changes, retrieve that user's previous result or report an abandoned attempt. Do not overwrite a closed result. For abandonment set only abandoned_at. A later pass or failure is a new attempt.
- The database enforces structural constraints. The server must validate JSON contents, lesson eligibility, permitted assessment versions and scoring. Store stable IDs and choices, never the question bank or scoring key. Learner queries on attempts must request explicitly granted columns, for example module_id, assessment_id, assessment_version, score, possible_score, pass_score, passed, submitted_at. Do not select all columns.
- Derive coverage and mastery from versioned module rules. Preserve accepted earlier passes. No stored module-complete flag, game state, teaching responses, response latencies or battle results. Review retention and privacy wording before collecting real responses.

## Verification

The migration temporarily switches roles, inserts test records only into the three new tables, and rolls back to a savepoint before linking them to auth.users. The checks exercise the database permissions and constraints. They cannot test a future subscription service or a browser session. Verify actual two-account access, expiry, renewal and cross-device retries again when the server routes exist.

Supabase documentation for implementation — [Securing the Data API](https://supabase.com/docs/guides/api/securing-your-api) and [Row level security](https://supabase.com/docs/guides/database/postgres/row-level-security).
