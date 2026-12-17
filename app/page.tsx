'use client'

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { backend } from '@/lib/backend'
import { getAuthToken } from '@/lib/client-auth'
import { formatDate, initials, safeDisplayName, validatePostBody, type Post } from '@/lib/posts'
import { useWall, type View } from '@/store/wall'
import { PostImage } from '@/components/PostImage'

type WallUser = { id: string; name: string }

function errorText(error: unknown) {
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error && 'message' in error) return String(error.message)
  if (typeof error === 'object' && error && 'code' in error) return String(error.code)
  return 'Something went wrong. Please try again.'
}

function Icon({ name, size = 20 }: { name: 'grid' | 'plus' | 'user' | 'arrow' | 'spark' | 'logout' | 'edit' | 'trash' | 'refresh'; size?: number }) {
  const paths: Record<typeof name, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6"/></>,
    spark: <><path d="m12 3 1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3Z"/><path d="m19 18 .5 1.5L21 20l-1.5.5L19 22l-.5-1.5L17 20l1.5-.5L19 18Z"/></>,
    logout: <><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5"/><path d="M13 8l4 4-4 4m4-4H8"/></>,
    edit: <><path d="m4 17-.5 3.5L7 20l11-11-3-3L4 17Z"/><path d="m13 8 3 3"/></>,
    trash: <><path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v5m4-5v5"/></>,
    refresh: <><path d="M20 11a8 8 0 1 0-2.3 6.7"/><path d="M20 4v7h-7"/></>,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

function Brand() {
  return <div className="brand"><span className="brand-mark"><Icon name="spark" size={21}/></span><span>techfest<span className="brand-accent">.</span><strong>wall</strong></span></div>
}

function AuthScreen({ onReady }: { onReady: (user: WallUser) => void }) {
  const [mode, setMode] = useState<'signup' | 'signin'>('signup')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setBusy(true)
    try {
      const auth = backend().auth
      const result = mode === 'signup'
        ? await auth.signUp.email({ email: email.trim(), password, name: safeDisplayName(name) })
        : await auth.signIn.email({ email: email.trim(), password })
      if (result.error) throw result.error
      const sessionResult = await auth.getSession()
      if (sessionResult.error) throw sessionResult.error
      const session = sessionResult.data.session
      if (!session) {
        setMessage('Account created. Check your email if verification is required, then sign in.')
        setMode('signin')
        return
      }
      const sessionUser = session.user as { id: string; name?: string | null }
      onReady({ id: sessionUser.id, name: sessionUser.name?.trim() || (mode === 'signup' ? name.trim() : 'Attendee') })
    } catch (error) {
      setMessage(errorText(error))
    } finally {
      setBusy(false)
    }
  }

  return <main className="auth-page">
    <div className="auth-top"><Brand/><span className="edition">TECHFEST 2026</span></div>
    <div className="auth-layout">
      <section className="auth-story"><div className="eyebrow"><span className="eyebrow-dot"/> THE COMMUNITY WALL</div><h1>Built something<br/><em>worth sharing?</em></h1><p>A little space for big ideas. Tell everyone what you made, and discover what everyone else is building.</p><div className="story-footer"><span>01 / 01</span><span>IDEAS LOOK BETTER TOGETHER <Icon name="arrow" size={16}/></span></div></section>
      <section className="auth-card" aria-label="Account"><div className="auth-card-head"><span className="card-kicker">JOIN THE CONVERSATION</span><h2>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h2><p>{mode === 'signup' ? 'One account. A wall full of what’s next.' : 'Sign in to see what everyone has built.'}</p></div><form onSubmit={submit}>
        {mode === 'signup' && <label>Display name<input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="What should we call you?" maxLength={50} required/></label>}
        <label>Email address<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required/></label>
        <label>Password<input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" minLength={mode === 'signup' ? 8 : undefined} required/></label>
        {message && <p className="form-message" role="alert">{message}</p>}
        <button className="primary-button auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Join the wall' : 'Sign in'} <Icon name="arrow" size={18}/></button>
      </form><div className="auth-switch">{mode === 'signup' ? 'Already part of the wall?' : 'New around here?'} <button type="button" onClick={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setMessage('') }}>{mode === 'signup' ? 'Sign in' : 'Create an account'}</button></div></section>
    </div>
    <div className="auth-bottom"><span>MADE FOR THE MAKERS</span><span>TECHFEST SWAG WALL © 2026</span></div>
  </main>
}

