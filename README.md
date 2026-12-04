# Message Queue independent acceptance

Local-only independent consumer host, derived selectively from application-test-template baseline 6c4b4984c97b001a341e0a245e59d68f3568512e. Message Queue pinned to 85f04bf7453e21247cfed359b4ea2c11d6678209. No Temporal Gateway, Logging or Audit implementation dependency.

## Local setup

Use Node 26.14.0, pnpm 12.25.1 and the canonical frozen lockfile.

Provision the four dedicated owners using the infrastructure repository. Do not rotate or recreate existing owner credentials.

```powershell
.\scripts\new-desktop-database-owner.ps1 -Owner message_queue
.\scripts\new-desktop-database-owner.ps1 -Owner mq_test_producer
.\scripts\new-desktop-database-owner.ps1 -Owner mq_test_consumer_a
.\scripts\new-desktop-database-owner.ps1 -Owner mq_test_consumer_b
```

From the Message Queue implementation repository apply its PGMQ provisioning and migrations using its documented local acceptance script. Use an isolated empty local queue, not live data. This harness does not modify MQ private tables or invoke its private provider functions.

From this repository:

```powershell
fnm use 26.14.0
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test:headless
pnpm db:migrate
pnpm test:postgres
pnpm build
pnpm test:browser:install
pnpm dev
```

In a second terminal in this repository while the development host is running:

```powershell
pnpm test:http
pnpm test:browser
```

Browser runs use Chromium with PLAYWRIGHT_BROWSERS_PATH=0. The app is bound to 127.0.0.1:3108 and protects local APIs with generated operator and reader credentials. The browser test runner supplies these in HTTP headers; do not expose them in URLs, commits or logs. Opening the page in an ordinary browser without an authorised header will show access denied. The .env.mq-test file is ignored by Git.

## Interactive visual inspection

With `pnpm dev` running, use a second terminal:

```powershell
pnpm dev:browser:install
pnpm dev:browser operator light
# Or launch a separate reader or dark-mode session:
pnpm dev:browser reader dark
```

The full headed Chromium build is required in addition to the headless shell. The launcher attaches fixture credentials only to same-origin local API requests; it does not put tokens into the URL or page storage. An unauthorised session does not render the operational component. Reader sessions omit control callbacks. Server-side authorisation remains mandatory.

## Evidence boundary

Source business data/outbox and both consumers have separate database identities and schemas. The independent database test verifies actual committed effects, source rollback, interrupted checkpoint reconciliation, two independent delivery acknowledgements and cross-owner denial. HTTP/browser tests exercise the artefact-owned presentation and server permissions. The current local Clock and identity fixtures are explicitly synthetic, not evidence of actual Clock/IAM conformance. No production deployment or security certification.

Remaining acceptance: authoritative UTC and Configuration composition, real crash/lost acknowledgement recovery, retry exhaustion, quarantine/replay against committed database transactions, provider recovery and retention/legal holds, and final application-test-template integration. The harness is draft until executed locally and the corresponding implementation gaps are closed.
