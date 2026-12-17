# Techfest Swag Wall — One-Hour Build PRD

## 1. Objective
Build and deploy an original, mobile-first social wall where Techfest attendees sign up/sign in with email and password, share a single-line description of what they built, view all attendees' posts and edit/delete only their own posts. Deliver a working Amplify URL and prove authorization using two accounts.

## 2. Stack and prerequisites
- React (Next.js App Router), TypeScript, Tailwind CSS, Zustand (feed/UI state only; backend is source of truth).
- Node.js 24+, npm, latest AWS CLI v2 with `aws amplifygen3`, authorized AWS account/region.
- AWS Amplify **Gen 3** Hosting, managed PostgreSQL, managed Auth and Data API. Use `@aws-amplifygen3/backend-client-js`; no custom Express/API server.
- Docker **or** Finch running for Amplify local backend; no custom Dockerfile. Start image download immediately if needed.
- Follow Gen 3 docs, not Gen 2 `ampx`, Cognito/DynamoDB tutorials.

## 3. P0 features and UX
- Login / sign-up / sign-out with email/password; restore SDK session on reload, protect wall.
- Wall: newest-first feed of all signed-in attendees' posts, author display name/initials and timestamp. No email addresses displayed.
- Composer: one-line text, 1–180 trimmed characters (chosen MVP limit); publish, loading/error/empty states.
- My Posts: filter own posts; edit inline and delete with confirmation. Show controls only for owner; enforce ownership server-side.
- Design: reference-inspired dark charcoal, rounded text-first cards, restrained accent, clean typography, mobile bottom navigation (Wall / Create / My Posts), desktop centered feed. Original interface; no stories, DMs, follower counts, media uploads or decorative fake features.
- P1 bonus only after P0 passes: like/unlike counter (one like per user/post; separate likes table, unique pair, own insert/delete, authenticated reads) OR deploy a change and roll it back. Skip if time is tight.

## 4. Data and security
Post table: id (generated), owner_id (text, default auth.uid()), body (text, nonblank, max 180, no line breaks), author_name (safe public display name), created_at (server timestamp).
Use SQL migrations and enable RLS. Grant authenticated SELECT (all posts), INSERT (owner_id equals auth.uid()), UPDATE (USING and WITH CHECK owner_id equals auth.uid()), DELETE (own rows). Restrict writable columns to body for update and body/author_name for insert; generated owner and timestamp cannot be client-set. Keep anon access denied. Treat author_name as self-declared, not verified identity. Never expose service/admin keys. Render text, not HTML. Validate in UI and database.
SDK handles sessions; Zustand must not store passwords, secret keys or manually persist tokens. Refresh feed after successful CRUD; clear state on sign-out.

## 5. Execution plan (60 min)
| Time | Agent | Deliverable |
|---|---|---|
| 0–7 min | Lead/Setup | Check AWS CLI/account/region/Node/Docker; scaffold Next.js TS/Tailwind, initialize Gen 3, start local runtime; create TODO.md and README. |
| 7–22 min | Backend + UI (parallel if supported) | Backend: migrations, RLS, SDK/auth contract. UI: auth, feed, composer, cards and own-post view using typed interfaces. |
| 22–35 min | Integration | Wire real auth and CRUD; session restoration, errors, owner UI; run local build and smoke test. Start deployment by minute 35. |
| 35–50 min | Deploy + QA | Deploy Amplify preview URL; while deployment runs, verify two-user RLS locally; fix deployment errors. |
| 50–60 min | QA + Lead | Retest on live URL, capture evidence, README with setup and cleanup, bonus only if all P0 passed. |

## 6. Agent orchestration and handoff (mandatory)
Lead assigns nonoverlapping files: Backend owns amplify.jsonc, migrations/ and lib/backend.ts; UI owns app/, components/, store/; QA owns test documentation and README. Integration/lead coordinates shared types/config; no simultaneous edits to same file and only one agent deploys. If parallel agents are unavailable, execute roles sequentially.
Create repo-root TODO.md BEFORE coding, and keep it current after EVERY completed task, before starting another, and before quota/session exhaustion. Use task IDs and status [ ] pending, [~] in progress, [x] validated, [!] blocked. For each task record owner, dependencies, changed files, commands, verification results, remaining work and next exact action. Also record current phase/time, architecture decisions, known bugs, cloud app name/region/environment/URL (no credentials), latest commit and uncommitted changes. Commit logical checkpoints; never overwrite an unfinished agent's work.
Replacement agent: read PRD, TODO.md, README and git status/diff/log; resume first unblocked unfinished task, reproduce only necessary checks, update TODO.md, then proceed. Do not restart scaffolding, switch stack or blindly redeploy. Mark done only after actual verification.

## 7. Definition of done (local AND live)
- Account A and B can sign up/sign in; both see A's post.
- A creates, edits and deletes its posts; B cannot edit or delete A's post, INCLUDING direct authenticated SDK/API requests (verify row remains unchanged even if API returns no error/zero rows). B can manage B's own posts.
- Anonymous writes denied; blank, over-limit and multiline body rejected; reload preserves posts/session; logout works; failed requests show errors.
- Responsive UI; typecheck/build succeed; share real Amplify URL and two-account test evidence. No mock data or fake deployment.

## 8. Commands and delivery
Use actual generated config and official docs:
- `aws amplifygen3 help`
- `aws amplifygen3 local init --type fullstack` (once, in scaffolded app)
- `aws amplifygen3 local migration create --description "create posts"`
- `aws amplifygen3 local run` (starts backend and dev server; apply pending migrations via `aws amplifygen3 local migration apply` if necessary)
- `npm run build` (with generated backend public configuration)
- `aws amplifygen3 deploy` (preview is enough; verify URL)
- `aws amplifygen3 local stop` after development; `aws amplifygen3 local destroy` only if local data may be deleted.
- After judging, with explicit approval and backups as needed: `aws amplifygen3 app delete --app <actual-app-name>` (permanent cloud data/user/deployment deletion); review retained CloudWatch logs and unused resources separately to avoid charges. Do not clean up before judging. Do not assume AWS usage is free.
Deliver repository + README + TODO.md + deployment URL + pass/fail test results. If blocked, report exact error and next action; never claim a test or deploy passed without evidence.

## Official AWS references
- https://docs.aws.amazon.com/amplify/latest/userguide/getting-started-tutorial-fullstack.html
- https://docs.aws.amazon.com/amplify/latest/userguide/backend-local-workflow.html
- https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-password.html
- https://docs.aws.amazon.com/amplify/latest/userguide/deploy-your-app-delete-app.html

Time budget assumes compatible tools, network and AWS permissions are ready. Deploy duration is not guaranteed; prioritize P0 security and live demo over visual extras.
