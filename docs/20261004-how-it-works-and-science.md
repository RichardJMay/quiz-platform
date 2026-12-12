# Separate the learner journey from The Science

Apply after the typed spelling/PT-chart patch. No new SQL, dependencies or changes to scoring, records, access rules or model fitting are needed.

```sh
git apply --check BehaviorLingo-how-it-works-and-science.patch
git apply BehaviorLingo-how-it-works-and-science.patch
npm run build
npm run dev
```

Visit:

- `http://localhost:3000/how-it-works`
- `http://localhost:3000/science`

## Result

How it works explains only the learner workflow: choosing a pack, baseline, learning sets and help, daily options timings, readiness, typed practice, practice questions and progress records. The journey diagram shows teaching and options timings available together after baseline. All-term readiness opens typed practice; readiness plus an independent daily options timing at 100% and at least 15 correct/min opens practice questions. Typed practice is optional and is not a prerequisite for practice questions. The two achievements for question access can happen in either order.

The Science covers acquisition and corrective feedback; prompting and independent checks; Bayesian knowledge tracing; review/acquisition interspersal; progress consequences and potential reinforcement; readiness and its guessing limitations; accuracy, fluency and PT charting; varied definition cues and scenario practice; the joint options model, its assumptions and conditional uncertainty; and observed-only typed charting. Six linked sources inform particular ingredients. The text distinguishes research-informed ingredients from unvalidated platform settings and outcomes.

Both pages use a shared layout and type scale with broad, left-aligned prose, consistent section spacing and mobile wrapping. The flow diagram uses native HTML/CSS with an explicit reading order and visible criteria; it requires no chart/diagram library. Science articles use a continuous reading layout rather than repeated narrow cards. Technical details remain available in expandable sections.

Navigation, both footer implementations and the home feature-card links include the split. Home copy now reflects options timings alongside learning rather than waiting for an accuracy gate. Previous workflow anchors (`accuracy`, `support`, `fluency`, etc.) still resolve on How it works.

## Local review

Check both pages on desktop and a narrow phone-width window. Confirm flow text stays inside its boxes, the two available practice modes and separate unlocks read clearly, and header/footer links wrap. Open technical sections and follow source links. Follow each home feature card to its intended science topic, and check the existing learning/practice pages still work.

Five changed/new TSX files parse. Source checks confirm unique page IDs, section/reference links, all six citations, home-card destinations, shared CSS selectors and workflow criteria. The patch applies to the source baseline, produces the expected files and can be reversed. A full Next.js build and browser visual review were not possible here; complete those locally before pushing.

To undo, stop the local server and run `git apply -R BehaviorLingo-how-it-works-and-science.patch`, then rebuild/restart. No database rollback is required.
