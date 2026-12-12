# Typed spelling tolerance and observed PT chart

## Apply locally

This follow-up patch assumes the timing-readiness patch is already applied. It does not change Supabase tables or functions and needs no new SQL migration.

Save the patch in your BehaviorLingo repository, then run:

```sh
git apply --check BehaviorLingo-typed-spelling-and-pt-chart.patch
git apply BehaviorLingo-typed-spelling-and-pt-chart.patch
npm run build
npm run dev
```

If the check reports a conflict, stop and share that output rather than forcing application.

## Typed answer rule

- Ignore letter case, spaces and ASCII/Unicode hyphens; normalize Unicode typography.
- Accept one inserted, omitted, substituted or adjacent-transposed letter for terms with at least five letters.
- Require an unambiguous match against the entire active pack, including terms already answered. An exact answer naming another term is incorrect; a typo equally close to multiple terms is incorrect.
- Short terms/abbreviations require exact spelling after format normalization. Numerical parts must match exactly. Multiple spelling errors, synonyms and omitted concept modifiers are not accepted as aliases.
- Feedback continues showing the canonical spelling. The same score/term-ID response records are saved as before; raw spelling and the tolerance flag are not newly stored.
- Accepted spelling slips count as correct independent answers unless the learner used the letter prompt. A prompted run remains supported under existing rules. Access gates and aims stay the same.
- Historical attempts keep their original grades. This changes scoring for new attempts only, so keep the grading-rule change in mind when comparing earlier and later performance.

## Typed daily chart

The typed panel no longer imports or runs the state-space model. It displays observed correct and error counts divided by their actual timing duration, immediately from the first run.

- Corrects: dots; errors: crosses.
- Counting-time bar: one divided by duration in minutes. Zero symbols sit below their own timing's bar and have a zero label; this is a display convention, not a positive error rate.
- The first eligible independent daily probe is dark; later, supported and unclassified timings remain faint. Unclassified historical data do not silently become independent probes.
- Only consecutive observed daily probes with nonzero counts are connected. Missing days have no fabricated point; zero marks are not joined into a false positive-rate trend.
- Keep the 90-calendar-day sliding window, 0.1–30/minute logarithmic scale and 6 correct/minute aim with 100% accuracy. Out-of-range values are drawn at the scale edge; their actual values remain available in point titles and records.
- No fitted curve, credible band or model-derived celeration. The options model and its display rules remain unchanged.

This is an adapted PT-style daily chart. The custom 90-day window and vertical range do not reproduce the standard printed SCC dimensions. Counting-time and zero conventions follow the charting conventions described in the *Journal of Precision Teaching and Celeration*, including the conventions table in [2003, volume 19(2)](https://celeration.org/wp-content/uploads/2020/05/2003_JPTC_V19.02_00.pdf).

## Check locally

Try the correct term with a hyphen, extra spaces, one missing letter and a transposed pair. Try another valid term, a two-error spelling and a misspelled short term; those should be incorrect. Feedback must show the canonical answer. Repeat with the letter prompt and confirm it remains supported.

Open typed Progress after a timing. Confirm correct and error marks, counting-time bars, zero labels, the 6/minute aim and no model legend or band. Check narrow/mobile layouts and options progress too.

50 automated checks passed (11 new spelling/typed-data checks plus existing model, pathway and progress checks). Chart-tree rendering checks verified both series, zeros, floors, gap handling, finite coordinates and no model shapes. All four edited/new TSX files parse. Patch application and reversal were checked against the source baseline. A full Next.js build and browser visual check still need your local environment; neither was run here.

## Undo

Stop the local server and run:

```sh
git apply -R BehaviorLingo-typed-spelling-and-pt-chart.patch
```

Then rebuild/restart the previous client. No database rollback is required. Saved attempts keep their recorded scores.
