# Techfest Swag Wall

A mobile-first social wall for Techfest attendees. People sign up with email and password, share a one-line description, an image, or both, read the shared feed, and manage their own posts. The backend uses AWS Amplify Gen 3 managed Auth, PostgreSQL, and Data API, plus a private S3 bucket for images.

## Status

- **Live preview:** https://preview-azh7--techfest-swag-wall-p5adb6.amplify.app
- The latest preview deployment succeeded in `ap-southeast-2`, with both migrations applied, backend ready, and site HTTP 200. The wall now has a responsive photo and note grid, with Wall, Pics, and Notes filters.
- TypeScript and the Next.js production build pass. A live two-account test confirmed image upload/read/delete and that a second account's direct update/delete requests leave the owner's post unchanged. The disposable post and accounts were removed.
- Local backend and Amplify's security lint remain unverified because Docker is unreachable. See [TODO.md](TODO.md) for exact progress.

## Requirements

- Node.js 22.12+ and npm 10+ (Amplify's current minimum; the PRD asks for Node 24+).
- Current AWS CLI v2 with `aws amplifygen3`.
- Docker Desktop or Finch for the local backend.
- An AWS account with Amplify permissions and a configured CLI profile to deploy.

## Run locally

1. Run `npm ci`.
2. Start Docker or Finch and confirm `docker info` (or `finch info`) succeeds.
3. Run `aws amplifygen3 help` to confirm the CLI supports Gen 3.
4. From this folder, run `aws amplifygen3 local run`. It starts the managed local backend, applies migrations, injects the public backend URL/key, and starts Next.js at `http://localhost:3000`.

The SQL migrations are in `migrations/20261217085136_create_posts.sql` and `migrations/20261217092847_add_post_images.sql`. If they are not applied automatically, use `aws amplifygen3 local migration apply` and then `aws amplifygen3 local migration list`.

The values in [.env.example](.env.example) are **placeholders**. Copy it to `.env.local` and replace the public backend URL/key only when running Next.js directly against an existing backend. Amplify injects them during local backend runs and deployments. Image routes additionally need the server-only bucket name/Region and an AWS CLI profile with bucket access for manual local runs. Amplify injects the bucket values in preview after its S3 integration is connected. Never put admin/service keys in browser environment values.

## Checks

```sh
npm run typecheck
npm run build
```

Manual local and live checks, using two separate accounts A and B:

1. Sign up both accounts and sign in as A. Publish a text or image post; check B sees it in the wall, with A's display name and no email address.
2. As A, edit and delete A's post. Confirm the feed updates and reload preserves the session and remaining posts.
3. As B, confirm A's post has no edit/delete controls. Send direct authenticated SDK requests from B to update and delete A's post; refresh as A and verify the row remains unchanged even when the SDK reports zero affected rows rather than an error.
4. Confirm B can manage B's own posts; anonymous writes fail; blank, over-180-character, and multiline values fail at the database; logout clears the wall.
5. Check mobile navigation, empty/loading/error states, and the deployed URL after deployment.

The live image test passed: A uploaded a PNG, B read the post and image, B's direct authenticated update/delete attempts left A's post unchanged, and A deleted the post. Other manual UX checks above remain pending.

## Deploy

The `techfest` AWS CLI profile uses `ap-southeast-2`. To update the preview, run `aws amplifygen3 deploy --env preview --profile techfest --region ap-southeast-2` from this folder. The `amplify.jsonc` build uses the official Next.js adapter. Image storage is the private bucket `techfest-swag-wall-images-556988669643-ap-southeast-2`, connected to preview as the `techfest_post_images` S3 integration. A new environment needs its own S3 integration connection before image routes work.

Stop the local backend with `aws amplifygen3 local stop`. Do not use `local destroy` unless its local data can be deleted. Cloud deletion is permanent and should wait until after judging and explicit approval, as the PRD states.

## Security design

`public.posts` enables PostgreSQL row-level security. Authenticated users can read all posts. Insert, update, and delete policies require `owner_id = auth.uid()`. Column grants limit inserts to post content/image metadata and updates to `body`; `owner_id`, `id`, and `created_at` are database generated. Database constraints enforce trimmed, single-line captions of at most 180 characters; an empty caption requires an image. `author_name` is a self-declared public label, not a verified identity. Anonymous users get no table grants. The S3 bucket blocks public access, uses AES-256 encryption, and denies plain HTTP. The image route checks the signed-in user's token, uses RLS to select/delete posts, validates image bytes, and serves images only to signed-in users. The UI renders post text as text, not HTML, and Zustand holds only feed/UI state.
