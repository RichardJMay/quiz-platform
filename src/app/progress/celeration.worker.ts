import bundleJson from './celeration-display-bundle.json'
import { computeCeleration, defaultCelerationConfig, type AttemptRow, type DisplayBundle } from './celeration-model'

// All work is local to the browser. No attempts are sent to another service.
const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<{ key: string; attempts: AttemptRow[]; learnerId: string; quizId: string }>) => void) | null
  postMessage: (message: unknown) => void
}

scope.onmessage = event => {
  const { key, attempts, learnerId, quizId } = event.data
  try {
    const result = computeCeleration(attempts, learnerId, quizId, bundleJson as unknown as DisplayBundle,
      defaultCelerationConfig, `${learnerId}|${quizId}|options`)
    scope.postMessage({ key, result })
  } catch {
    // Raw records remain visible if a bundle, grid or computation check fails.
    scope.postMessage({ key, error: true })
  }
}
