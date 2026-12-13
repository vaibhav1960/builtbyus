# BuiltByUs Studio — Deployment & Operations Guide

This guide consolidates all deployment prerequisites, Netlify configuration, Supabase schema setup, analytics configuration, and security checklists.

---

## 1. Netlify Build & Hosting Settings

Configured in `netlify.toml`:

- **Build command:** `node scripts/build-config.js` (generates public dashboard auth config from env vars)
- **Publish directory:** `public`
- **Functions directory (`node_bundler = "esbuild"`):** `netlify/functions`
- **Clean URL rewrites (`200`):** `/privacy` -> `/privacy.html`, `/terms` -> `/terms.html`, `/analytics` -> `/analytics.html`
- **Legacy asset redirects (`301`):** Root image paths (`/logo.png`, `/navbar-logo.png`, `/favicon.svg`, `/favicon.png`, `/og-image.png`, `/analytics.js`, `/work/*.png`) redirect to `/assets/...`
- **Custom 404 fallback (`404`):** `/*` -> `/404.html`

---

## 2. Required Netlify Environment Variables

Configure these in **Netlify Dashboard -> Site configuration -> Environment variables**:

| Variable | Required For | Notes |
| :--- | :--- | :--- |
| `SUPABASE_URL` | `build-config`, `submit-lead`, `track`, `analytics` | `https://nirtydxacoujcbrbztyo.supabase.co` |
| `SUPABASE_ANON_KEY` | `build-config` | Public `anon` / `sb_publishable_` key injected into `public/assets/js/analytics-config.js` at build time. Safe for browser exposure; never place `service_role` here. |
| `SUPABASE_SERVICE_ROLE_KEY` | `submit-lead`, `track`, `analytics` | Server-side secret only (`service_role` or `sb_secret_`). Never use `sb_publishable_` and never expose in `public/`. |
| `UPSTASH_REDIS_REST_URL` | `track` | Upstash Redis REST URL for IP rate limiting (60 req/min). Fail-closed (`503`) in production if missing. |
| `UPSTASH_REDIS_REST_TOKEN` | `track` | Upstash Redis REST token. |
| `AUTHORIZED_EMAILS` | `analytics` | Comma-separated allowlist of team member emails permitted to access dashboard metrics. |

---

## 3. Supabase Database & Security Setup

Run SQL scripts in **Supabase Dashboard -> SQL Editor -> New Query**:

1. **Lead Capture Schema & RLS:** Run [`database/schemas/project_leads.sql`](../database/schemas/project_leads.sql) (or [`database/migrations/01_harden_project_leads.sql`](../database/migrations/01_harden_project_leads.sql)).
2. **Forward Idempotent Column Alignment:** Run [`database/migrations/03_ensure_project_leads_columns.sql`](../database/migrations/03_ensure_project_leads_columns.sql) so `services`, `details`, `message`, `budget`, and `timeline` exist cleanly and `phone` permits `NULL` even if `project_leads` was created from an earlier table definition.
3. **Revoke Legacy Anon Permissions (if migrating an older project):** Run [`database/migrations/02_revoke_anon_direct_insert.sql`](../database/migrations/02_revoke_anon_direct_insert.sql).
4. **Analytics Table & RPC:** Run [`database/schemas/analytics_events.sql`](../database/schemas/analytics_events.sql) followed by [`database/schemas/analytics_rpc.sql`](../database/schemas/analytics_rpc.sql).
5. **Supabase Auth Hardening:**
   - Under **Authentication -> Providers -> Email**, turn **Allow new users to sign up** to **OFF**.
   - Under **Attack Protection**, enable leaked password protection (**ON**).

### Maintenance Script Warning (`cleanup.sql`)

`database/maintenance/cleanup.sql` executes `DELETE FROM public.project_leads` for old security test rows. **Never run automatically.** Preview matching rows first and execute manually in the Supabase SQL Editor only when cleaning audit rows.

---

## 4. Analytics Dashboard Client Configuration

[`public/assets/js/analytics-config.js`](../public/assets/js/analytics-config.js) ships checked-in with empty strings (`supabaseUrl: ""`, `supabaseAnonKey: ""`) so no project credentials are committed to source control. At build time (`netlify.toml`), `node scripts/build-config.js` populates [`public/assets/js/analytics-config.js`](../public/assets/js/analytics-config.js) exclusively from `SUPABASE_URL` and `SUPABASE_ANON_KEY` (and exits non-zero if a `service_role` or `sb_secret_` key is mistakenly passed). Locally, `server.js` serves `/assets/js/analytics-config.js` dynamically from environment variables.

Before using `/analytics`:
1. Set **SUPABASE_URL** and **SUPABASE_ANON_KEY** (never `service_role` or `sb_secret_`) in Netlify Environment Variables and trigger a rebuild.
2. Ensure `AUTHORIZED_EMAILS` in Netlify contains your admin account email created in Supabase Auth.
3. `netlify.toml` and `server.js` apply an explicit `/analytics*` `Content-Security-Policy` rule with `connect-src 'self' https://nirtydxacoujcbrbztyo.supabase.co` and `X-Robots-Tag: noindex, nofollow`, while all marketing pages retain strict `connect-src 'self'`.

---

## 5. Account, Operations & Production 502 Triage

- Enable **Two-Factor Authentication (2FA)** on GitHub, Netlify, Supabase, and Upstash accounts.
- If `POST /.netlify/functions/submit-lead` returns HTTP `502` (`Database service was unable to save the brief`):
  1. **Inspect Netlify Function logs (manual dashboard step):** Open **Netlify Dashboard -> Site -> Logs -> Functions -> `submit-lead`** (or run `netlify logs:functions submit-lead` after authenticating Netlify CLI) and submit one controlled enquiry to locate the correlated log entry `[submit-lead:<reqId>]`.
  2. **Interpret the PII-free failure classification logged by `submit-lead.js`:**
     - `AUTH_INVALID_KEY` / HTTP `401`/`403`: Verify `SUPABASE_SERVICE_ROLE_KEY` in Netlify Site configuration contains a valid `service_role` JWT or `sb_secret_` key for `SUPABASE_URL` (no trailing quotes/newlines; never use `sb_publishable_` or `anon`).
     - `SCHEMA_COLUMN_MISMATCH` (`42703` / `PGRST204`) or `TABLE_NOT_FOUND` (`42P01` / `PGRST205`): Run `database/migrations/03_ensure_project_leads_columns.sql` (and `01_harden_project_leads.sql`) in Supabase SQL Editor and verify columns (`id, created_at, name, phone, email, service, services, details, message, budget, timeline, status`) via `SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'project_leads';`.
     - `PERMISSION_OR_RLS_DENIED` (`42501`): Re-apply `GRANT ALL ON public.project_leads TO service_role;` and `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;`.
     - `CONSTRAINT_VIOLATION` (`23514` / `23502` / `22P02`): Verify Zod enum/bounds alignment and trigger `enforce_lead_defaults()`.
  3. Server logs intentionally omit customer names, phones, emails, payloads, tokens, and API keys.
