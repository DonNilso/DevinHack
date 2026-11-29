# Tradepassport

An application tracker for Indian SME exporters, not a lender. Supabase is the system of record for orders, references, reviews, applications, messages, quotes and events. The app never moves money or applies a signature.

## Connect to Vercel

Import **DonNilso/DevinHack**, branch **main**, root **/**, preset **Next.js**, Node **24.x**, install `npm ci`, build `npm run build`. Provision settings below before exercising the authenticated demo. No Vercel deployment or external delivery is performed by installation or build.

For local development copy `.env.example` to `.env.local`, run `npm ci` and `npm run dev`. Checks: `npm test`, `npm run build`, `npm run typecheck`. With no configuration the sign-in page explains the missing connection; it does not create a session or populate a fake dashboard.

| Environment variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://nyuqkmqgtpcllrvvelsw.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Existing project's browser-safe anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only agent, delivery, and webhook writes |
| `ANTHROPIC_API_KEY` | Must have access to `claude-sonnet-5-5`; no model fallback |
| `OPENSANCTIONS_API_KEY` | Organization screening on `/match/default` |
| `RESEND_API_KEY`, `RESEND_FROM` | Receiving/sending permission, verified sender |
| `RESEND_REPLY_TO` | Address on a Resend receiving-enabled domain |
| `RESEND_WEBHOOK_SECRET` | Signing secret from the Resend endpoint |
| `BANK_RECIPIENT_ALLOWLIST` | Comma-separated **controlled** email addresses. The actual Bandhan `banks.application_email` must match; never silently rerouted. |
| `INKBOX_API_KEY` | iMessage-enabled **identity-scoped** key; dedicated line or opted-in recipient |
| `INKBOX_WEBHOOK_SECRET` | Signing key for that identity |

Set the deployed origin as the Supabase Auth Site URL and allow `https://<your-host>/auth/callback` (and your local callback if developing). Enable email OTP/magic links; password login is available for existing demo accounts. Do not put the demo password or service credentials in public variables.

### Webhook registrations

| Provider | POST destination | Event |
|---|---|---|
| Resend | `https://<your-host>/api/inbound/email` | `email.received` |
| Inkbox | `https://<your-host>/api/inbound/imessage` | `imessage.received` |

Keep `[TP:<application UUID>]` in the bank email subject. Reply from the configured bank mailbox with DMARC passing. Give the amount **and currency**, annual rate, tenor in days, absolute fees (including zero) and an ISO validity date. Incomplete offers stay messages. The verified Resend event is only a notification: the server retrieves the email itself. For iMessage use a direct reply to the notification or include its `TP:` reference when multiple orders share a conversation. Ambiguous or unverified traffic is not attached to someone else's order. Both providers' retry deliveries use deterministic row IDs.

## Walkthrough

1. Sign in as the seeded Sundaram exporter. Open **Profile → Open onboarding**. Check identity, connect the three seeded sources, provide beneficial owners, then screen and score. A potential sanctions match stops scoring. An independent complete source identity can renew KYC for twelve months; otherwise existing KYC is retained, not inferred from Claude.
2. Upload `public/samples/clean-lc.pdf` (or `beneficiary-mismatch-lc.pdf`). Both are generated from Appendix A; run `npm run specimens` to regenerate. The PDF is sent to Claude and stored privately. Counterparties are screened via OpenSanctions and looked up in GLEIF; the agent compares four options. The database recommendation trigger decides the next status. If a provider fails after upload, open the saved dossier and retry the failed step rather than uploading again.
3. Discrepancies, unverified/expired KYC, screening hits, confidence under 0.80, new parties and amounts exceeding remaining INR capacity set a risk floor regardless of the model. Foreign amounts use a dated Frankfurter FX reference. The clean specimen is **not forced low-risk**: a new bank or inadequate limit must still trigger review.
4. Sign in as analyst for pending medium/high packs; correct the beneficiary inline and approve with edits, approve as submitted, or return with notes. The exporter confirms a recommended pack.
5. For PCFC or INR packing credit, check margin, advances, shipment mode, branch, settlement accounts and interest equalisation, generate and preview the unsigned PDF. The original is the [Bandhan form](https://bandhan.bank.in/sites/default/files/2024-09/Application-for-Disbursement-of-Packing-Credit-210924.pdf); measured positions are in `lib/form-coordinates.json`. Preview alone sends nothing. Explicit dispatch emails that PDF and the original LC to the partner and attempts an exporter iMessage. Other products require the appropriate bank form; the app does not pass them off as packing credit.
6. Reply with a quote, open the order thread, accept or decline. A bank user can also enter terms for their own sent application. Use **Advance** on the dossier only after acceptance; it records actual status/event rows for the demo, not actual disbursements. Track the dossier, documents, timeline, board and cash calendar.

## Integration boundaries

- **Real code paths:** magic-link exchange, RLS user queries, private storage, Claude tool-use with runtime validation, OpenSanctions, GLEIF, FX, PDF overlay, Resend and Inkbox. Provider errors, missing credentials, missing source data and ambiguous messages are not reported as successful outcomes.
- **Seeded by design:** database demo users, banks, exporters, order history, and the Account Aggregator/GST/accounting summaries. Connectors read those rows; there is no live AA consent, GST filing import or accounting OAuth. Appendix C is a specimen, never a fallback for another exporter. Indicative rates and limits are not a bank sanction. Post-quote lifecycle buttons are explicitly a simulation.
- **Schema verification pending:** the supplied project requires Supabase management authorization for type generation. Nothing in this repo creates or migrates schema, roles, policies, storage or seed rows. Supply a scoped `SUPABASE_ACCESS_TOKEN` locally (not in Vercel), then run `npm run db:types`, or supply the generated public types. Verify queries against that contract before a live demo; the scaffold currently uses runtime-checked agent/provider contracts and ungenerated DB clients.
- **Items to reconcile, not confirmed missing columns:** exporter/profile ownership; mandatory order/document/screening fields; quote defaults and review/message enum values; actual contents of `extracted_fields`, `summary` and seed references; existing status and event triggers. Verify any mandatory names/defaults for backend writes, quote decision policy and storage RLS with each demo role. Confirm whether order status triggers already log transitions to avoid duplicate timeline entries.
- **Live demo prerequisites:** configure keys, confirm model access, provide an allowed bank inbox, an opted-in exporter E.164 number (`exporters.phone` or confirmed Auth phone), and a receiving domain. Seeded order rows alone do not provide original PDFs. If a provider accepts delivery but storage of the receipt fails, reconcile provider receipts before retrying outside its idempotency window. This prototype is not a transactional outbox or a production credit-decision system.
