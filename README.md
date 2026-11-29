# Tradepassport
**Demo-video:**

https://github.com/user-attachments/assets/f20d612a-ef4b-4304-b2e0-c068cd6fb3b6

**Giving underserved SMEs access to trade finance.**

Small exporters in India win orders from buyers abroad, then wait months to get paid. Pre-shipment finance exists to bridge that gap, but small firms rarely get it.

## Why SMEs are underserved, and how we fix it

| The problem | How Tradepassport fixes it |
|---|---|
| **Complex instruments.** LCs, packing credit, PCFC and TReDS each have their own rules, forms and jargon. Without a finance team, exporters don't know what to apply for. | The agent reads the LC, compares every option in plain language, shows the cash impact of each, and fills in the right bank form in one click. |
| **Unknown risk.** Banks can't cheaply assess a small firm they've never seen, so they say no or price it high. | One onboarding links bank, GST and accounting data. AI scores cash flow, OpenSanctions and GLEIF screen every party, and banks get a risk-checked file. |
| **Documents that aren't correct.** Missing papers and LC discrepancies mean rejections and weeks of back-and-forth. | AI extracts every MT700 field, flags discrepancies before a bank sees them, and attaches a complete document pack. |

## How it works
1. **Onboard.** GSTIN autofill, IEC and Udyam, plus bank (Account Aggregator), GST and Zoho Books data.
2. **AI scoring.** Claude analyses cash flow and sets an indicative score and limit.
3. **Order in.** Forward an LC, and AI extracts the fields and spots discrepancies.
4. **Recommend.** The agent compares rupee packing credit, PCFC, TReDS and an ECGC-backed advance, with the working capital impact of each.
5. **Guardrails.** Rule-based risk checks send only flagged cases to a human.
6. **One click.** The real Bandhan Bank packing credit form is filled, signed and sent.
7. **Track and chat.** Quotes land in one inbox, and the iMessage agent answers anything.

## Value for exporters
- **Easy access.** Set up in seconds, then apply from one place, even by iMessage.
- **Better cash flow.** Working capital before the goods ship.
- **Best offer.** Several banks can quote on the same order.

## Value for banks
- **Risk checked.** KYC, sanctions and scoring are done upfront.
- **New customers.** Vetted small exporters they can't reach today.
- **Correct documents.** Complete, filled forms with no back-and-forth.

Tradepassport never holds money or makes the credit decision. The bank does.

## Built with
Claude Sonnet · Supabase · OpenSanctions · GLEIF · Resend · Inkbox (iMessage) · pdf-lib · Next.js on Vercel

## Running it

### Connect to Vercel

