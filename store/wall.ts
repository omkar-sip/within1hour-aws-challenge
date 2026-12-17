import { create } from 'zustand'
import type { Post } from '@/lib/posts'

export type View = 'wall' | 'create' | 'mine'

type WallState = {
  posts: Post[]
  view: View
  loading: boolean
  error: string | null
  setPosts: (posts: Post[]) => void
  setView: (view: View) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  clear: () => void
}

export const useWall = create<WallState>((set) => ({
  posts: [], view: 'wall', loading: false, error: null,
  setPosts: (posts) => set({ posts }),
  setView: (view) => set({ view, error: null }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  clear: () => set({ posts: [], view: 'wall', loading: false, error: null }),
}))
