# Product API Service

Authenticated Product CRUD API (Node.js + SQLite) built as a reference for
**PR-gated API testing**: every pull request deploys the service ephemerally,
regenerates the API client + contract tests from its live OpenAPI spec, runs
Playwright API tests with automatic sign-in/token injection, and posts the
HTML report link back on the PR. Merging to `main` republishes Swagger UI to
GitHub Pages and (optionally) deploys the service to Render.

## Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | – | Health check |
| POST | `/api/auth/signin` | – | `{username, password}` → Bearer JWT |
| POST | `/api/products` | Bearer | Create product (201; 409 on duplicate `sku`) |
| GET | `/api/products?limit&offset` | Bearer | List products |
| GET | `/api/products/search?q=` | Bearer | Search products by sku/name/description |
| GET | `/api/products/{id}` | Bearer | Get product |
| PUT | `/api/products/{id}` | Bearer | Replace product |
| DELETE | `/api/products/{id}` | Bearer | Delete product (204) |
| GET | `/docs` | – | Swagger UI |
| GET | `/openapi.json` | – | OpenAPI 3.0 spec |

Product: `{ id, sku (unique), name, description, price, stock, createdAt, updatedAt }`.
Errors: `{ "error": { "code", "message", "details?" } }`.

## Quick start (local)

```bash
cp .env.example .env        # set AUTOMATION_PASSWORD + JWT_SECRET
npm ci
npm start                   # http://localhost:3000/docs
```

```bash
TOKEN=$(curl -s -X POST localhost:3000/api/auth/signin \
  -H 'Content-Type: application/json' \
  -d '{"username":"automation_user","password":"<your .env password>"}' | jq -r .accessToken)
curl -s -X POST localhost:3000/api/products -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"sku":"SKU-1","name":"Widget","price":9.99,"stock":5}'
```

Run the whole test suite the same way CI does (ephemeral service, in-memory
SQLite, generate-from-live-spec, Playwright):

```bash
npm run test:local
npm run report              # open the Playwright HTML report
```

## Creating the automation password and GitHub secrets

There is no sign-up flow and no user database: the username is fixed as
`automation_user`, and **you invent the password yourself**, then store the
same value in each environment. The service compares the sign-in password
against the stored value. Generate the password and the JWT signing secret:

```bash
openssl rand -base64 24   # -> AUTOMATION_PASSWORD
openssl rand -hex 32      # -> JWT_SECRET
```

**Locally**, put both in `.env` (gitignored — never commit it):

```bash
cp .env.example .env
# edit .env:
#   AUTOMATION_USERNAME=automation_user
#   AUTOMATION_PASSWORD=<generated password>
#   JWT_SECRET=<generated hex string>
```

**In GitHub**, add them as repository secrets so CI can sign in. Either via
the UI — repo **Settings → Secrets and variables → Actions → New repository
secret**, once for `AUTOMATION_PASSWORD` and once for `JWT_SECRET` — or from
the terminal, reading straight from `.env` without printing the values:

```bash
grep '^AUTOMATION_PASSWORD=' .env | cut -d= -f2- | gh secret set AUTOMATION_PASSWORD
grep '^JWT_SECRET=' .env | cut -d= -f2- | gh secret set JWT_SECRET
gh secret list   # verify: both names listed (values are write-only)
```

(Run inside a clone of this repo, or add `--repo <owner>/<repo>` to each
`gh` command.) On Render, set the same two as environment variables in the
dashboard.

The one rule: **the password must match everywhere the tests run against a
service** — local tests read `.env`, CI tests read the GitHub secret, and the
service under test must have been started with that same value. A mismatch
shows up as `401 INVALID_CREDENTIALS` at sign-in. Note that a green CI run
alone does not prove the secrets exist (workflows mint ephemeral fallback
values when secrets are absent, e.g. on fork PRs); the names appearing in
`gh secret list` / Settings is the real proof.

## How it works

```mermaid
flowchart LR
  PR[Developer PR] --> CI[pr-api-tests.yml]
  CI --> SVC[Ephemeral service in runner<br/>in-memory SQLite]
  SVC -->|GET /openapi.json| GEN[Generate ApiClient<br/>+ contract tests]
  GEN --> PW[Playwright API tests<br/>ApiSignIn injects Bearer token]
  PW --> RPT[HTML report artifact<br/>+ sticky PR comment]
  PR -->|merge to main| PAGES[publish-swagger.yml<br/>GitHub Pages Swagger UI]
  PR -->|merge to main| DEP[deploy-service.yml<br/>Render deploy hook, optional]
  MAN[workflow_dispatch] --> ADHOC[adhoc-api-tests.yml<br/>ephemeral or deployed URL]
```

Key design decisions:

1. **PRs deploy into the runner, not to a shared server.** A shared staging
   box serializes PRs, leaks state between them, and needs cleanup. The
   runner *is* the preview environment: fresh in-memory SQLite per run,
   parallel-safe, zero cost, no cold starts. A real deployed instance only
   exists for `main`.
2. **`src/openapi.js` is the contract.** Routes and spec change in the same
   PR. CI regenerates `openapi.json`, `tests/generated/api-client.ts`, and
   `tests/generated/contract.spec.ts` from the *running* service and fails
   the PR if the committed copies are stale (`npm run generate` fixes it).
3. **Generated tests are contract smoke tests, not business tests.** From
   each operation's documented `example` they assert: secured endpoints
   return 401 unauthenticated, and an authenticated example call returns a
   documented status (never a 500). They use a non-existent id for item
   endpoints so they never mutate real data. Real assertions (CRUD
   lifecycle, 409/400/404 semantics) live in hand-written `tests/*.spec.ts`.
