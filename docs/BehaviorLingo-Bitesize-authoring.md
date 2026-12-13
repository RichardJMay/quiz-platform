# Writing a BehaviorLingo Bitesize module

Use this brief with the worked examples in `bitesize/modules/starter.js` and `assessments/starter-v1.json`. The example demonstrates the wiring with two short activities. A finished module needs a fuller teaching sequence and enough independent items for several fresh checks.

## Begin with the learner

Define the performance expected in a novel situation. List the features that determine the answer, likely confusions and prerequisite skills. Give each teaching level a permanent short ID, plain title and observable completion rule. Explain which responses count independently and which receive support.

1. Model the distinction with full support. Show the relevant feature and explain the answer.
2. Contrast closely matched examples and nonexamples. Change one critical feature at a time, then vary irrelevant features such as names and settings.
3. Fade prompts. Give immediate, specific feedback during teaching. After an error, return to a supported contrast and test the distinction again on a fresh example.
4. Interleave earlier skills and assess generalisation. Try both directions, choosing a concept for a scenario and choosing a scenario for a concept.
5. Use a combination challenge only where separately practised skills can genuinely combine in a new performance. A mini-game is optional. Its score never controls exam access.

## Deliverables for the author

- Supply an outline with IDs, titles, criteria, sources and any accessibility considerations. Identify details that still need academic review.
- Create a topic script based on the starter. Write teaching activities using stable IDs. Each may have its own teaching logic, diagrams and games. Keep it usable at a width of 320 pixels and with keyboard controls.
- Provide separate exam practice sets keyed by level ID. Each entry uses a unique ID and a question with stem, options, zero-based answer index and explanation. Placement draws on teaching material only.
- Supply a separate JSON mastery bank. Reserve these scenarios exclusively for independent checks. Each item has a stable ID, integer revision, skill, prompt, optional situation text in sit, instruction, choice IDs in options, answer ID and explanation in why. Every option ID must exist in choices. The server samples one item per skill. Six fresh checks require at least six distinct items for every skill.
- Leave account access, saving, navigation, progress, unlock rules and scoring to the shared framework. Keep Battles and Fluency separate. Never include credentials or the mastery bank in the teaching script.

## How the script works

Use the shared home page or supply a welcome screen. The registry supplies STAGES, NAMES and stageId(i). Define course with welcome, home, introduction, describe, teach and exam as in the starter. Call startStage(i) to enter a level. Call stageEnd() once the teaching criterion is met. This records completion, unlocks the relevant questions and shows the level summary.

Optional hooks include afterLevel(i, notice) for a game that renders the supplied notice, placement and recommendation for starting-level advice, challenge for combining skills, review for bespoke error correction, and references for the topic bibliography. See the end of the Motivating Operations script. Use hub() to show progress. Exam answers last for the current session. Levels, the most recent level and independent check results are account-linked.

## Integration checklist

1. Use a new slug. Copy the starter script into bitesize/modules/SLUG.js and the bank into assessments/SLUG-v1.json. Add artwork to public/bl-bitesize/SLUG.webp. The starter itself stays unlisted.
2. Register the module in src/lib/bitesize.ts with integrated set to true, permanent level IDs, stable versions, prerequisites and the assessment specification. Set physics only if the module uses Matter.js. The current convention is 100% independent accuracy. Set total to the number of distinct skills. Calculate the digest from the project root with the following command, replacing SLUG.

```bash
node -e "const b=require('./assessments/SLUG-v1.json'); console.log(require('node:crypto').createHash('sha256').update(JSON.stringify(b)).digest('hex'))"
```

3. Verify the new topic in development. Check login, small screens, every activity, refresh during a level, replay, unlocking, wrong answers, mastery, restoration and account switching. Include a test using the new topic. The development access policy does not implement subscriptions or enable production launch.
4. Routine practice edits require no database migration. Keep the same IDs when changing wording or order. When adding a level, add its registry entry, teaching activity and exam group together. Check any position-dependent logic in bespoke modules, especially the existing MO games and lesson arrays.
5. Preserve published snapshots and past credit. For a changed assessment, create a new version, review equivalence and decide how to finish outstanding checks before switching. The current server rejects mismatched open attempts. It cannot yet grade an older bank automatically.

## Where shared changes go

Edit bitesize/shared/theme.css for presentation, core.js for navigation and completion, progress.js for the three progress sections and exam practice, mastery.js for independent check screens and shell.html for the page frame. Server scoring is in src/server/bitesize-check.ts. The shared account route is src/app/bitesize/[topic]/launch/route.ts. Only integrated modules inherit these changes.
