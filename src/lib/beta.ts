// Reopen registration by setting NEXT_PUBLIC_BETA_MODE=false and rebuilding.
// Supabase Auth's public signup setting must be changed independently.
export const betaMode = process.env.NEXT_PUBLIC_BETA_MODE !== 'false'
export const inviteLabel = betaMode ? 'Join the beta waitlist' : 'Create an account'
