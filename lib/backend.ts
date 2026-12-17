import { createClient } from '@aws-amplifygen3/backend-client-js'

let client: ReturnType<typeof createClient> | undefined

export function backend() {
  const url = process.env.AMPLIFY_BACKEND_URL
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  if (!url || !key || url.includes('REPLACE_WITH') || key.includes('REPLACE_WITH')) {
    throw new Error('Amplify backend is not configured. Run `aws amplifygen3 local run` or set the public values in .env.local.')
  }
  client ??= createClient(url, key)
  return client
}