Import **DonNilso/DevinHack**, branch **main**, root **/**, preset **Next.js**, Node **24.x**, install `npm ci`, build `npm run build`. Provision settings below before exercising the authenticated demo. No Vercel deployment or external delivery is performed by installation or build.

For local development copy `.env.example` to `.env.local`, run `npm ci` and `npm run dev`. Checks: `npm test`, `npm run build`, `npm run typecheck`. Visitors click **Enter demo** to explore the same seeded Sundaram exporter. No signup, password, or email is needed. In **Vercel → Project Settings → Environment Variables**, set the three Supabase variables below for Production (and Preview if desired) and redeploy. Without them, entry is disabled rather than showing fake data.

| Environment variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://nyuqkmqgtpcllrvvelsw.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Existing project's browser-safe anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only.** Opens the fixed seed's passwordless Auth session; also used for agent, delivery, and webhook writes. Never use a `NEXT_PUBLIC_` prefix for this key. |
| `DEMO_ALLOW_WRITES` | Unset by default: visitor actions cannot change records or call paid providers. Set to exactly `true` only on a private, access-controlled demo deployment with the relevant integrations configured. |
| `ANTHROPIC_API_KEY` | Must have access to `claude-sonnet-5-5`; no model fallback |
| `OPENSANCTIONS_API_KEY` | Organization screening on `/match/default` |
| `RESEND_API_KEY`, `RESEND_FROM` | Receiving/sending permission, verified sender |
| `RESEND_REPLY_TO` | Address on a Resend receiving-enabled domain |
| `RESEND_WEBHOOK_SECRET` | Signing secret from the Resend endpoint |
| `BANK_RECIPIENT_ALLOWLIST` | Comma-separated **controlled** email addresses. The actual Bandhan `banks.application_email` must match; never silently rerouted. |
| `INKBOX_API_KEY` | iMessage-enabled **identity-scoped** key; dedicated line or opted-in recipient |
| `INKBOX_WEBHOOK_SECRET` | Signing key for that identity |

No Supabase redirect URL or mail delivery is needed for entry. The server checks that the seeded exporter (IEC `AAKCS4821R`) belongs to the existing confirmed Auth user `sundaram@demo.tradepassport.dev`, then generates and exchanges a one-time token entirely server-side. Workspace reads use the resulting exporter session under row-level security, not the service role. The browser receives only a demo-entry marker. Exit demo clears that visitor's marker without signing everyone else out. If the project is dedicated to this demo, disable new-user signups in Supabase Auth settings as well; this app does not modify project settings. Do not use production data: everyone with demo access can see this account's records and private files. Signed provider webhooks are independent of the visitor write switch.

#### Webhook registrations

| Provider | POST destination | Event |
|---|---|---|
| Resend | `https://<your-host>/api/inbound/email` | `email.received` |
| Inkbox | `https://<your-host>/api/inbound/imessage` | `imessage.received` |

Keep `[TP:<application UUID>]` in the bank email subject. Reply from the configured bank mailbox with DMARC passing. Give the amount **and currency**, annual rate, tenor in days, absolute fees (including zero) and an ISO validity date. Incomplete offers stay messages. The verified Resend event is only a notification: the server retrieves the email itself. For iMessage use a direct reply to the notification or include its `TP:` reference when multiple orders share a conversation. Ambiguous or unverified traffic is not attached to someone else's order. Both providers' retry deliveries use deterministic row IDs.

### Walkthrough

1. Click **Enter demo** and explore the tracker, dossiers and inbox. For the following write walkthrough, use a private deployment with writes enabled. Open **Profile → Open onboarding**. Check identity, connect the three seeded sources, provide beneficial owners, then screen and score. A potential sanctions match stops scoring. An independent complete source identity can renew KYC for twelve months; otherwise existing KYC is retained, not inferred from Claude.
2. Upload `public/samples/clean-lc.pdf` (or `beneficiary-mismatch-lc.pdf`). Both are generated from Appendix A; run `npm run specimens` to regenerate. The PDF is sent to Claude and stored privately. Counterparties are screened via OpenSanctions and looked up in GLEIF; the agent compares four options. The database recommendation trigger decides the next status. If a provider fails after upload, open the saved dossier and retry the failed step rather than uploading again.
3. Discrepancies, unverified/expired KYC, screening hits, confidence under 0.80, new parties and amounts exceeding remaining INR capacity set a risk floor regardless of the model. Foreign amounts use a dated Frankfurter FX reference. The clean specimen is **not forced low-risk**: a new bank or inadequate limit must still trigger review.
4. The exporter confirms a recommended pack. Flagged orders stay in review: single-account mode intentionally has no analyst or bank impersonation or approval shortcut.
5. For PCFC or INR packing credit, check margin, advances, shipment mode, branch, settlement accounts and interest equalisation, generate and preview the unsigned PDF. The original is the [Bandhan form](https://bandhan.bank.in/sites/default/files/2024-09/Application-for-Disbursement-of-Packing-Credit-210924.pdf); measured positions are in `lib/form-coordinates.json`. Preview alone sends nothing. Explicit dispatch emails that PDF and the original LC to the partner and attempts an exporter iMessage. Other products require the appropriate bank form; the app does not pass them off as packing credit.
6. Reply with a quote from the controlled bank inbox, then open the order thread and accept or decline. Use **Advance** on the dossier only after acceptance; it records actual status/event rows for the demo, not actual disbursements. Track the dossier, documents, timeline, board and cash calendar.

### Integration boundaries

- **Real code paths:** server-side exporter authentication, RLS user queries, private storage, Claude tool-use with runtime validation, OpenSanctions, GLEIF, FX, PDF overlay, Resend and Inkbox. Provider errors, missing credentials, missing source data and ambiguous messages are not reported as successful outcomes.
- **Seeded by design:** database demo users, banks, exporters, order history, and the Account Aggregator/GST/accounting summaries. Connectors read those rows; there is no live AA consent, GST filing import or accounting OAuth. Appendix C is a specimen, never a fallback for another exporter. Indicative rates and limits are not a bank sanction. Post-quote lifecycle buttons are explicitly a simulation.
- **Schema verification pending:** the supplied project requires Supabase management authorization for type generation. Nothing in this repo creates or migrates schema, roles, policies, storage or seed rows. Supply a scoped `SUPABASE_ACCESS_TOKEN` locally (not in Vercel), then run `npm run db:types`, or supply the generated public types. Verify queries against that contract before a live demo; the scaffold currently uses runtime-checked agent/provider contracts and ungenerated DB clients.
- **Items to reconcile, not confirmed missing columns:** exporter/profile ownership; mandatory order/document/screening fields; quote defaults and review/message enum values; actual contents of `extracted_fields`, `summary` and seed references; existing status and event triggers. Verify any mandatory names/defaults for backend writes, quote decision policy and storage RLS with each demo role. Confirm whether order status triggers already log transitions to avoid duplicate timeline entries.
- **Live demo prerequisites:** configure keys, confirm model access, provide an allowed bank inbox, an opted-in exporter E.164 number (`profiles.phone` of the exporter's owner, or confirmed Auth phone; the iMessage assistant matches senders on it and otherwise answers as the seeded Sundaram exporter), and a receiving domain. Seeded order rows alone do not provide original PDFs. If a provider accepts delivery but storage of the receipt fails, reconcile provider receipts before retrying outside its idempotency window. This prototype is not a transactional outbox or a production credit-decision system.
