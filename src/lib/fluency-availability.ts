export const marginalDifferencesEnabled = true
export function blockedPractice(stages: string[]) {
  return !marginalDifferencesEnabled && stages.some(stage => stage.trim().toLowerCase() === 'concept')
}

// Independent of Marginal Differences. The current screens are the default.
export const legacyQuizScreensEnabled = false
