// Adapted from the supplied v5 reference. Conditional grid approximation, options only.
// celeration.ts — v5 (options only; joint accuracy-speed update; time scale and speed floor;
//                      headline trend = change over the practised span)

// ---------- types ----------

export interface AttemptRow {
  attempt_id: string;
  learner_id: string;
  quiz_id: string;
  response_mode: string;
  total_questions: number;
  correct_answers: number;
  incorrect_answers: number;
  total_time_minutes: number;
  completed_at: string;          // ISO, UTC
  attempt_purpose?: string | null;
  completed?: boolean | null;
  independent?: boolean | null;
  assistance_used?: boolean | null;
  hint_used_any?: boolean | null;
  fewer_options_used?: boolean | null;
}

type M2 = [[number, number], [number, number]];
type V2 = [number, number];

export type TimeScale =
  | { type: "linear" }
  | { type: "log1p" }
  | { type: "saturating"; k: number };

export interface DisplayBundle {
  modelVersion: string;
  runLabel: "full" | "quick";
  timeZone: string;
  timeScale: TimeScale;
  grid: { n: number; span: number };
  unitPrior: {
    // order: accuracy level, accuracy weekly slope, speed level, speed weekly slope
    mu0: [number, number, number, number];
    Sigma0: number[][];          // 4 x 4
  };
  accuracy: { phi: number; sdQuiz: number; quizOffsets: Record<string, number> };
  speed: {
    floorSecondsPerItem: number;   // 0 = no floor
    tau: number;
    sigmaWithin: number;
    warmup: { type: "none" } | { type: "order"; cap: number };
    betaWarmup: number;
    sdQuiz: number;
    quizOffsets: Record<string, number>;
  };
  quizCorrelation: number;
}

export type TrendWindow =
  | { type: "all" }
  | { type: "exponential"; halfLifeDays: number }
  | { type: "last"; days: number };

export interface EvidenceRules {
  minDays: number;
  minSpanDays: number;
  establishedDays: number;
  establishedSpanDays: number;
  maxIntervalRatio: number;      // upper/lower of the corrects change per week
}

export interface CelerationConfig {
  window: TrendWindow;
  samples: number;
  maxPlotPoints: number;
  evidence: EvidenceRules;
}

export type Interval = [number, number, number];   // [2.5%, median, 97.5%]
export type EvidenceStatus = "insufficient" | "provisional" | "established";

export interface CelerationResult {
  modelVersion: string;
  originDate: string;
  timings: {
    attemptId: string; date: string; dayIndex: number; orderInDay: number;
    correctsPerMinute: number; errorsPerMinute: number; independent: boolean; firstIndependent: boolean;
  }[];
  daily: {
    date: string; dayIndex: number; nTimings: number;
    correctsPerMinute: number;   // day total corrects / day total minutes
    errorsPerMinute: number;     // day total errors / day total minutes
    accuracy: number;
    inTrendWindow: boolean;
  }[];
  trend: { dayIndex: number; corrects: Interval; errors: Interval }[];
  // Headline: change over the practised span in the trend window
  // (first practice day in the window to the last practice day).
  change: {
    fromDate: string;
    toDate: string;
    weeks: number;
    correctsPerMinute: { start: Interval; end: Interval; perWeek: Interval };
    errorsPerMinute: { start: Interval; end: Interval; perWeek: Interval };
    accuracy: { start: Interval; end: Interval; changePoints: Interval };  // proportion; change in percentage points
    itemsPerMinute: { start: Interval; end: Interval; perWeek: Interval };
  } | null;
  atLastPractice: {
    date: string; correctsPerMinute: Interval; errorsPerMinute: Interval; accuracy: Interval;
    shareOfSpeedLimit: Interval | null;   // items/min as a fraction of 60 / floor
  };
  evidence: {
    status: EvidenceStatus; nDays: number; spanDays: number;
    daysSinceLastPractice: number; gridEdgeMass: number; floorExcludedCount: number; quizKnown: boolean;
  };
}

// ---------- eligibility (mirrors scripts 03/08/10) ----------

const KNOWN_INVALID = new Set([
  "157f465a-957c-46bf-b523-0b56134d5118",
  "163bbf23-690b-4530-961d-c1d2edb702b2",
]);

