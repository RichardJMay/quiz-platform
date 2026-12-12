I have an diea for the accuracy stage of the programm I need you to assess whether the system below is feasible given the current site, and propose an implementation plan. DO NOT write or change code yet.

# Goal
For one quiz pack (a finite set of terms, typically 10-20), the learner should intially take a baseline test, they would then move through a Bayesian adaptive teaching stage, to an "independent accuracy gate": every term in the pack answered correctly, without help, in standard format, on two different days. As per our current plan passing the gate unlocks the fluency stage (timed practice), which is out of scope for this task apart from setting the pack's stage.

Item format for this task: definition shown, learner selects the matching term (options mode only; typed mode is out of scope).

# Definitions
- Standard format: all of the pack's terms shown as options, no supports, no eliminated options. k_std = number of options shown.
- Supported trial: fewer options (k < k_std) and/or preceded by a study trial.
- Unaided correct: a correct answer on a standard-format trial.
- Don't know: a button learners can press instead of guessing.

# Step 1: Baseline probe
- On first entry to a pack, present every term once in standard format, untimed, random order, with the Don't know button.
- Feedback provided during the probes. Show a summary at the end.
- Each response updates that term's learner state (Step 2). The whole probe is logged as an attempt with purpose = 'baseline'.

# Step 2: Learner model (Bayesian Knowledge Tracing, per learner per term)
Store per learner x term: p_known, n_correct, n_incorrect, last_seen_at, last_error_at, consecutive_errors, confused_with (term ids and counts), unaided_correct_dates (list of local dates), certified (bool), certified_at.

Initial prior p_known_0 comes from the term's difficulty rating (1-5) in the metadata, mapped through config (default 1:0.5, 2:0.4, 3:0.3, 4:0.2, 5:0.1; 0.3 if no rating).

After each response, with G = 1/k (k = options shown on that trial), S = slip, T = learning rate (both from config):
- Correct: p = p*(1-S) / (p*(1-S) + (1-p)*G)
- Incorrect: p = p*S / (p*S + (1-p)*(1-G))
- Don't know: treat as incorrect with G = 0
- Then learning transition: p = p + (1-p)*T
- Study trials (term and definition shown, no response): apply the learning transition only.
Defaults: S = 0.08, T = 0.15 (to be refitted offline later; stored in config).

Note: G = 1/k means correct answers on trials with fewer options count as weaker evidence. This is intentional.

# Step 3: Adaptive teaching sessions
Session building (server side, at session start):
- Candidate targets = uncertified terms. Priority = (1 - p_known) + 0.2 if an error in the last session + 0.2 if the term has a recorded confusion.
- Session length: 12 trials (config). About 70% target terms by priority, 30% certified or high-p terms, oldest last_seen first (config).
- Include at least one standard-format check trial for each target term whose p_known >= 0.8, so certification evidence can accrue.

Within session (client side, following the server's plan):
- First encounter with a term that was missed or answered Don't know at baseline: study trial first, then test.
- After an error: show the correct term and a short contrast ("Not X: ...") using the term's why_not field, if the metadata exists. Re-present the term 2-4 trials later.
- After 2 consecutive errors on the same term: next trial for that term uses k = 3 options with low-similarity distractors (from term_confusables, if available; otherwise random), then return to standard format after a correct answer.
- Distractors in non-standard trials: prefer low-similarity confusables early, high-similarity ones once p_known > 0.6.

Session end (server side):
- Client submits all responses in one batch (autosave periodically). The server validates input, re-scores every response against the answer key, stores item-level rows, and updates learner-term state in order. The browser is never trusted for scoring.

# Step 4: Term certification
A term is certified when all of the following hold:
- p_known >= 0.95
- Unaided correct answers (standard format) on at least 2 different local calendar dates
- The most recent standard-format response to that term was correct
A certified term answered incorrectly in standard format loses certification.

# Step 5: The independent accuracy gate
- When every term in the pack is certified, the pack passes the accuracy gate: set the learner's pack stage to 'fluency', record the gate event with a timestamp, and show the learner a clear success message.
- Until then, the learner sees progress as "N of M terms mastered", plus a Continue button that starts the next session.

# Data required (item level, immutable)
For every trial: attempt_id, user_id, pack_id, term_id, trial_type ('baseline' | 'study' | 'teach' | 'check'), options_shown (term ids), options_count, is_standard_format, response (selected term id or 'dont_know'), is_correct, latency_ms, answered_at, plus p_known before and after the update (for auditing the model). Store all thresholds and parameters in a config table so they can change without a release.

# Edge cases to handle
Abandoned sessions (keep answered trials; resume or restart), multiple sessions in one day, multiple devices, very small packs, terms with no metadata, dates in the learner's own time zone, and a learner re-entering a pack after a long gap.

# Security
RLS on all learner tables (learners access only their own rows); all state updates in server code with schema validation; no service-role key in the browser; answer keys not exposed before a response is submitted, unless you judge client-side feedback necessary for responsiveness, in which case explain the trade-off.

# What I need from you (no code yet)
1. Feasibility: can this run on the current setup (Next.js, Vercel, Supabase)? Identify any technical blockers.
2. Current state: which parts of the codebase and database can be reused, and what is missing (e.g. item-level logging, per-term learner state, config table, term metadata such as difficulty, confusables and why_not).
3. Dependencies: what must exist first (data model changes, migrations, metadata import). State whether this should be built on new tables rather than the existing quiz/attempt tables.
4. Implementation plan: small, testable steps in order, with the migrations, server functions and UI changes each step needs.
5. Testing: how you would verify the BKT updates, certification and gate logic, ideally including automated tests with simulated learners.
6. Risks and anything in this specification that is unclear, contradictory or would not work well in practice, with suggested changes.
7. A rough estimate of effort for each step.