4. **Auth is a fixture, not per-test boilerplate.** `ApiSignIn`
   (`tests/fixtures.ts`) exchanges credentials for a JWT once per test and
   injects `Authorization: Bearer …` into the request context behind the
   generated `api` client. `anonApi` is the same client without a token.
5. **Secrets never touch the repo.** Locally `.env` (gitignored); in CI the
   `AUTOMATION_PASSWORD` / `JWT_SECRET` repository secrets. If the secrets
   are absent (e.g. fork PRs), workflows mint ephemeral masked values so the
   gate still runs — the ephemeral service only exists for that run anyway.
6. **One GitHub Pages site for Swagger + reports** (published to the
   `gh-pages` branch): Swagger UI at the root
   (`https://<owner>.github.io/<repo>/`, updated on merge to `main`), each
   PR's Playwright HTML report at `.../reports/pr-<n>/` — linked directly
   in the PR comment, no artifact download needed — and adhoc reports at
   `.../reports/adhoc-<run>/`. PR reports are removed when the PR closes.
   One-time setup: repo **Settings → Pages → Source: Deploy from a branch →
   `gh-pages` / (root)** (free for public repos; the branch is created by
   the first publish). Reports on Pages are public, like the Swagger site —
   don't put secrets in test names/attachments.

## Adding / changing an endpoint (developer checklist)

1. Add the route (auth via `requireAuth` unless intentionally public).
2. Add the operation to `src/openapi.js` with a unique `operationId` and a
   **valid `example`** request body — the generator builds calls from it.
3. `npm run generate` and commit `openapi.json` + `tests/generated/`.
4. Add hand-written business tests in `tests/` for the new behavior.
5. Open the PR — CI does the rest and comments the report on the PR.

## GitHub Actions workflows

| Workflow | Trigger | What it does |
|---|---|---|
| `pr-api-tests.yml` | Pull request to `main` | Ephemeral deploy → regenerate from live spec (drift check) → Playwright suite → HTML report + Swagger preview artifacts → sticky PR comment |
| `publish-swagger.yml` | Push to `main` (spec paths) / manual | Builds static Swagger site → GitHub Pages |
| `adhoc-api-tests.yml` | Manual (`workflow_dispatch`) | Full suite vs ephemeral service, or vs any deployed `base_url` (generates from *its* `/openapi.json`); optional `--grep` |
| `deploy-service.yml` | Push to `main` / manual | Render deploy hook + health wait; skips cleanly until configured |

Repository configuration (see "Creating the automation password and GitHub secrets" above for the exact commands):

| Kind | Name | Purpose |
|---|---|---|
| Secret | `AUTOMATION_PASSWORD` | Sign-in password (must match the deployed service's env var) |
| Secret | `JWT_SECRET` | JWT signing secret for the ephemeral CI service |
| Secret | `RENDER_DEPLOY_HOOK_URL` | Optional: enables Render deploys |
| Variable | `SERVICE_URL` | Optional: deployed URL (Swagger "Try it out" target + health check) |

## Deploying the service (free-tier reality)

GitHub Pages is static-only — it hosts the Swagger UI, never the API.
For the API itself:

| Option | Free? | Catch for this stack |
|---|---|---|
| **Render** (wired up here via `render.yaml`) | Yes | Spins down after ~15 min idle (~1 min wake); filesystem ephemeral → **SQLite resets** on spin-down/redeploy; 750 free hrs/mo |
| Koyeb / Fly.io | Effectively no for new users (card walls / trials) | — |
| Vercel / Netlify | Yes, serverless | No long-lived process or local SQLite file; needs a hosted DB (e.g. Turso/Neon) and a rewrite |
| Cloudflare Workers + D1 | Yes | Not Node/SQLite-file; different runtime |
| Oracle Cloud Always Free VM | Yes | Real persistent disk for SQLite, but you operate a VM (patching, TLS, backups) |
| Docker anywhere (`Dockerfile` + compose included) | Your host | Volume keeps SQLite persistent |

Recommendation: Render free for a demo/learning API (accept data resets);
Oracle VM or any small VPS with the included Docker setup when SQLite data
must persist; Postgres when it becomes a real product.

Render setup: New → Blueprint → this repo (uses `render.yaml`), set
`AUTOMATION_PASSWORD` + `JWT_SECRET` in the dashboard, copy the Deploy Hook
into the `RENDER_DEPLOY_HOOK_URL` GitHub secret, set the `SERVICE_URL`
variable. Then run **Adhoc API tests** with `base_url` = your Render URL to
verify the deployed instance end to end.

## Limitations (deliberate, for a learning service)

- Single static automation user; no user store, refresh tokens, or RBAC.
- Generated contract tests assert documented statuses only; example payloads
  for `POST` leave a uniquely-named product behind on deployed targets.
- Playwright HTML reports are published to GitHub Pages per PR and linked
  in the PR comment (publicly readable, removed on PR close); the artifact
  copy is kept for 14 days as a fallback.
- Permissive CORS so Pages Swagger can call the deployed API; tighten
  before real use. SQLite is single-writer — fine here, not for scale.

## Layout

```
src/            config, db (node:sqlite), auth (JWT), products, openapi, app, server
scripts/        export/validate OpenAPI, generate client+tests, build Swagger site, local test runner
tests/          fixtures (ApiSignIn), hand-written specs, generated/ (client + contract tests)
.github/        PR gate, Pages publish, adhoc runs, Render deploy
```
