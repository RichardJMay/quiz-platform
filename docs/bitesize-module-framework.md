# Bitesize module framework · Stage 2

The catalogue and local preview route use the same module registry in `src/lib/bitesize.ts`. The three previews still run independently. This stage makes no account writes and adds no payment flow.

| Module ID | Levels | Mastery assessment ID within the module | First registered standard |
| --- | ---: | --- | --- |
| motivation | 5 | independent-check | 14/14 |
| schedules | 5 | independent-check | 15/15 |
| stimulus | 7 | independent-check | 28/28 |

## What an edit needs

- For a teaching example, illustration or game, edit the module and update the content release when publishing. Keep the stable IDs. There is no database migration.
- For a renamed stage, change its title in the registry and preview STAGES. Keep the ID. For a reorder, move the teaching material and its associated practice banks, games and application content together. The standalone engines still use positions internally for presentation and some instructional decisions. A registry reorder alone does not rearrange a lesson.
- Leave legacyStageIds in its original order forever. It translates older zero-based browser saves in Schedules and Stimulus Control. These local saves are never evidence for account-level mastery.
- When the completion standard changes, assign a new ruleVersion and explicitly list which versions still count in acceptedVersions. A merge can specify replaces with all or any and the exact source IDs and versions. Update combinationRequires to reference current IDs. A retired or ambiguous resume point returns to the board.
- The practice engines decide when to call stageEnd. The completion labels document the existing rules. For Schedules and Stimulus Control the counts are per skill. MO uses its adaptive targets, plus a sorting task during Matched examples. Optional arcade play is independent of level completion.
- For a new module, add a registry entry, matching preview and artwork, then extend the bank test. Each module has an access requirement. A future server should resolve an active subscription or other verified permission to a set of capabilities. A Bitesize or all-access plan can supply bitesize. No grant is inferred from a past result. Do not apply the study gate to a learner reading their own history.

## Interpreting results

Use bitesizeRecord only with authenticated, server-verified records. A level is credited once. A qualifying pass unlocks timed practice without filling in skipped levels. A later miss preserves the pass. An unrecognised historical pass is shown separately by the earlierPass flag. To recognise a previously published equivalent check, keep its exact version, fingerprint and thresholds in equivalent. Do not reuse an assessment ID for placement, repeated practice or delayed retention.

The test fingerprint covers assessment items grouped in source order, including prompts, scenarios, graph specifications, options, skills and answer keys. The fingerprint excludes position-generated IDs. A change detected by this check warrants review before publication. The fingerprint checks the current preview banks only. It does not archive prior forms or prove equivalent difficulty.

Before accepting account mastery in Stage 6, extract the banks into immutable server-only files, assign permanent item and option IDs with revisions, pin the deployed assessment digest and scoring rule to each attempt, and score on the server. Do not write preview IDs or preview scores to Supabase. Preserve old forms for open attempts. The MO item pool still supports only two fully unseen balanced checks.

## Check an update

Run `node --experimental-strip-types --test tests/bitesize.test.mjs` with a recent Node version that supports TypeScript stripping. The tests include the standalone previews, result interpretation and access capability checks. They need no Supabase credentials. Preview-only edits do not update separately hosted copies.