/** Raw fluency records remain visible even when unsupported by the estimator. */
export function isValidTiming(a: AttemptRow): boolean {
  const counts = [a.total_questions, a.correct_answers, a.incorrect_answers];
  return !KNOWN_INVALID.has(a.attempt_id)
    && typeof a.attempt_id === 'string' && typeof a.learner_id === 'string'
    && typeof a.quiz_id === 'string' && !Number.isNaN(Date.parse(a.completed_at))
    && a.response_mode === 'options' && a.completed !== false
    && (a.attempt_purpose == null || a.attempt_purpose === 'fluency_probe' || a.attempt_purpose === 'fluency_practice')
    && counts.every(value => Number.isFinite(value) && Number.isInteger(value))
    && a.total_questions > 0 && a.correct_answers >= 0 && a.incorrect_answers >= 0
    && a.correct_answers + a.incorrect_answers === a.total_questions
    && Number.isFinite(a.total_time_minutes) && a.total_time_minutes > 0 && a.total_time_minutes <= 30;
}

/** Unknown legacy assistance is not retrospectively classified as independent. */
export function isEligible(a: AttemptRow): boolean {
  return isValidTiming(a) && a.completed === true && a.independent === true
    && a.assistance_used === false && a.hint_used_any !== true && a.fewer_options_used !== true
    && (a.attempt_purpose === 'fluency_probe' || a.attempt_purpose === 'fluency_practice');
}

export function rawOptionsTimings(attempts: AttemptRow[], learnerId: string, quizId: string, timeZone = 'Europe/London'): CelerationResult['timings'] {
  const rows = attempts.filter(a => a.learner_id === learnerId && a.quiz_id === quizId && isValidTiming(a))
    .sort((a, b) => Date.parse(a.completed_at) - Date.parse(b.completed_at) || a.attempt_id.localeCompare(b.attempt_id));
  if (!rows.length) return [];
  const origin = localDate(rows[0].completed_at, timeZone);
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  return rows.map(a => {
    const date = localDate(a.completed_at, timeZone);
    const order = counts.get(date) ?? 0; counts.set(date, order + 1);
    const independent = isEligible(a);
    const firstIndependent = independent && !seen.has(date);
    if (independent) seen.add(date);
    return { attemptId: a.attempt_id, date, dayIndex: daysBetween(origin, date), orderInDay: order,
      correctsPerMinute: a.correct_answers / a.total_time_minutes,
      errorsPerMinute: a.incorrect_answers / a.total_time_minutes, independent, firstIndependent };
  });
}

