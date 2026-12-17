'use client'

import { useEffect, useState } from 'react'
import { getAuthToken } from '@/lib/client-auth'
import type { Post } from '@/lib/posts'

export function PostImage({ post }: { post: Post }) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!post.image_key) return
    let active = true
    let objectUrl: string | null = null
    async function load() {
      try {
        const token = await getAuthToken()
        const response = await fetch(`/api/images?id=${post.id}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
        if (!response.ok) throw new Error('Image unavailable')
        objectUrl = URL.createObjectURL(await response.blob())
        if (active) setUrl(objectUrl)
        else URL.revokeObjectURL(objectUrl)
      } catch { if (active) setError(true) }
    }
    void load()
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [post.id, post.image_key])

  if (!post.image_key) return null
  if (error) return <div className="post-image-fallback">Image could not be loaded.</div>
  if (!url) return <div className="post-image-fallback">Loading image…</div>
  return <img className="post-image" src={url} alt={post.body ? `Image for: ${post.body}` : `Image shared by ${post.author_name}`} />
}
