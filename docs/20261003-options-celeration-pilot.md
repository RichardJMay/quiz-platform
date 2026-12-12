# Options fluency model: local pilot patch

This patch replaces the options progress estimate with the supplied v5 daily accuracy–speed model. It does not change quiz presentation, accuracy or fluency mastery criteria, typed modelling, or database schema. No SQL is required. Do not deploy until the local production build and page checks pass.

## Assessment

The new model is a better candidate for describing recorded options progress: all eligible independent timings contribute, correct and error rates are displayed together, and flat performance receives substantially more cautious change intervals than the earlier state-space model. It estimates history rather than predicting the next timing.

It is not yet proven more accurate for current packs. The exported population values come from earlier options practice; none of the 33 current options quiz IDs checked against the supplied database listing overlaps the 18 fitted quiz IDs. Unseen packs receive the population prior with additional quiz uncertainty. Fitted quiz offsets must not be assigned to new packs by title without a justified mapping.

The earlier comparison files concern instantaneous celeration and improvement probabilities. The page instead reports start-to-end change per week and level at last practice. The included R check compares those actual quantities with the saved full fit. Remaining held-out score files were not available for this review.

Simulation coverage is imperfect, especially for late-start improvement. Recent-window estimates were not enabled: supplied late-start `last_28` coverage was approximately 38% for correct rates and 50% for error rates. Model bands are provisional conditional estimates, not performance guarantees or mastery certificates. They use fixed exported population values rather than integrating the full population posterior.

## What changes on the page

- Options: raw corrects and errors per minute, estimated observed-history curves, and 95% bands. No next-attempt forecasts or probability-of-improvement claims.
- Eligible records: completed, independent options fluency attempts, explicitly recorded without assistance; hints and fewer-option runs cannot update the model. Older unclassified timings stay visible without being treated as certified independent practice.
- Every eligible timing contributes to its calendar day's counts and mean adjusted log seconds/item. Repeat-order adjustment is an association estimated from the historical sample, not proof that repeats cause improvement.
- The first independent timing each day is darker; later or supported practice is faint. Zero rates appear below the ratio-scale floor rather than being changed into positive rates.
- Very fast timings outside the fitted speed floor remain visible and continue to count under existing mastery rules; they are omitted from this estimator's likelihood.
- Estimated levels and uncertainty appear from the first eligible session. Curves and weekly change appear from two distinct practice days, even consecutive days; short-history change is labelled provisional and explains the weekly scaling. Multiple same-day sessions update the daily estimate without creating a between-day change. “More practice data” describes available evidence, not achieved mastery or certain improvement.
- Typed practice retains the earlier state-space model and its 80% band, separately labelled.
- The How It Works page describes these distinctions.

The calculation runs in a browser worker. No timing data is sent to another modelling service. Worker failures, invalid numerics, excessive grid-edge mass, or more than 1,000 modelled days yield raw records instead of blocking the page. Results are cached locally in memory for four records and cleared when the signed-in learner changes. Worker construction and bundling still require a local Next.js production build check.

## Apply locally

Put `BehaviorLingo-options-celeration-pilot.patch` in the BehaviorLingo project folder. From that folder:

```sh
git apply --check BehaviorLingo-options-celeration-pilot.patch
git apply BehaviorLingo-options-celeration-pilot.patch
npm run build
npm run dev
```

If the patch check fails, stop and supply that error; do not force it. This patch was prepared against the source snapshot supplied for the preceding adaptive/content changes.

Check an options pack with several independent fluency timings: the raw timings should appear immediately, followed by 95% bands and an estimated change summary when enough dates exist. Switch between packs and categories, confirm typed graphs remain available, and check the mobile chart's horizontal scrolling. Confirm supported practice stays in the raw record and the accuracy and cumulative displays still behave as before. Check both a pack with no timings and one with one timing.

To reverse the patch before making further edits to these files:

```sh
git apply --check -R BehaviorLingo-options-celeration-pilot.patch
git apply -R BehaviorLingo-options-celeration-pilot.patch
```

No Supabase rollback is needed. Save a commit after local verification; pushing and deployment are separate steps.

## Saved-fit R verification

In RStudio, set the working directory to the folder containing Claude's modelling files, `celeration_helpers.R`, the original anonymised CSV and the final full bundle. Then run:

```r
source("/Users/rjmay/behaviorlingo/scripts/verify-celeration-v5-saved-fit.R")
```

This reads the existing saved brms fit; it does not fit any model or access Supabase. It requires the same R packages as the supplied modelling workflow. The default saved fit is:

`outputs/10_daily_celeration_display/log1p_floor0.8/fits/display_model_order_full.rds`

Override differing paths before sourcing, for example:

```r
Sys.setenv(BEHAVIORLINGO_SAVED_FIT = "/absolute/path/to/display_model_order_full.rds")
Sys.setenv(BEHAVIORLINGO_BUNDLE = "/absolute/path/to/behaviorlingo_celeration_display_bundle_v4_log1p_floor0.8_full.json")
```

Outputs go to `outputs/13_v5_display_verification`:

- `all_parameter_diagnostics.csv`: posterior diagnostics including random effects.
- `display_vs_full_by_unit.csv` and `display_vs_full_summary.csv`: start/end levels, accuracy, and span-average weekly factors compared with the full saved posterior.
- If the original `one_step_scores_full.csv`, `fit_status_full.csv`, `learner_folds.csv`, and `pit_summary_full.csv` are available in the selection output folder, a paired composite-score comparison uses learner-clustered uncertainty and excludes candidates with failed convergence checks.

The optional score check does not fix the original use of the whole dataset to select the speed floor. Its sum of marginal accuracy/speed scores is a composite criterion, not a joint predictive density. Missing optional files cause those checks to be skipped explicitly. Send the display summary and diagnostics back for review before treating this as a validated replacement.

## Checks completed here

All 17 numerical/eligibility tests passed, including consecutive-day change and multiple same-day sessions. They cover learner and pack isolation, supported attempts, malformed records, a single practice day, flat and improving performance, repeated daily timings, zero correct responses, the London daylight-saving boundary, unsupported very fast timings, invalid bundles, grid boundaries, and reproducible input ordering. The flat-history result matches the supplied reference calculation. An independent Python replication of the conditional grid matched posterior means and covariance for one controlled flat-history scenario to floating-point precision.

TypeScript/TSX source syntax was parsed successfully. Patch application and reversal were checked against the supplied source baseline. A complete Next.js build, browser/mobile checks, and the saved-fit R script have not been run here: this workspace lacks the full project dependencies, R executable, and saved fitted object.

On Node 22.6 or newer, the included numerical tests can be run from the website folder with:

```sh
node --experimental-strip-types --test tests/celeration-model.test.mjs
```

The test command is optional for local visual checking and does not touch the database.