export function validateBundle(B: DisplayBundle, cfg: CelerationConfig): void {
  if (B.runLabel !== 'full' || !B.modelVersion || B.timeScale.type !== 'log1p') throw new Error('Use the full validated log1p bundle.');
  if (cfg.window.type !== 'all') throw new Error('Only the all-history window is enabled in this pilot.');
  if (!Number.isInteger(B.grid.n) || B.grid.n < 21 || B.grid.n > 201 || !(B.grid.span > 0) || !Number.isFinite(B.grid.span)) throw new Error('Invalid grid.');
  if (!Number.isInteger(cfg.samples) || cfg.samples < 100 || cfg.samples > 10000 || !Number.isInteger(cfg.maxPlotPoints) || cfg.maxPlotPoints < 2 || cfg.maxPlotPoints > 200) throw new Error('Invalid computation limits.');
  if (B.unitPrior.mu0.length !== 4 || B.unitPrior.mu0.some(x => !Number.isFinite(x)) || B.unitPrior.Sigma0.length !== 4 || B.unitPrior.Sigma0.some(r => r.length !== 4)) throw new Error('Invalid prior dimensions.');
  const S = B.unitPrior.Sigma0;
  const L = Array.from({length: 4}, () => Array(4).fill(0) as number[]);
  for (let i = 0; i < 4; i++) for (let j = 0; j <= i; j++) {
    if (!Number.isFinite(S[i][j]) || Math.abs(S[i][j] - S[j][i]) > 1e-8) throw new Error('Prior must be finite and symmetric.');
    let v = S[i][j]; for (let k = 0; k < j; k++) v -= L[i][k] * L[j][k];
    if (i === j) { if (!(v > 0)) throw new Error('Prior must be positive definite.'); L[i][j] = Math.sqrt(v); }
    else L[i][j] = v / L[j][j];
  }
  const pos = [B.accuracy.phi, B.speed.tau, B.speed.sigmaWithin];
  if (pos.some(v => !Number.isFinite(v) || v <= 0)) throw new Error('Invalid variances or accuracy concentration.');
  if (!Number.isFinite(B.speed.floorSecondsPerItem) || B.speed.floorSecondsPerItem < 0 || !Number.isFinite(B.speed.betaWarmup) || !Number.isFinite(B.quizCorrelation) || Math.abs(B.quizCorrelation) >= 1) throw new Error('Invalid speed/quiz parameters.');
  if ([B.accuracy.sdQuiz, B.speed.sdQuiz].some(v => !Number.isFinite(v) || v < 0)) throw new Error('Invalid quiz SD.');
  if ([...Object.values(B.accuracy.quizOffsets), ...Object.values(B.speed.quizOffsets)].some(v => !Number.isFinite(v))) throw new Error('Invalid quiz offset.');
  if (B.speed.warmup.type !== 'none' && (B.speed.warmup.type !== 'order' || !Number.isInteger(B.speed.warmup.cap) || B.speed.warmup.cap < 0 || B.speed.warmup.cap > 20)) throw new Error('Invalid timing-order adjustment.');
  const e = cfg.evidence;
  if ([e.minDays, e.minSpanDays, e.establishedDays, e.establishedSpanDays, e.maxIntervalRatio].some(v => !Number.isFinite(v) || v <= 0)) throw new Error('Invalid evidence thresholds.');
  localDate('2026-01-01T12:00:00Z', B.timeZone); // Validate the timezone before computing.
}

// ---------- maths helpers ----------

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012,
  9.9843695780195716e-6, 1.5056327351493116e-7,
];

function lgamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  x -= 1;
  let a = LANCZOS[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += LANCZOS[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

const lbeta = (a: number, b: number) => lgamma(a) + lgamma(b) - lgamma(a + b);
const invlogit = (x: number) => 1 / (1 + Math.exp(-x));
const clampP = (p: number) => Math.min(Math.max(p, 1e-9), 1 - 1e-9);

function inv2(m: M2): M2 {
  const det = m[0][0] * m[1][1] - m[0][1] * m[1][0];
  if (!(det > 1e-15) || !Number.isFinite(det) || !(m[0][0] > 0)) throw new Error("Singular 2x2 matrix");
  return [[m[1][1] / det, -m[0][1] / det], [-m[1][0] / det, m[0][0] / det]];
}
const mul2 = (a: M2, b: M2): M2 => [
  [a[0][0] * b[0][0] + a[0][1] * b[1][0], a[0][0] * b[0][1] + a[0][1] * b[1][1]],
  [a[1][0] * b[0][0] + a[1][1] * b[1][0], a[1][0] * b[0][1] + a[1][1] * b[1][1]],
];
const tr2 = (a: M2): M2 => [[a[0][0], a[1][0]], [a[0][1], a[1][1]]];
const sub2 = (a: M2, b: M2): M2 => [
  [a[0][0] - b[0][0], a[0][1] - b[0][1]], [a[1][0] - b[1][0], a[1][1] - b[1][1]],
];
const mv2 = (a: M2, v: V2): V2 => [a[0][0] * v[0] + a[0][1] * v[1], a[1][0] * v[0] + a[1][1] * v[1]];
const quad2 = (a: M2, v: V2) => v[0] * (a[0][0] * v[0] + a[0][1] * v[1]) + v[1] * (a[1][0] * v[0] + a[1][1] * v[1]);

function cholLower(S: M2): [number, number, number] {   // l00, l10, l11
  const l00 = Math.sqrt(S[0][0]);
  const l10 = S[1][0] / l00;
  const v = S[1][1] - l10 * l10;
  if (!Number.isFinite(l00) || !(l00 > 0) || !Number.isFinite(v) || !(v > 0)) throw new Error("Invalid covariance.");
  const l11 = Math.sqrt(v);
  return [l00, l10, l11];
}

function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-12), u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function interval(v: Float64Array): Interval {
  if (!v.length || Array.from(v).some(x => !Number.isFinite(x))) throw new Error("Non-finite posterior samples.");
  const s = Float64Array.from(v).sort();
  const q = (p: number) => s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))];
  return [q(0.025), q(0.5), q(0.975)];
}