function Composer({ user, onPublish }: { user: WallUser; onPublish: () => Promise<void> }) {
  const [body, setBody] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const previewUrl = useMemo(() => image ? URL.createObjectURL(image) : null, [image])
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])

  function chooseImage(file: File | undefined) {
    setError('')
    if (!file) { setImage(null); return }
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) || file.size > 4 * 1024 * 1024 || file.size === 0) {
      setImage(null)
      setError('Choose a JPEG, PNG, WebP, or GIF image up to 4 MB.')
      return
    }
    setImage(file)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const clean = validatePostBody(body, !!image)
      if (image) {
        const token = await getAuthToken()
        const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
        const preparedResponse = await fetch('/api/images', { method: 'POST', headers, body: JSON.stringify({ action: 'prepare' }) })
        const prepared = await preparedResponse.json().catch(() => ({}))
        if (!preparedResponse.ok) throw new Error(prepared.error || 'Could not prepare image upload.')
        const upload = new FormData()
        for (const [key, value] of Object.entries(prepared.fields as Record<string, string>)) upload.append(key, value)
        upload.append('file', image)
        const uploaded = await fetch(prepared.url, { method: 'POST', body: upload })
        if (!uploaded.ok) throw new Error('Image storage rejected this file. Choose an image up to 4 MB and retry.')
        const publishedResponse = await fetch('/api/images', { method: 'POST', headers, body: JSON.stringify({ action: 'publish', id: prepared.id, body: clean, authorName: safeDisplayName(user.name) }) })
        const published = await publishedResponse.json().catch(() => ({}))
        if (!publishedResponse.ok) throw new Error(published.error || 'Could not publish image post.')
      } else {
        const { error: insertError } = await backend().from('posts').insert({ body: clean, author_name: safeDisplayName(user.name) })
        if (insertError) throw insertError
      }
      setBody('')
      setImage(null)
      await onPublish()
    } catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }
  return <form className="composer-card" onSubmit={submit}>
    <div className="composer-head"><span className="avatar own-avatar">{initials(user.name)}</span><div><strong>What did you build?</strong><p>Share a photo, a line about your work, or both.</p></div></div>
    <textarea aria-label="Describe what you built" value={body} onChange={(e) => setBody(e.target.value)} placeholder="I built a…" maxLength={180} rows={3} required={!image}/>
    <div className="image-attach-row"><label className="image-attach"><span aria-hidden="true">▧</span> Add an image<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => { chooseImage(event.target.files?.[0]); event.target.value = '' }} disabled={busy}/></label><span>JPEG, PNG, WebP or GIF · up to 4 MB</span></div>
    {previewUrl && <div className="image-preview"><img src={previewUrl} alt="Selected image preview"/><button type="button" onClick={() => setImage(null)} disabled={busy} aria-label="Remove selected image">Remove image</button></div>}
    <div className="composer-bottom"><span>{body.length} / 180 characters · one line</span><button className="primary-button" disabled={busy || (!body.trim() && !image)}>{busy ? 'Publishing…' : 'Publish post'} <Icon name="arrow" size={17}/></button></div>
    {error && <p className="form-message" role="alert">{error}</p>}
  </form>
}

