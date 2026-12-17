export type Post = {
  id: number
  owner_id: string
  body: string
  author_name: string
  created_at: string
}

export function validatePostBody(value: string) {
  const body = value.trim()
  if (!body || body.length > 180 || /[\r\n]/.test(body)) {
    throw new Error('Write one line between 1 and 180 characters.')
  }
  return body
}

export function safeDisplayName(value: string) {
  const name = value.trim().replace(/[\r\n]/g, ' ')
  if (!name || name.length > 50) throw new Error('Display name must be 1 to 50 characters.')
  return name
}

export function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'TF'
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value))
}