function localDate(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(iso));
  const part = (type: string) => parts.find(p => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function daysBetween(a: string, b: string): number {
  const [ya, ma, da] = a.split("-").map(Number);
  const [yb, mb, db] = b.split("-").map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86_400_000);
}

// Time scale: x = f(weeks), f(0) = 0, f'(0) = 1
function timeF(w: number, ts: TimeScale): number {
  switch (ts.type) {
    case "linear": return w;
    case "log1p": return Math.log1p(w);
    case "saturating": return ts.k * (1 - Math.exp(-w / ts.k));
  }
}
function timeDf(w: number, ts: TimeScale): number {
  switch (ts.type) {
    case "linear": return 1;
    case "log1p": return 1 / (1 + w);
    case "saturating": return Math.exp(-w / ts.k);
  }
}

function windowWeight(w: TrendWindow, ageDays: number): number {
  switch (w.type) {
    case "all": return 1;
    case "exponential": return Math.pow(0.5, ageDays / w.halfLifeDays);
    case "last": return ageDays < w.days ? 1 : 0;
  }
}

// ---------- prior for one learner-quiz unit ----------

function unitPrior(B: DisplayBundle, quizId: string) {
  const mu = [...B.unitPrior.mu0];
  const S = B.unitPrior.Sigma0.map(r => [...r]);
  const oa = B.accuracy.quizOffsets[quizId];
  const os = B.speed.quizOffsets[quizId];
  if (oa === undefined || os === undefined) {
    const sa = B.accuracy.sdQuiz, ss = B.speed.sdQuiz;
    S[0][0] += sa * sa;
    S[2][2] += ss * ss;
    S[0][2] += B.quizCorrelation * sa * ss;
    S[2][0] += B.quizCorrelation * sa * ss;
  } else {
    mu[0] += oa;
    mu[2] += os;
  }
  return { mu, S };
}

// ---------- day table ----------

interface Day {
  date: string; dayIndex: number; x: number; n: number;
  correct: number; incorrect: number; items: number; minutes: number;
  meanLogSpi: number;            // warm-up-adjusted mean log(seconds/item - floor)
}

// ---------- conditional grid posterior ----------
// Numerical grid over accuracy (level, slope). At each grid point the speed (level, slope)
// prior is the conditional normal given accuracy, the speed update is conjugate,
// and the speed marginal likelihood is added analytically.

