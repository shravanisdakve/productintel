import { createClient } from '@blinkdotnew/sdk'

export const blink = createClient({
  projectId: process.env.NEXT_PUBLIC_BLINK_PROJECT_ID || 'productint-mvp-rlhu961l',
  publishableKey: process.env.NEXT_PUBLIC_BLINK_PUBLISHABLE_KEY || 'blnk_pk_RM1zdcNLNg3Yzm-3WomgCOChnTjduedK',
  authRequired: false,
  auth: { mode: 'managed' },
})
