# Techfest Swag Wall

A mobile-first social wall for Techfest attendees. People sign up with email and password, publish one-line descriptions of what they built, read the shared feed, and manage their own posts. The backend is AWS Amplify Gen 3 managed Auth, PostgreSQL, and Data API. There is no custom API server.

## Status

- Next.js production build and TypeScript check pass.
- Amplify initialization and the official Next.js adapter build pass. Local backend, migration, two-account authorization checks, and live deployment remain unverified because Docker is not running and AWS credentials are not configured here. No live URL has been created.
- See [TODO.md](TODO.md) for exact progress and blockers.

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

The SQL migration is in `migrations/20261217085136_create_posts.sql`. If it is not applied automatically, use `aws amplifygen3 local migration apply` and then `aws amplifygen3 local migration list`.

The values in [.env.example](.env.example) are **placeholders** for the public backend URL and publishable key. Copy it to `.env.local` and replace both values only when running `npm run dev` or `npm run build` directly against an existing backend. `aws amplifygen3 local run` and Amplify deployments inject them automatically. Never put admin/service keys in browser environment values.

## Checks

```sh
npm run typecheck
npm run build
```

Manual local and live checks, using two separate accounts A and B:

1. Sign up both accounts and sign in as A. Publish a post; check B sees it in the wall, with A's display name and no email address.
2. As A, edit and delete A's post. Confirm the feed updates and reload preserves the session and remaining posts.
3. As B, confirm A's post has no edit/delete controls. Send direct authenticated SDK requests from B to update and delete A's post; refresh as A and verify the row remains unchanged even when the SDK reports zero affected rows rather than an error.
4. Confirm B can manage B's own posts; anonymous writes fail; blank, over-180-character, and multiline values fail at the database; logout clears the wall.
5. Check mobile navigation, empty/loading/error states, and the deployed URL after deployment.

These two-account checks have **not** passed yet; they require the local backend or a deployed environment.

## Deploy

Authenticate the AWS CLI using an authorized profile, then run `aws amplifygen3 deploy --env preview` from this folder. The CLI will create or update the preview environment and print a real URL. Test that URL with A and B before sharing it. The `amplify.jsonc` build uses the official Next.js adapter.

Stop the local backend with `aws amplifygen3 local stop`. Do not use `local destroy` unless its local data can be deleted. Cloud deletion is permanent and should wait until after judging and explicit approval, as the PRD states.

## Security design

`public.posts` enables PostgreSQL row-level security. Authenticated users can read all posts. Insert, update, and delete policies require `owner_id = auth.uid()`. Column grants limit inserts to `body` and `author_name` and updates to `body`; `owner_id`, `id`, and `created_at` are database generated. Database constraints enforce trimmed, nonblank, single-line bodies of at most 180 characters. `author_name` is a self-declared public label, not a verified identity. Anonymous users get no table grants. The UI renders post text as text, not HTML, and Zustand holds only feed/UI state.
