import { backend } from '@/lib/backend'

export async function getAuthToken() {
  const { data, error } = await backend().auth.getSession()
  if (error) throw error
  if (!data.session?.access_token) throw new Error('Please sign in again to continue.')
  return data.session.access_token
}