function jointGrid(days: Day[], disc: number[], B: DisplayBundle, quizId: string) {
  const { mu, S } = unitPrior(B, quizId);
  const muA: V2 = [mu[0], mu[1]];
  const muS0: V2 = [mu[2], mu[3]];
  const SAA: M2 = [[S[0][0], S[0][1]], [S[1][0], S[1][1]]];
  const SSA: M2 = [[S[2][0], S[2][1]], [S[3][0], S[3][1]]];
  const SSS: M2 = [[S[2][2], S[2][3]], [S[3][2], S[3][3]]];
  const K = mul2(SSA, inv2(SAA));
  const P0 = inv2(sub2(SSS, mul2(K, tr2(SSA))));

  const sp = B.speed;
  const P: M2 = [[P0[0][0], P0[0][1]], [P0[1][0], P0[1][1]]];
  const XtWy: V2 = [0, 0];
  let yWy = 0;
  days.forEach((d, i) => {
    const w = disc[i] / (sp.tau ** 2 + sp.sigmaWithin ** 2 / d.n);
    if (!w) return;
    P[0][0] += w; P[0][1] += w * d.x; P[1][0] += w * d.x; P[1][1] += w * d.x * d.x;
    XtWy[0] += w * d.meanLogSpi; XtWy[1] += w * d.x * d.meanLogSpi;
    yWy += w * d.meanLogSpi * d.meanLogSpi;
  });
  const Sp = inv2(P);

  const [l00, l10, l11] = cholLower(SAA);
  const n = B.grid.n, span = B.grid.span, phi = B.accuracy.phi;
  const step = (2 * span) / (n - 1);
  const logp = new Float64Array(n * n);
  let maxLp = -Infinity;

  for (let i = 0; i < n; i++) {
    const z1 = -span + i * step;
    for (let j = 0; j < n; j++) {
      const z2 = -span + j * step;
      const a = muA[0] + l00 * z1;
      const b = muA[1] + l10 * z1 + l11 * z2;

      let llA = 0;
      for (let k = 0; k < days.length; k++) {
        const w = disc[k];
        if (!w) continue;
        const d = days[k];
        const p = clampP(invlogit(a + b * d.x));
        const al = p * phi, be = (1 - p) * phi;
        llA += w * (lbeta(d.correct + al, d.items - d.correct + be) - lbeta(al, be));
      }

      const dA: V2 = [a - muA[0], b - muA[1]];
      const kd = mv2(K, dA);
      const muS: V2 = [muS0[0] + kd[0], muS0[1] + kd[1]];
      const p0m = mv2(P0, muS);
      const m = mv2(Sp, [p0m[0] + XtWy[0], p0m[1] + XtWy[1]]);
      const llS = -0.5 * (yWy + quad2(P0, muS) - quad2(P, m));

      const lp = llA + llS - 0.5 * (z1 * z1 + z2 * z2);
      logp[i * n + j] = lp;
      if (lp > maxLp) maxLp = lp;
    }
  }

  const cum = new Float64Array(n * n);
  let total = 0, edge = 0;
  for (let g = 0; g < n * n; g++) {
    const w = Math.exp(logp[g] - maxLp);
    total += w;
    cum[g] = total;
    const i = Math.floor(g / n), j = g % n;
    if (i === 0 || j === 0 || i === n - 1 || j === n - 1) edge += w;
  }
  return {
    muA, muS0, K, P0, XtWy, Sp, l00, l10, l11, step, span, n, cum, total,
    edgeMass: edge / total,
  };
}

// ---------- main ----------

