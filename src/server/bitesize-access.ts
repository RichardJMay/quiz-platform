// Keep the integrated lesson off production, even if a preview setting is copied.
export function integratedLessonsEnabled() {
  return process.env.NODE_ENV === 'development' ||
    (process.env.VERCEL_ENV === 'preview' &&
     process.env.VERCEL_GIT_COMMIT_REF === 'behaviorlingo-phone-test')
}
