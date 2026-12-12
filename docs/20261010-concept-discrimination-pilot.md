# Principles concept discrimination pilot

This change pilots Principles: Schedules of Reinforcement 1 only (11 terms). All packs retain their existing Terms in context practice questions. The pilot is an additional examples/nonexamples activity, not a replacement. The existing options fluency unlock rule is unchanged.

## Apply and test locally

From the BehaviorLingo project folder:

```sh
git apply --check BehaviorLingo-concept-discrimination-pilot.patch
git apply BehaviorLingo-concept-discrimination-pilot.patch
npm run build
```

Open `supabase/migrations/20261010_concept_discrimination_pilot.sql`, copy its full contents into the Supabase SQL Editor and run once. This creates separate tables and functions and imports the 11 questions. It does not rewrite existing terms, timings, readiness or quiz attempts. The migration runs in a transaction and checks the live pack identity and terms before committing. An identical rerun is supported.

Local code and the deployed website share this database. The deployed older code will continue to use its existing practice screen until you deploy the patch. Do not push until local checks pass.

Run `npm run dev` and sign in. Open the category page, choose Examples / nonexamples, then Principles: Schedules of Reinforcement 1. This requires the pack's existing options fluency criterion. Alternatively open `/quiz?id=baba7b0f-8c17-4b94-b9cf-6846040debc3&stage=concept` locally.

Check:

- The term appears above four scenario choices, with no timer or disappearing choices.
- Check answer reveals explanatory feedback and identifies the correct example.
- Answer a few questions, leave, and return: Continue practice restores saved progress.
- Complete all 11 questions: the summary and separate progress record show the correct total.
- Another account sees only its own records and must meet its own access criterion.
- On a phone, choices appear in one column with comfortable spacing.
- Definition sprints, typed practice and other packs remain usable.

## Content and records

Questions and choice order are shuffled when a set starts, then saved for resuming. Correctness is calculated in the database. Saved answer and Next retries are idempotent. Correct answers and explanations are returned after submission. Practice records are separate from the fluency model and term readiness.

Tables have RLS enabled. Authenticated users can read only their own sessions and responses; writes go through ownership-checked functions. Question content is not directly exposed through authenticated/anonymous table access.

## Later question edits

Yes, scenarios and explanations can be revised later. Content lives in `concept_practice_items.content` as JSON. Edit unused questions in place; once any session references a question, its content is protected so a learner's saved set cannot change underneath them. For a used question, create a new version with a new ID and the same quiz ID, term ID and item code, increment `version`, and mark the old row `is_current = false` before inserting the new current row, in one transaction. Existing sessions keep the previous version; new sets use the current version.

Preserve the schema: four distinct option IDs, exactly one `is_correct: true`, scenario `text`, and option `feedback`. Do not change correct answers merely by rearranging the options. Retirement of a term or changes to the pack require a separate content review.

There is no question editing interface in this pilot. Request a versioned content update when needed rather than changing IDs or deleting saved records.

## Verification performed

The migration and real PL/pgSQL functions were run in isolated PostgreSQL via PGlite, using a fixture for the existing unlock function. Checks covered repeated migration, locked and anonymous access, account isolation, answer-key withholding before submission, progress resumption, grading all 11 items, repeated answer/Next requests, automatic completion, new practice after completion, and protection of used content. The existing live unlock function was not changed or audited by this test.

Frontend TSX syntax and response validation were checked. A full Next.js production build still needs to run in the actual project with its installed dependencies and local environment variables.

Optional response-validation tests require Node 22.13+ or Node 24: `node --test tests/concept-practice.test.mjs`.

## Separation correction

Apply `BehaviorLingo-keep-both-generalisation-stages.patch` after the original pilot patch. This is a frontend correction only; do not rerun or remove SQL. Terms in context continues at `stage=context`, with its existing timed scenario-to-term practice and records. Examples/nonexamples is a separate untimed activity at `stage=concept`, with its own records. Both sections appear on the pilot pack progress page. Both currently use the existing options fluency unlock; no additional completion gate was added.
