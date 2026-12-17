import { createClient } from '@aws-amplifygen3/backend-client-js'
import { createHash, randomUUID } from 'node:crypto'
import { createPresignedPost } from '@aws-sdk/s3-presigned-post'
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { safeDisplayName, validatePostBody } from '@/lib/posts'

export const runtime = 'nodejs'

const MAX_IMAGE_BYTES = 4 * 1024 * 1024

function imageType(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)) return 'image/png'
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp'
  if (bytes.length >= 6 && ['GIF87a', 'GIF89a'].includes(String.fromCharCode(...bytes.slice(0, 6)))) return 'image/gif'
  return null
}

function context(request: Request) {
  const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1]
  const url = process.env.AMPLIFY_BACKEND_URL
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  const bucket = process.env.BUCKET_NAME
  const region = process.env.BUCKET_REGION
  if (!token) return { error: Response.json({ error: 'Sign in first.' }, { status: 401 }) }
  if (!url || !key || !bucket || !region) return { error: Response.json({ error: 'Image storage is unavailable.' }, { status: 503 }) }
  return { client: createClient(url, key, { webTokenProvider: () => token }), s3: new S3Client({ region }), bucket, token }
}

async function directUpload(request: Request, auth: Extract<ReturnType<typeof context>, { token: string }>) {
  const { client, s3, bucket, token } = auth
  const payload = await request.json().catch(() => null)
  if (!payload || !['prepare', 'publish'].includes(payload.action)) {
    return Response.json({ error: 'Invalid upload request.' }, { status: 400 })
  }
  // This read requires the authenticated database role and verifies the bearer before signing.
  const access = await client.from('posts').select('id').limit(0)
  if (access.error) return Response.json({ error: 'Could not verify your session. Sign in again.' }, { status: 401 })
  const prefix = 'pending/' + createHash('sha256').update(token).digest('hex') + '/'
  if (payload.action === 'prepare') {
    const id = randomUUID()
    const form = await createPresignedPost(s3, {
      Bucket: bucket, Key: prefix + id, Expires: 300,
      Conditions: [['content-length-range', 1, MAX_IMAGE_BYTES]],
    })
    return Response.json({ ...form, id }, { headers: { 'Cache-Control': 'no-store' } })
  }
  if (typeof payload.id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(payload.id)) {
    return Response.json({ error: 'Invalid upload ID.' }, { status: 400 })
  }
  let body: string
  let authorName: string
  try {
    body = validatePostBody(String(payload.body ?? ''), true)
    authorName = safeDisplayName(String(payload.authorName ?? ''))
  } catch {
    return Response.json({ error: 'Check your caption and display name.' }, { status: 400 })
  }
  const pending = { Bucket: bucket, Key: prefix + payload.id }
  const object = await s3.send(new GetObjectCommand(pending))
  if (!object.Body || !object.ContentLength || object.ContentLength > MAX_IMAGE_BYTES) {
    return Response.json({ error: 'Choose an image up to 4 MB.' }, { status: 400 })
  }
  const bytes = await object.Body.transformToByteArray()
  const contentType = imageType(bytes)
  if (!contentType) return Response.json({ error: 'Use a JPEG, PNG, WebP, or GIF image.' }, { status: 400 })
  const imageKey = 'posts/' + randomUUID()
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: imageKey, Body: bytes, ContentType: contentType }))
  const result = await client.from('posts').insert({ body, author_name: authorName, image_key: imageKey, image_content_type: contentType }).select('id').single()
  if (result.error) {
    // A transport failure can arrive after a committed insert. Only roll back definitive rejections.
    if (result.status >= 400 && result.status < 500) {
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: imageKey }))
    }
    return Response.json({ error: 'Could not save the post. Refresh the wall before retrying.' }, { status: result.status === 401 ? 401 : 502 })
  }
  await s3.send(new DeleteObjectCommand(pending)).catch(() => undefined)
  return Response.json({ id: result.data.id }, { status: 201 })
}

