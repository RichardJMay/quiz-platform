# Daily options timings and simplified progress

Apply this follow-up after the options-celeration pilot and early-celeration display patches. It replaces the earlier two-day display policy with the agreed five-day policy. No SQL, refit, environment changes, or database migration is required.

## Behaviour

The existing untimed, fixed-bank baseline remains unchanged. For adaptive options packs, completion of baseline opens the existing disappearing-options timing format. Term readiness is not required to take an options timing. The ordinary pack entry goes to timings after baseline; use Accuracy practice to return to the saved baseline summary and adaptive teaching. An incomplete baseline must still be completed before this access opens. Existing accuracy-ready learners keep access.

Timing responses do not update term knowledge or certification. Adaptive teaching and its two-completed-session term certification remain unchanged. Typed entry and scenario questions retain their existing server/entry readiness checks. Category and cumulative mastery require both accuracy readiness and an observed qualifying independent daily aim probe. The numerical model never certifies mastery.

Both options and typed fluency charts use the same 920 × 470 SVG dimensions, a fixed 0.01–100 responses/min ratio scale, and exactly 90 calendar dates. The first window spans the first timing date and the next 89 dates. Starting on calendar day 91, it rolls to end on today in Europe/London, showing today and the preceding 89 dates. Older records remain stored and continue to inform the model. The chart clips model curves to the visible window. Zero/sub-floor raw rates are drawn below the plot; raw rates above 100/min are capped at the upper edge and retain exact values in their point descriptions.

Raw records appear immediately. Options curves, uncertainty, and numerical change summaries are displayed after five eligible modelled practice days. Multiple independent timings on one day contribute to the estimate but count as one day. Supported and unclassified historical runs remain raw only. Timings faster than the fitted speed floor remain visible but cannot supply a modelled day. The underlying fitting calculation and all-history window are unchanged.

The main options display contains a graph, latest observed rate, and a short next-step suggestion. Detailed levels and change intervals are removed from the main page; celeration and assumptions remain in the expandable technical view. Recommendations are conservative rules: uncertified terms favour teaching; errors favour accuracy work; a clear modelled increase/decrease can inform the message; an inconclusive interval does not claim progress or inadequate practice. Recommendations are not causal diagnoses. Completed accuracy teaching days are marked with small event triangles.

Typed numerical modelling remains the earlier state-space engine. Its chart uses the same window and scale and waits for five daily points before displaying its curve. Known supported records are excluded from that curve. This does not introduce an options-model fit for typed practice.

## Local checks

From the project folder containing BehaviorLingo-daily-timings-and-progress.patch:

```sh
git apply --check BehaviorLingo-daily-timings-and-progress.patch
git apply BehaviorLingo-daily-timings-and-progress.patch
npm run build
npm run dev
```

If the apply check fails, stop and send the error; do not force it. Before committing or pushing, check:

1. A pack with an incomplete baseline still opens its baseline.
2. After baseline completion, Take a daily timing is available even when terms are not all ready.
3. Accuracy practice still opens the saved summary/learning set; interrupted learning remains resumable.
4. A saved independent timing is labelled fluency_probe on its first eligible daily run and subsequent runs are practice. Term readiness does not increase just because a timing was completed.
5. Typed access stays locked until options accuracy readiness; a fast options run alone cannot unlock scenario questions.
6. Charts show 90 calendar days with fixed dimensions/scales, raw points from the outset and no curves before five eligible days. Multiple same-day timings do not satisfy five days.
7. The latest observed rate remains visible and numerical model details appear only in Technical view. Check horizontal chart scrolling and action buttons on a phone.
8. Category Fluent status and the cumulative mastery count require both accuracy readiness and a qualifying probe.

Reverse before further edits to affected files with:

```sh
git apply --check -R BehaviorLingo-daily-timings-and-progress.patch
git apply -R BehaviorLingo-daily-timings-and-progress.patch
```

## Verification here

The 17 existing numerical-model tests and seven new window/display/access/aim tests passed. Additional executable checks covered cumulative mastery with achievements in either order, no certification, supported probes, duplicate probes, and timing-purpose classification. Static SVG rendering assertions verified both uncertainty polygons, raw points, clipping, date labels and teaching events. Modified TS/TSX files parsed successfully. Patch application and reversal were checked against the supplied baseline.

The complete Next.js production build and actual browser/mobile presentation still need local verification. Project dependencies and a local browser executable are unavailable in this workspace; no claim of a full site build or screenshot QA is made.