function PostCard({ post, mine, onChanged }: { post: Post; mine: boolean; onChanged: () => Promise<unknown> }) {
  const [editing, setEditing] = useState(false)
  const [body, setBody] = useState(post.body)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const { error: updateError } = await backend().from('posts').update({ body: validatePostBody(body, !!post.image_key) }).eq('id', post.id)
      if (updateError) throw updateError
      await onChanged(); setEditing(false)
    } catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }
  async function remove() {
    if (!window.confirm('Delete this post? This cannot be undone.')) return
    setBusy(true); setError('')
    try {
      if (post.image_key) {
        const token = await getAuthToken()
        const response = await fetch(`/api/images?id=${post.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
        if (!response.ok) {
          const result = await response.json().catch(() => ({}))
          throw new Error(result.error || 'Could not delete post.')
        }
      } else {
        const { error: deleteError } = await backend().from('posts').delete().eq('id', post.id)
        if (deleteError) throw deleteError
      }
      await onChanged()
    } catch (cause) { setError(errorText(cause)); setBusy(false) }
  }
  return <article className={`post-card ${post.image_key ? "image-post" : "note-post"}`}><div className="post-author"><span className="avatar">{initials(post.author_name)}</span><div><strong>{post.author_name}</strong><span>{formatDate(post.created_at)}</span></div>{mine && <span className="you-tag">YOU</span>}</div>{editing ? <form className="edit-form" onSubmit={save}><textarea aria-label="Edit post" value={body} onChange={(e) => setBody(e.target.value)} maxLength={180} rows={2} required={!post.image_key}/><div className="edit-actions"><span>{body.length} / 180</span><button type="button" className="quiet-button" onClick={() => { setEditing(false); setBody(post.body); setError('') }}>Cancel</button><button className="small-primary" disabled={busy}>Save changes</button></div></form> : <>{post.body && <p className="post-body">{post.body}</p>}<PostImage post={post}/></>}{mine && !editing && <div className="post-actions"><button type="button" onClick={() => setEditing(true)} disabled={busy}><Icon name="edit" size={15}/> Edit</button><button type="button" onClick={remove} disabled={busy}><Icon name="trash" size={15}/> Delete</button></div>}{error && <p className="form-message" role="alert">{error}</p>}</article>
}

const navItems: { id: View; label: string; icon: 'grid' | 'plus' | 'user' }[] = [
  { id: 'wall', label: 'Wall', icon: 'grid' }, { id: 'create', label: 'Create', icon: 'plus' }, { id: 'mine', label: 'My Posts', icon: 'user' },
]

type FeedFilter = 'wall' | 'pics' | 'notes'

function FeedFilters({ active, onChange }: { active: FeedFilter; onChange: (filter: FeedFilter) => void }) {
  const filters: { id: FeedFilter; label: string }[] = [
    { id: 'wall', label: 'Wall' },
    { id: 'pics', label: 'Pics' },
    { id: 'notes', label: 'Notes' },
  ]
  return <nav className="feed-filters" aria-label="Filter posts">
    {filters.map((filter) => <button key={filter.id} type="button" className={active === filter.id ? 'active' : ''} aria-pressed={active === filter.id} onClick={() => onChange(filter.id)}>{filter.label}</button>)}
  </nav>
}

export default function Home() {
  const [user, setUser] = useState<WallUser | null>(null)
  const [checking, setChecking] = useState(true)
  const [signingOut, setSigningOut] = useState(false)
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('wall')
  const { posts, view, loading, error, setPosts, setView, setLoading, setError, clear } = useWall()

  const loadPosts = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const { data, error: queryError } = await backend().from('posts').select('id, owner_id, body, author_name, created_at, image_key, image_content_type').order('created_at', { ascending: false }).order('id', { ascending: false })
      if (queryError) throw queryError
      setPosts((data ?? []) as Post[])
      return true
    } catch (cause) { setError(errorText(cause)); return false }
    finally { setLoading(false) }
  }, [setError, setLoading, setPosts])

  useEffect(() => {
    let active = true
    async function restore() {
      try {
        const { data, error: sessionError } = await backend().auth.getSession()
        if (sessionError) throw sessionError
        if (active && data.session) {
          const sessionUser = data.session.user as { id: string; name?: string | null }
          setUser({ id: sessionUser.id, name: sessionUser.name?.trim() || 'Attendee' })
        }
      } catch (cause) { if (active) setError(errorText(cause)) }
      finally { if (active) setChecking(false) }
    }
    restore()
    return () => { active = false }
  }, [setError])

  useEffect(() => { if (user) void loadPosts() }, [user, loadPosts])

  async function signOut() {
    setSigningOut(true); setError(null)
    try {
      const { error: signOutError } = await backend().auth.signOut()
      if (signOutError) throw signOutError
      clear(); setUser(null)
    } catch (cause) { setError(errorText(cause)) }
    finally { setSigningOut(false) }
  }

  if (checking) return <div className="splash"><Brand/><p>Opening the wall…</p></div>
  if (!user) return <><AuthScreen onReady={setUser}/>{error && <div className="global-error" role="alert">{error}</div>}</>

  const visiblePosts = view === 'mine' ? posts.filter((post) => post.owner_id === user.id) : posts.filter((post) => feedFilter === 'wall' || (feedFilter === 'pics' ? !!post.image_key : !post.image_key))
  const heading = view === 'mine' ? 'Your creations.' : view === 'create' ? 'Share your build.' : 'The wall.'
  const subtitle = view === 'mine' ? 'Everything you’ve shared with the community.' : view === 'create' ? 'Give your idea a place on the wall.' : 'The best things start with someone making something.'

  return <div className="app-shell"><aside className="sidebar"><Brand/><div className="side-caption">YOUR SPACE</div><nav aria-label="Main navigation">{navItems.map((item) => <button key={item.id} className={view === item.id ? 'nav-link active' : 'nav-link'} onClick={() => setView(item.id)}><Icon name={item.icon} size={19}/><span>{item.label}</span>{item.id === 'mine' && <span className="nav-count">{posts.filter((post) => post.owner_id === user.id).length}</span>}</button>)}</nav><div className="sidebar-footer"><div className="user-row"><span className="avatar own-avatar">{initials(user.name)}</span><div><strong>{user.name}</strong><span>Techfest maker</span></div></div><button className="signout-button" onClick={signOut} disabled={signingOut}><Icon name="logout" size={17}/> Sign out</button></div></aside>
    <main className="main-column"><header className="mobile-header"><Brand/><button className="mobile-signout" onClick={signOut} disabled={signingOut} aria-label="Sign out"><Icon name="logout" size={20}/></button></header><div className="content"><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> THE TECHFEST COMMUNITY</div><h1>{heading}</h1><p>{subtitle}</p></div><span className="heading-mark"><Icon name="spark" size={24}/></span></div>
      {error && <div className="notice error-notice" role="alert">{error}<button onClick={loadPosts}>Retry</button></div>}
      {view === 'create' ? <><Composer user={user} onPublish={async () => { if (await loadPosts()) { setFeedFilter('wall'); setView('wall') } else throw new Error('Post published, but the wall could not refresh. Please retry Refresh.') }}/><div className="tip-card"><span className="tip-icon"><Icon name="spark" size={18}/></span><div><strong>Keep it simple.</strong><p>Add a photo of your build, a short caption, or both.</p></div></div></> : <>{view === "wall" && <FeedFilters active={feedFilter} onChange={setFeedFilter}/>}<div className="feed-toolbar"><div><span className="live-dot"/><strong>{view === 'mine' ? 'YOUR POSTS' : 'LATEST POSTS'}</strong><span className="post-total">{visiblePosts.length}</span></div><button type="button" onClick={loadPosts} disabled={loading}><Icon name="refresh" size={16}/> Refresh</button></div>{loading && posts.length === 0 ? <div className="empty-state"><span className="empty-symbol">✳</span><h2>Loading the wall…</h2></div> : visiblePosts.length === 0 ? <div className="empty-state"><span className="empty-symbol">✳</span><h2>{view === 'mine' ? 'Nothing here yet.' : 'Be the first to post.'}</h2><p>{view === 'mine' ? 'Your next build deserves a spot here.' : 'The wall is ready for its first big idea.'}</p><button className="small-primary" onClick={() => setView('create')}>Create a post <Icon name="arrow" size={16}/></button></div> : <div className="post-list">{visiblePosts.map((post) => <PostCard key={post.id} post={post} mine={post.owner_id === user.id} onChanged={loadPosts}/>)}</div>}</>}
      <footer className="content-footer">MADE FOR THE MAKERS · TECHFEST 2026</footer></div></main>
    <nav className="bottom-nav" aria-label="Mobile navigation">{navItems.map((item) => <button key={item.id} className={view === item.id ? 'active' : ''} onClick={() => setView(item.id)}><Icon name={item.icon} size={21}/><span>{item.label}</span></button>)}</nav></div>
}