function postId(request: Request) {
  const id = new URL(request.url).searchParams.get('id') ?? ''
  return /^[1-9]\d*$/.test(id) ? Number(id) : null
}

export async function POST(request: Request) {
  const auth = context(request)
  if (auth.error) return auth.error
  if (request.headers.get('content-type')?.startsWith('application/json')) {
    try { return await directUpload(request, auth) }
    catch { return Response.json({ error: 'Image storage could not complete the upload. Please retry.' }, { status: 502 }) }
  }
  const { client, s3, bucket } = auth
  try {
    const form = await request.formData()
    const image = form.get('image')
    if (!(image instanceof File) || image.size === 0 || image.size > MAX_IMAGE_BYTES) {
      return Response.json({ error: 'Choose an image up to 4 MB.' }, { status: 400 })
    }
    const bytes = new Uint8Array(await image.arrayBuffer())
    const contentType = imageType(bytes)
    if (!contentType) return Response.json({ error: 'Use a JPEG, PNG, WebP, or GIF image.' }, { status: 400 })
    const body = validatePostBody(String(form.get('body') ?? ''), true)
    const authorName = safeDisplayName(String(form.get('authorName') ?? ''))
    const imageKey = `posts/${crypto.randomUUID()}`
    const { data: post, error } = await client.from('posts')
      .insert({ body, author_name: authorName, image_key: imageKey, image_content_type: contentType })
      .select('id').single()
    if (error || !post) return Response.json({ error: 'Could not publish your post. Please sign in again and retry.' }, { status: 403 })
    try {
      await s3!.send(new PutObjectCommand({ Bucket: bucket, Key: imageKey, Body: bytes, ContentType: contentType }))
    } catch {
      await client.from('posts').delete().eq('id', post.id)
      return Response.json({ error: 'Image upload failed. Please retry.' }, { status: 502 })
    }
    return Response.json({ id: post.id }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not upload image.'
    return Response.json({ error: message }, { status: 400 })
  }
}

export async function GET(request: Request) {
  const auth = context(request)
  if (auth.error) return auth.error
  const id = postId(request)
  if (!id) return Response.json({ error: 'Invalid post.' }, { status: 400 })
  const { client, s3, bucket } = auth
  const { data: post, error } = await client.from('posts').select('image_key, image_content_type').eq('id', id).single()
  if (error || !post?.image_key || !post.image_content_type || !post.image_key.startsWith('posts/')) {
    return Response.json({ error: 'Image not found.' }, { status: 404 })
  }
  try {
    const object = await s3!.send(new GetObjectCommand({ Bucket: bucket, Key: post.image_key }))
    if (!object.Body) return Response.json({ error: 'Image not found.' }, { status: 404 })
    const bytes = await object.Body.transformToByteArray()
    return new Response(new Uint8Array(bytes).buffer as ArrayBuffer, {
      headers: { 'Content-Type': post.image_content_type, 'Cache-Control': 'private, max-age=60', 'X-Content-Type-Options': 'nosniff' },
    })
  } catch {
    return Response.json({ error: 'Image not found.' }, { status: 404 })
  }
}

export async function DELETE(request: Request) {
  const auth = context(request)
  if (auth.error) return auth.error
  const id = postId(request)
  if (!id) return Response.json({ error: 'Invalid post.' }, { status: 400 })
  const { client, s3, bucket } = auth
  const { data: post, error } = await client.from('posts').select('image_key').eq('id', id).single()
  if (error || !post?.image_key) return Response.json({ error: 'Post not found.' }, { status: 404 })
  const { data: deleted, error: deleteError } = await client.from('posts').delete().eq('id', id).select('id')
  if (deleteError || deleted?.length !== 1) return Response.json({ error: 'You cannot delete this post.' }, { status: 403 })
  try { await s3!.send(new DeleteObjectCommand({ Bucket: bucket, Key: post.image_key })) }
  catch { /* The post is already deleted; storage cleanup can be retried separately. */ }
  return Response.json({ ok: true })
}