export function computeCeleration(
  attempts: AttemptRow[],
  learnerId: string,
  quizId: string,
  bundle: DisplayBundle,
  cfg: CelerationConfig,
  seedKey: string,                 // e.g. `${learnerId}|${quizId}|options`
  now: Date = new Date(),
): CelerationResult | null {
  validateBundle(bundle, cfg);
  const tz = bundle.timeZone;
  const sp = bundle.speed;
  const ts = bundle.timeScale;
  const floor = sp.floorSecondsPerItem;
  const cap = sp.warmup.type === "order" ? sp.warmup.cap : 0;

  const rows = attempts
    .filter(a => a.learner_id === learnerId && a.quiz_id === quizId && isEligible(a)
      && (a.total_time_minutes * 60) / a.total_questions > floor)
    .sort((p, q) => Date.parse(p.completed_at) - Date.parse(q.completed_at)
      || p.attempt_id.localeCompare(q.attempt_id));
  if (rows.length === 0) return null;
  const raw = rawOptionsTimings(attempts, learnerId, quizId, tz);
  const floorExcludedCount = attempts.filter(a => a.learner_id === learnerId && a.quiz_id === quizId && isEligible(a) && a.total_time_minutes * 60 / a.total_questions <= floor).length;

  const origin = localDate(rows[0].completed_at, tz);

  // 1. Timings and day accumulation
  const orderCount = new Map<string, number>();
  const acc = new Map<string, Day & { logs: number[] }>();
  const timings: CelerationResult["timings"] = [];

  for (const r of rows) {
    const date = localDate(r.completed_at, tz);
    const order = orderCount.get(date) ?? 0;
    orderCount.set(date, order + 1);
    const dayIndex = daysBetween(origin, date);
    timings.push({
      attemptId: r.attempt_id, date, dayIndex, orderInDay: order,
      correctsPerMinute: r.correct_answers / r.total_time_minutes,
      errorsPerMinute: r.incorrect_answers / r.total_time_minutes, independent: true, firstIndependent: order === 0,
    });
    const logSpi = Math.log((r.total_time_minutes * 60) / r.total_questions - floor)
      - (sp.warmup.type === "order" ? sp.betaWarmup * Math.min(order, cap) : 0);
    const d = acc.get(date) ?? {
      date, dayIndex, x: timeF(dayIndex / 7, ts), n: 0, correct: 0, incorrect: 0,
      items: 0, minutes: 0, meanLogSpi: 0, logs: [],
    };
    d.n += 1;
    d.correct += r.correct_answers;
    d.incorrect += r.incorrect_answers;
    d.items += r.total_questions;
    d.minutes += r.total_time_minutes;
    d.logs.push(logSpi);
    acc.set(date, d);
  }

  const days: Day[] = [...acc.values()]
    .sort((p, q) => p.dayIndex - q.dayIndex)
    .map(d => ({ ...d, meanLogSpi: d.logs.reduce((s, v) => s + v, 0) / d.logs.length }));

  const last = days[days.length - 1];
  const disc = days.map(d => windowWeight(cfg.window, last.dayIndex - d.dayIndex));
  const inWin = days.filter((_, i) => disc[i] > 0);
  const wEnd = last.dayIndex / 7;
  const xEnd = timeF(wEnd, ts);

  if (days.length > 1000) throw new Error("History exceeds the pilot computation limit; raw timings remain available.");

  // 2. Conditional grid approximation
  const g = jointGrid(days, disc, bundle, quizId);
  if (!Number.isFinite(g.total) || !(g.total > 0) || !Number.isFinite(g.edgeMass) || g.edgeMass >= 0.001) throw new Error("Posterior reaches the grid boundary; raw timings remain available.");
  const [s00, s10, s11] = cholLower(g.Sp);

  // 3. Posterior samples
  const rng = mulberry32(fnv1a(seedKey));
  const N = cfg.samples;
  const aA = new Float64Array(N), bA = new Float64Array(N);
  const aS = new Float64Array(N), bS = new Float64Array(N);

  for (let k = 0; k < N; k++) {
    const u = rng() * g.total;
    let lo = 0, hi = g.cum.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (g.cum[mid] < u) lo = mid + 1; else hi = mid; }
    const i = Math.floor(lo / g.n), j = lo % g.n;
    const z1 = -g.span + i * g.step + (rng() - 0.5) * g.step;
    const z2 = -g.span + j * g.step + (rng() - 0.5) * g.step;
    const a = g.muA[0] + g.l00 * z1;
    const b = g.muA[1] + g.l10 * z1 + g.l11 * z2;
    aA[k] = a; bA[k] = b;

    const kd = mv2(g.K, [a - g.muA[0], b - g.muA[1]]);
    const p0m = mv2(g.P0, [g.muS0[0] + kd[0], g.muS0[1] + kd[1]]);
    const m = mv2(g.Sp, [p0m[0] + g.XtWy[0], p0m[1] + g.XtWy[1]]);
    const e1 = gauss(rng), e2 = gauss(rng);
    aS[k] = m[0] + s00 * e1;
    bS[k] = m[1] + s10 * e1 + s11 * e2;
  }

  // seconds per item s = floor + exp(speed linear predictor)
  const ratesAt = (x: number) => {
    const p = new Float64Array(N), c = new Float64Array(N), e = new Float64Array(N);
    const g = new Float64Array(N);   // exp(eta) / s, the share of time above the floor
    for (let k = 0; k < N; k++) {
      const pk = clampP(invlogit(aA[k] + bA[k] * x));
      const ek = Math.exp(aS[k] + bS[k] * x);
      const sk = floor + ek;
      p[k] = pk; c[k] = (60 * pk) / sk; e[k] = (60 * (1 - pk)) / sk; g[k] = ek / sk;
    }
    return { p, c, e, g };
  };

  // 4. Trend bands across the window
  const fromDay = inWin[0].dayIndex, toDay = last.dayIndex;
  const nPts = Math.min(cfg.maxPlotPoints, toDay - fromDay + 1);
  const trend: CelerationResult["trend"] = [];
  for (let t = 0; t < nPts; t++) {
    const dayIndex = nPts === 1 ? toDay : fromDay + ((toDay - fromDay) * t) / (nPts - 1);
    const r = ratesAt(timeF(dayIndex / 7, ts));
    trend.push({ dayIndex, corrects: interval(r.c), errors: interval(r.e) });
  }

  // 5. Change over the practised span (validated against standard chart lines
  //    in simulation), and values at the last practice day.
  const end = ratesAt(xEnd);
  const wStart = inWin[0].dayIndex / 7;
  const dt = wEnd - wStart;
  let change: CelerationResult["change"] = null;
  if (inWin.length >= 2 && dt > 0) {
    const start = ratesAt(timeF(wStart, ts));
    const cc = new Float64Array(N), ce = new Float64Array(N), cs = new Float64Array(N);
    const s0 = new Float64Array(N), s1 = new Float64Array(N), dacc = new Float64Array(N);
    for (let k = 0; k < N; k++) {
      cc[k] = Math.pow(end.c[k] / start.c[k], 1 / dt);
      ce[k] = Math.pow(end.e[k] / start.e[k], 1 / dt);
      // items per minute = (corrects + errors) per minute
      s0[k] = start.c[k] + start.e[k];
      s1[k] = end.c[k] + end.e[k];
      cs[k] = Math.pow(s1[k] / s0[k], 1 / dt);
      dacc[k] = 100 * (end.p[k] - start.p[k]);
    }
    change = {
      fromDate: inWin[0].date,
      toDate: last.date,
      weeks: dt,
      correctsPerMinute: { start: interval(start.c), end: interval(end.c), perWeek: interval(cc) },
      errorsPerMinute: { start: interval(start.e), end: interval(end.e), perWeek: interval(ce) },
      accuracy: { start: interval(start.p), end: interval(end.p), changePoints: interval(dacc) },
      itemsPerMinute: { start: interval(s0), end: interval(s1), perWeek: interval(cs) },
    };
  }

  let shareOfSpeedLimit: Interval | null = null;
  if (floor > 0) {
    const share = new Float64Array(N);
    for (let k = 0; k < N; k++) share[k] = (end.c[k] + end.e[k]) / (60 / floor);
    shareOfSpeedLimit = interval(share);
  }

  // 6. Evidence status
  const nDays = inWin.length;
  const spanDays = inWin[inWin.length - 1].dayIndex - inWin[0].dayIndex;
  const e = cfg.evidence;
  const ratio = change ? change.correctsPerMinute.perWeek[2] / change.correctsPerMinute.perWeek[0] : Infinity;
  const status: EvidenceStatus =
    nDays < e.minDays || spanDays < e.minSpanDays ? "insufficient"
      : nDays < e.establishedDays || spanDays < e.establishedSpanDays
        || ratio > e.maxIntervalRatio ? "provisional"
        : "established";

  return {
    modelVersion: bundle.modelVersion,
    originDate: origin,
    timings: raw,
    daily: days.map((d, i) => ({
      date: d.date, dayIndex: d.dayIndex, nTimings: d.n,
      correctsPerMinute: d.correct / d.minutes,
      errorsPerMinute: d.incorrect / d.minutes,
      accuracy: d.correct / d.items,
      inTrendWindow: disc[i] > 0,
    })),
    trend,
    change,
    atLastPractice: {
      date: last.date,
      correctsPerMinute: interval(end.c),
      errorsPerMinute: interval(end.e),
      accuracy: interval(end.p),
      shareOfSpeedLimit,
    },
    evidence: {
      status, nDays, spanDays,
      daysSinceLastPractice: daysBetween(last.date, localDate(now.toISOString(), tz)),
      gridEdgeMass: g.edgeMass, floorExcludedCount,
      quizKnown: bundle.accuracy.quizOffsets[quizId] !== undefined && bundle.speed.quizOffsets[quizId] !== undefined,
    },
  };
}

export const defaultCelerationConfig: CelerationConfig = {
  window: { type: "all" },          // "since you started this quiz"; or { type: "last", days: 28 }
  samples: 4000,
  maxPlotPoints: 60,
  evidence: {                       // calibrate by simulation
    minDays: 2,
    minSpanDays: 1,
    establishedDays: 6,
    establishedSpanDays: 14,
    maxIntervalRatio: 2,
  },
};
