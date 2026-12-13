# Builtbyus Studio — Dependency & Change Impact Map

This document maps all file-to-file relationships, import chains, runtime interactions, and data contracts across the Builtbyus codebase. It identifies the critical files where changes carry high blast radius and defines a rigorous 7-step impact-analysis procedure.

---

## 1. File Interaction & Dependency Matrix

The matrix below illustrates which files call, import, read, or depend on each other:

| Source File | Directly Depends On / Reads | Depended On By / Called By | Blast Radius |
| :--- | :--- | :--- | :--- |
| **`netlify.toml`** | `public/` publish directory, `scripts/build-config.js`, function paths | Netlify Edge CDN, `tests/security/test-headers.js` | **CRITICAL** (Build, Routing, CSP, Headers, Redirects) |
| **`scripts/build-config.js`** | `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Netlify build (`npm run build`), `public/assets/js/analytics-config.js`, `test-analytics-api.js` | **MEDIUM** (Dashboard client config injection) |
| **`server.js`** | `netlify/functions/*.js`, `.env`, `scripts/build-config.js`, `public/` files | Local dev (`npm run dev`), `test-headers.js`, `test-browser-csp.js`, GitHub Actions CI | **CRITICAL** (Local development backbone) |
| **`public/index.html`** | `/assets/css/{global,home}.css`, `/assets/js/*.js`, `/assets/images/*`, `/.netlify/functions/submit-lead`, Tailwind CDN, GSAP | Public visitors, `test-browser-csp.js` | **HIGH** (Primary client interface & lead capture) |
| **`netlify/functions/submit-lead.js`** | `zod`, Supabase REST API, `process.env.SUPABASE_SERVICE_ROLE_KEY` | `public/assets/js/contact.js`, `server.js`, `test-function.js`, `test-behavioral.js` | **CRITICAL** (Lead ingestion pipeline) |
| **`netlify/functions/track.js`** | `@supabase/supabase-js`, `@upstash/redis`, `zod` | `public/assets/js/analytics-tracker.js`, `server.js`, `test-analytics.js` | **HIGH** (Analytics data ingestion) |
| **`netlify/functions/analytics.js`** | `@supabase/supabase-js`, Supabase RPC `get_analytics_summary` | `public/assets/js/analytics-dashboard.js`, `server.js`, `test-analytics-api.js` | **MEDIUM** (Internal dashboard API) |
| **`public/analytics.html`** | `@supabase/supabase-js` (CDN), `dashboard.css`, `analytics-config.js`, `analytics-dashboard.js`, `/.netlify/functions/analytics` | Internal agency members | **LOW** (Isolated private dashboard) |
| **`public/assets/js/analytics-tracker.js`** | Browser `localStorage`, `/.netlify/functions/track` | `public/index.html` | **LOW** (Fails silently on errors) |
| **`database/schemas/project_leads.sql`** | PostgreSQL DB engine | `database/migrations/01_harden_project_leads.sql`, `test-rls-schema.js`, Supabase DB | **CRITICAL** (Database schema & RLS perimeter) |
| **`database/schemas/analytics_events.sql`** | PostgreSQL DB engine | Supabase DB | **MEDIUM** (Analytics DB schema) |
| **`database/schemas/analytics_rpc.sql`** | `public.analytics_events` table | `netlify/functions/analytics.js` | **MEDIUM** (Dashboard aggregation) |
| **`package.json`** | Runtime `dependencies` & test `devDependencies` (`puppeteer-core`) | npm CLI, `package-lock.json`, CI workflow, all JS files | **CRITICAL** (Runtime scripts & packages) |
| **`package-lock.json`** | `package.json` | `npm ci`, GitHub Actions CI | **HIGH** (Deterministic dependency lock) |
| **`.env.example`** | N/A (Documentation template) | `tests/security/test-secrets-audit.js`, new developers | **LOW** (Configuration template) |
| **`tests/security/run-all.js`** | All `tests/security/*.js` modules | `package.json` (`test:security`), CI runner | **HIGH** (Quality gate) |

---

## 2. High Blast Radius Files (Critical Impact Points)

A change in any of the following 5 files directly impacts multiple subsystems. Exercise extreme care and run the full regression test suite before committing edits to these files:

### 1. `netlify.toml`
- **Why It Is Critical:** Defines Content Security Policy (CSP), HTTP security headers, clean URL rewrites, and static asset caching.
- **Potential Cascading Failures:**
  - An accidental syntax error in CSP will block Tailwind CSS, GSAP, or Google Fonts globally, breaking layout and visual presentation across the entire website.
  - Removing or altering the redirect rules (`/privacy`, `/terms`) will cause incoming visitor links and search engine crawlers to receive HTTP 404 errors.
  - Misconfiguring headers will fail the automated CI security audit (`test-headers.js`).

### 2. `server.js`
- **Why It Is Critical:** Serves as the single development runtime for all local development, manual browser testing, and automated security CI jobs.
- **Potential Cascading Failures:**
  - A crash or syntax error halts all local developer workflows.
  - Breaking the local function dispatcher (`/.netlify/functions/*`) breaks local form testing and causes test suites to fail.
  - Tampering with the MIME types dictionary results in CSS and JS files being served as plain text or octet-streams, breaking browser rendering.

### 3. `netlify/functions/submit-lead.js`
- **Why It Is Critical:** The sole revenue/business ingestion pipeline of the studio.
- **Potential Cascading Failures:**
  - Changing the Zod schema (`LeadSchema`) out of sync with `index.html` causes valid user form submissions to be rejected with HTTP 400.
  - Changing payload keys out of sync with `database/schemas/project_leads.sql` causes database constraint violations and HTTP 502 errors.
  - A runtime exception prevents customer inquiries from reaching the database.

### 4. `database/schemas/project_leads.sql` / `database/migrations/01_harden_project_leads.sql`
- **Why It Is Critical:** Defines database-level CHECK constraints, triggers, and zero-trust Row Level Security (RLS) policies.
- **Potential Cascading Failures:**
  - Relaxing RLS policies could inadvertently expose submitted lead contact information to anonymous scrapers.
  - Tightening length or regex constraints without updating `submit-lead.js` causes database rejection of valid leads.
  - Breaking the trigger `enforce_lead_defaults()` halts lead row creation.

### 5. `package.json`
- **Why It Is Critical:** Manages all executable npm scripts and dependency version boundaries.
- **Potential Cascading Failures:**
  - Renaming or altering `test:security` breaks GitHub Actions CI.
  - Incompatible major version bumps of `@supabase/supabase-js` or `zod` break serverless function execution.

---

## 3. Practical Impact-Analysis Procedure

Follow this systematic 7-step procedure whenever modifying a function, route, variable, component, or file:

```mermaid
flowchart TD
    Step1["Step 1: Find All Code References<br/>(ripgrep / Select-String across codebase)"]
    Step2["Step 2: Map Callers & Upstream/Downstream Dependencies"]
    Step3["Step 3: Identify Impacted Test Suites"]
    Step4["Step 4: Formulate Minimal Targeted Change"]
    Step5["Step 5: Execute Targeted Subsystem Test"]
    Step6["Step 6: Execute Full Security Regression Suite<br/>(npm run test:security)"]
    Step7["Step 7: Perform Detailed Git Diff Review<br/>(git diff)"]

    Step1 --> Step2 --> Step3 --> Step4 --> Step5 --> Step6 --> Step7
```

### Step 1: Find All References
Search the entire workspace for the symbol, route, function, or element ID being altered:
```powershell
# In PowerShell:
Get-ChildItem -Recurse -Exclude node_modules, .git | Select-String -Pattern "leadSubmitBtn"
```

### Step 2: Identify Callers and Dependencies
- **Upstream:** What calls this component? (e.g. `public/assets/js/contact.js` calls `submit-lead.js`).
- **Downstream:** What does this component call? (e.g. `submit-lead.js` calls Supabase REST API).
- **Contracts:** Are data contracts (field names, types, length boundaries, enums) synchronized across both sides?

### Step 3: Identify Relevant Tests
Identify which test in `/tests/security/` exercises this code:
- Headers/CSP changes -> `test-headers.js` and `test-browser-csp.js`
- Lead submission changes -> `test-function.js` and `test-behavioral.js`
- Tracking changes -> `test-analytics.js`
- Analytics API changes -> `test-analytics-api.js`
- Database schema changes -> `test-rls-schema.js`
- Dependency/credential changes -> `test-secrets-audit.js`

### Step 4: Make the Smallest Appropriate Change
- Make the minimal necessary modification.
- Never refactor unrelated code simultaneously.
- Preserve existing comments and docstrings.

### Step 5: Run Targeted Tests
Run the specific test module directly:
```powershell
node tests/security/test-function.js
```

### Step 6: Run Broader Regression & Security Tests
Verify that the change has not introduced unintended side effects:
```powershell
npm run test:security
```
Ensure the suite completes with **0 failed**.

### Step 7: Review the Final Diff Before Committing
```powershell
git diff
```
Verify every changed line against your original intent. Confirm no secrets, temporary debug code, or accidental formatting changes are present.
