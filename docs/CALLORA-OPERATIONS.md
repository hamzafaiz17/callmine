# Callora — source and operations guide

Local project: `CallMineAI-NextJS`. Local web URL: http://localhost:3100.

## Access and ownership

The local Next.js/React application source, API handlers, worker source, Prisma schema and dependency lockfile are present and editable. This is a port of the purchased CallMineAI application, not an independently owned rewrite. Local source inspection is not proof that every vendor feature has been ported or every external service is available. Branding and new changes do not transfer ownership of vendor code or third-party packages.

No marketplace activation or purchase-code gate was found in the inspected application source/scripts/config. Admin plan creation is permission-gated, not Extended-License-gated in this code. Authentication, tenant isolation, subscription limits and provider balances are functional requirements and remain enforced.

Retain the purchase certificate and obtain the appropriate marketplace rights for your business model. Official terms: https://codecanyon.net/licenses/standard . No license checks or copyright notices were removed.

## Where to change things

| Area | Admin / client location | Source |
|---|---|---|
| Plans and calling limits | /admin/plans | src/lib/domain/admin-plans.js; src/lib/plan-fields.mjs; src/views/Admin/Plans |
| Extra credit packages | /admin/credit-packages | src/lib/domain/credit-packages.js; src/app/api/admin/credit-packages |
| Customers and balances | /admin/clients | src/app/admin/clients; src/app/api/admin/clients |
| Subscription and credit rules | Admin subscriptions; client billing | src/lib/plans.js; src/lib/auth; Prisma ledger/subscription models |
| Provider credentials | /admin/engines | src/lib/domain/admin-engines.js; src/lib/services/integrations.js |
| AI responses | OpenAI provider | src/lib/services/ai.js; src/lib/services/agent-conversation.js |
| Voice synthesis | ElevenLabs provider/key pool | src/lib/services/elevenlabs.js; src/lib/services/call-speech.js |
| Carrier and call routing | Twilio or Plivo | src/lib/services/telephony; src/app/webhooks |
| Campaign dialer and background work | Queue and batch jobs | scripts/worker.mjs; src/lib/services/dialer.js |
| Admin access | Admin users / roles | src/lib/guards-admin.js; src/lib/auth; Prisma admin_role/roles |
| Client isolation and plan gates | All client pages / mutations | src/lib/guards.js; src/lib/plans.js |
| Branding | General settings, layouts | src/lib/settings.js; src/components/CalloraLogo.jsx; public/branding |
| Theme and colors | Theme toggle | tailwind.config.js; src/context/ThemeContext.tsx; src/app/globals.css |
| Landing content | Homepage | src/views/Welcome.jsx; src/layouts/MarketingLayout.jsx |
| Data model | MySQL via Prisma | prisma/schema.prisma |
| Deployment handoff | Existing VPS templates | deploy/CONTABO.md and deploy/ |

## Configuration checklist

- DATABASE_URL: local MySQL database `callmineai_local`; never point test scripts at production.
- APP_KEY: preserves encrypted provider, mail and gateway credentials. Keep the original value and a private backup. Do not regenerate it on a populated database.
- AUTH_SECRET: session signing secret; keep private.
- APP_URL / NEXT_PUBLIC_APP_URL: actual public address (root domain, e.g., `https://example.com`).
- APP_NAME and Admin general settings: application title and company details. The logo components have Callora artwork; the local APP_NAME is now Callora; database company/contact details still need approved business information. Replace with approved company details before launch.
- APP_DEMO_MODE: current local value is false. Demo mode is separate from license activation.
- Never commit .env, database dumps, uploaded private files or API keys. .gitignore already excludes them.
- Known demo passwords are for local use. Use the supported account settings/password reset flow to set private credentials before production.

## API configuration when credentials arrive

1. Twilio: Account SID, Auth Token, a voice-capable From number, approved destination calling permissions and public HTTPS webhooks.
2. OpenAI: funded API key and supported model. The current provider implementation is OpenAI; Anthropic requires a separate integration.
3. ElevenLabs: API key, permitted voice/model, Text-to-Speech/Voices permissions and User Read for this application's subscription health check. The key tested in chat was not stored by this setup script.
4. HeyGen: a standalone audio sample succeeded earlier; HeyGen is not wired into Callora's calling engine yet.
5. SMTP: configure actual sending credentials in the admin email settings. Use a controlled recipient for the first test.
6. Payment gateway: sandbox credentials first. A plan existing in the database does not prove checkout, subscription renewal or webhooks work.
7. Once webhooks and providers are ready, run the worker with the project environment and one controlled test call. Do not launch the draft QA campaign against its fictional number.

## Local QA fixtures and results (5 November 2026)

Run `node --env-file=.env scripts/local-setup-check.mjs` only on the named local database. It adds clearly labeled drafts and skips previously created fixtures. IDs are recorded in docs/local-qa-records.json.

Created: disabled Callora QA plan, inactive credit package, draft agent, fictional contact, draft campaign, empty draft flow. No subscription assigned, no money moved, no call jobs created, no external providers contacted by the script.

Verified active Super Admin exists, database connectivity, presence (not values) of application secrets, demo mode false, fixture persistence and zero jobs for the QA campaign.

Fixed the admin plan form's unrelated POS limits by exposing actual calling limit columns and capability switches. Fixed the legacy limits object being rejected as a JavaScript array. Optional numeric defaults no longer write null into required AI-credit/site columns. Confirmed in the authenticated admin UI that changing the QA plan's agents limit to 4 saves and survives reopening the edit form. This fixture remains disabled.

Automated tests: `node --test scripts/plan-fields.test.mjs scripts/check-assets.test.mjs`.

## Not yet certified

- Real outbound/inbound calling, recording and transcription latency, qualification accuracy and webhook delivery.
- Payment purchase, renewal, refund and email delivery.
- Every feature, cross-tenant scenario, concurrency path and provider model.
- Production build and VPS rollout for this batch of changes.
- Website marketing claims (example testimonials, metrics, prices and integration claims) require factual business review before publishing.

These limitations are not licensing blocks. They need independent end-to-end verification with the required external accounts.

Unauthenticated POST checks for admin plans, admin credit packages and client agents returned HTTP 401. This verifies those entry points reject unsigned requests; it is not a complete security audit.
