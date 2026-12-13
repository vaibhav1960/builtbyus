# Builtbyus Studio — Project Architecture Guide

This document describes the end-to-end software architecture of **Builtbyus Studio**, detailing the frontend, backend serverless functions, database tier, security perimeter, and data flows with verified facts from the codebase.

---

## 1. High-Level System Architecture

Builtbyus Studio is designed as a **jamstack web application with a zero-trust serverless backend**. The frontend is a static web application hosted on Netlify's global CDN Edge, utilizing modern client-side styling (Tailwind CSS) and animation libraries (GSAP). All persistent data operations are mediated through Netlify Serverless Functions running on Node.js. Direct database access from the browser is completely revoked.

```mermaid
flowchart TD
    subgraph ClientTier["Client Tier (Web Browser)"]
        Browser["User Browser"]
        MainSite["public/index.html (Marketing & Lead Form)"]
        Tracker["public/assets/js/analytics-tracker.js (Beacon)"]
        Dashboard["public/analytics.html (Internal Dashboard)"]
    end

    subgraph EdgeTier["Edge CDN & Routing Tier"]
        NetlifyEdge["Netlify CDN Edge Router"]
        LocalServer["server.js (Local Node.js Dev Server)"]
        SecHeaders["Security Headers (CSP, HSTS, XFO, nosniff, COOP, CORP)"]
    end

    subgraph ComputeTier["Compute Tier (Serverless Functions)"]
        SubmitLead["netlify/functions/submit-lead.js<br/>(Zod Validation & Lead Ingestion)"]
        TrackFunc["netlify/functions/track.js<br/>(Rate Limiting & Pageview Ingestion)"]
        AnalyticsFunc["netlify/functions/analytics.js<br/>(JWT Auth & Metrics Aggregator)"]
    end

    subgraph ExternalTier["External Infrastructure"]
        UpstashRedis["Upstash Redis (Rate Limiting)"]
        SupabaseAuth["Supabase Auth Service (JWT Issuer)"]
    end

    subgraph DatabaseTier["Database Tier (Supabase PostgreSQL)"]
        Postgres[(PostgreSQL Instance)]
        RLS["Row Level Security (Zero Public Policies)"]
        Triggers["Triggers (enforce_lead_defaults, enforce_analytics_defaults)"]
        Tables["Tables: public.project_leads, public.analytics_events"]
        RPC["RPC: get_analytics_summary()"]
    end

    %% Flow connections
    Browser --> MainSite
    Browser --> Tracker
    Browser --> Dashboard

    MainSite --"HTTP POST /.netlify/functions/submit-lead"--> NetlifyEdge
    Tracker --"HTTP POST /.netlify/functions/track (sendBeacon)"--> NetlifyEdge
    Dashboard --"HTTP GET /.netlify/functions/analytics (Bearer JWT)"--> NetlifyEdge

    NetlifyEdge --> SecHeaders
    NetlifyEdge --> SubmitLead
    NetlifyEdge --> TrackFunc
    NetlifyEdge --> AnalyticsFunc

    TrackFunc <--"Atomic IP Counter (60 req/min)"--> UpstashRedis
    AnalyticsFunc <--"Verify User Token (getUser)"--> SupabaseAuth

    SubmitLead --"HTTPS POST /rest/v1/project_leads<br/>[SUPABASE_SERVICE_ROLE_KEY]"--> Postgres
    TrackFunc --"Supabase SDK insert analytics_events<br/>[SUPABASE_SERVICE_ROLE_KEY]"--> Postgres
    AnalyticsFunc --"Supabase SDK RPC get_analytics_summary<br/>[SUPABASE_SERVICE_ROLE_KEY]"--> Postgres

    Postgres --- RLS
    Postgres --- Triggers
    Postgres --- Tables
    Postgres --- RPC
```

---

## 2. Frontend Architecture

### Technology & Asset Strategy
- **Core Markup:** Static HTML5 served strictly from `public/` (`public/index.html`, `public/privacy.html`, `public/terms.html`, `public/analytics.html`, `public/404.html`).
- **Modular Styling:** Shared CSS tokens & typography in `public/assets/css/global.css`, homepage animations/navbar styles in `public/assets/css/home.css`, legal/error base in `public/assets/css/legal.css`, and dashboard styles in `public/assets/css/dashboard.css`, paired with Tailwind CSS Play CDN (`https://cdn.tailwindcss.com`).
- **Modular Scripts:** Homepage scripts extracted in deterministic load order (`navigation.js`, `contact.js`, `animations.js`, `main.js`, `analytics-tracker.js`), plus build-time configured `analytics-config.js` (generated from public `SUPABASE_URL`/`SUPABASE_ANON_KEY` via `scripts/build-config.js`) and `analytics-dashboard.js` for the dashboard. No client-side Supabase access exists on public marketing pages.
- **Typography:** Custom Google Fonts preconnected and loaded from Google Fonts CDN (`Lilita One`, `Isometra`, `Archivo`, `Space Grotesk`).
- **Animation Framework:** GSAP 3.12.5 and ScrollTrigger loaded via cdnjs for entrance animations, 3D character tickers, and card interactions.
- **Asset Layout:** Media files are organized under `public/assets/images/` (`branding/`, `icons/`, `social/`, `portfolio/`), with unreferenced legacy assets backed up externally and removed from the working repository.

### Component Structure in `index.html`
1. **Header & Navigation:** Sticky brand bar with interactive navigation links and contact triggers.
2. **Hero Section:** Dynamic entrance timeline dropping brand badges from above with physics bounce and rolling 3D flip text.
3. **Services & Philosophy:** Feature breakdowns highlighting design, websites, and performance social ads.
4. **Portfolio Showcase:** Verified portfolio case cards (`SOLE.`, `ViralMinds Digital`, `Trisha Jewellers`, `THE STORE`) loading images from `/assets/images/portfolio/`.
5. **Team Section:** "The People Behind the Madness" showcasing core team members in a 4-card neo-brutalist grid with thick black borders, offset box-shadows, and social links.
6. **Lead Capture Modal:** An accessible dialog capturing prospect name, phone with country code, email, desired service category, and project specifications.
7. **Cookie & Privacy Banner:** Explicit cookie consent manager that activates tracking only upon user interaction or consent.

---

## 3. Backend & Compute Architecture

The backend operates entirely on **Netlify Serverless Functions**, which execute as stateless Node.js functions triggered by HTTP requests.

### 1. Lead Submission Function (`netlify/functions/submit-lead.js`)
- **HTTP Method Gate:** Accepts only `POST`; rejects `GET`, `PUT`, `DELETE` with `405 Method Not Allowed`.
- **Credential Verification:** Checks for `process.env.SUPABASE_SERVICE_ROLE_KEY`. If missing, immediately halts with `500 Server Configuration Error`.
- **Validation Engine:** Employs **Zod** (`z.object({ ... }).strict()`) to validate:
  - `name`: 1 to 100 characters.
  - `email`: Valid format, lowercased, max 255 characters (optional).
  - `phone`: 7 to 30 characters (optional).
  - Requires at least one contact method (`email` or `phone`).
  - `budget` & `timeline`: Strict enums matching allowed business tiers.
  - `message` & `details`: String bounds up to 2000 characters.
  - Rejects unknown fields (`strict()`) to prevent parameter tampering.
- **Database Client:** Uses native Node.js `https.request` directly to the Supabase PostgREST API (`/rest/v1/project_leads`), passing the `service_role` key in the `apikey` and `Authorization` headers.

### 2. Privacy Tracking Function (`netlify/functions/track.js`)
- **Payload Bound:** Rejects raw bodies exceeding 2048 bytes with `413 Payload Too Large`.
- **Rate Limiting:** Connects to **Upstash Redis** (via `@upstash/redis`) using the client's authoritative IP (`x-nf-client-connection-ip`). Limits requests to **60 requests per IP per minute**. If rate limiting is unavailable in production, fails closed with `503 Service Unavailable`.
- **Storage:** Inserts `{ visitor_id, path }` into `public.analytics_events` using `@supabase/supabase-js`.

### 3. Analytics Reporting Function (`netlify/functions/analytics.js`)
- **HTTP Method:** Allows only `GET` (405 on other methods).
- **Authentication:** Parses incoming `Authorization: Bearer <token>` header and verifies session authenticity using `supabase.auth.getUser(token)`.
- **Authorization Allowlist:** Compares user email against `process.env.AUTHORIZED_EMAILS`. Returns `403 Forbidden` if unauthorized.
- **Aggregation:** Invokes database stored procedure `get_analytics_summary({ tz: 'Asia/Kolkata' })` to aggregate traffic metrics over 30 days without fetching raw rows.

### 4. Local Development Server (`server.js`)
- Native Node.js `http.createServer` (zero external dependencies).
- Automatically reads `.env` on launch.
- Routes local requests to `/.netlify/functions/*` into the serverless function handlers.
- Serves static files exclusively from `public/` with symlink containment, dotfile blocking, clean `.html` resolution, and strict path traversal protection (`resolvePublicFile`).
- Applies all production security headers (`CSP`, `HSTS`, `nosniff`, `SAMEORIGIN`, etc.) identical to `netlify.toml`, plus `/analytics*` `noindex, nofollow` and `301` legacy asset redirects.

---

## 4. Database Architecture & SQL Functions

The data tier is hosted on **Supabase PostgreSQL**. Access is governed by **strict Row Level Security (RLS)** with zero public access policies.

```mermaid
erDiagram
    PROJECT_LEADS {
        bigint id PK "Identity Generated Always"
        timestamptz created_at "Default NOW()"
        text name "CHECK length 1..100"
        text phone "CHECK length 7..30"
        text email "CHECK email regex"
        text services "CHECK max 200"
        text details "CHECK max 2000"
        text message "CHECK max 2000"
        text budget "CHECK allowed enum"
        text timeline "CHECK allowed enum"
        text status "CHECK status enum, Default 'new'"
    }

    ANALYTICS_EVENTS {
        bigint id PK "Identity Generated Always"
        timestamptz created_at "Default NOW()"
        text visitor_id "CHECK length 1..100"
        text path "CHECK length 1..255"
    }
```

### Table 1: `public.project_leads`
- Stores incoming prospect inquiries submitted via the website brief form.
- **Integrity Constraints:**
  - `chk_project_leads_status`: Restricted to `'new'`, `'contacted'`, `'qualified'`, `'converted'`, `'archived'`.
  - `chk_project_leads_budget`: Nullable, restricted to `'Under $5,000'`, `'$5,000 - $10,000'`, `'$10,000 - $25,000'`, `'$25,000+'`.
  - `chk_project_leads_timeline`: Nullable, restricted to `'ASAP'`, `'1-3 months'`, `'3-6 months'`, `'Flexible'`.
  - `chk_project_leads_name`: String length between 1 and 100 characters.
  - `chk_project_leads_phone`: Nullable, string length between 7 and 30 characters.
  - `chk_project_leads_email`: Nullable, validated by regex `^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$`.
- **Database Trigger:** `trg_enforce_lead_defaults`
  - Fires `BEFORE INSERT` for each row.
  - Calls `enforce_lead_defaults()`.
  - Enforces `NEW.status := 'new'` and `NEW.created_at := NOW()`, overriding any caller attempts to inject custom status or timestamp values. Trims whitespace and lowercases emails.
- **Row Level Security (RLS):**
  - RLS is **ENABLED**.
  - **Zero public policies exist.** Both `anon` and `authenticated` roles have all permissions revoked (`REVOKE ALL ON public.project_leads FROM anon, authenticated`).
  - Access is granted exclusively to `service_role`, which bypasses RLS in PostgreSQL.

### Table 2: `public.analytics_events`
- Stores anonymous page visits.
- **Integrity Constraints:** `chk_analytics_path` (length 1..255) and `chk_analytics_visitor_id` (length 1..100).
- **Database Trigger:** `trg_enforce_analytics_defaults` forces `created_at = NOW()` and trims text.
- **RLS:** Enabled with zero public policies. Permissions revoked from `anon` and `authenticated`, granted to `service_role`.

### Stored Procedure: `public.get_analytics_summary(tz TEXT)`
- PL/pgSQL function aggregating events over the past 30 days.
- Truncates timestamps to calendar days in the specified timezone (default `'Asia/Kolkata'`).
- Calculates `page_views` (`COUNT(*)`) and `unique_visitors` (`COUNT(DISTINCT visitor_id)`).
- Revoked from `public`, `anon`, `authenticated`; granted exclusively to `service_role`.

---

## 5. End-to-End Traced Feature Flows

### Feature Flow 1: Submitting a Project Lead Brief

```mermaid
sequenceDiagram
    autonumber
    actor User as Prospective Client
    participant Form as index.html (Form JS)
    participant CDN as Netlify Edge CDN
    participant Func as netlify/functions/submit-lead.js
    participant DB as Supabase PostgreSQL

    User->>Form: Fills Name, Phone, Email, Service, Details & Clicks Submit
    Form->>Form: validateLeadForm() validates inputs locally
    Form->>CDN: POST /.netlify/functions/submit-lead (JSON payload)
    CDN->>Func: Dispatches event with client connection IP
    Func->>Func: Verifies HTTP method is POST (else 405)
    Func->>Func: Verifies SUPABASE_SERVICE_ROLE_KEY exists in env (else 500)
    Func->>Func: LeadSchema.safeParse(rawBody) validates constraints (else 400)
    Func->>DB: HTTPS POST /rest/v1/project_leads [Bearer service_role]
    DB->>DB: trg_enforce_lead_defaults forces status='new' & created_at=NOW()
    DB->>DB: CHECK constraints validate field boundaries
    DB-->>Func: HTTP 201 Created
    Func-->>Form: HTTP 201 { success: true, message: '...' }
    Form->>Form: Closes modal, resets form, displays toast notification
    Form-->>User: Visual success confirmation displayed
```

### Feature Flow 2: Recording an Anonymous Pageview

```mermaid
sequenceDiagram
    autonumber
    actor Visitor as Website Visitor
    participant Browser as analytics.js
    participant Edge as Netlify CDN
    participant Track as netlify/functions/track.js
    participant Redis as Upstash Redis
    participant DB as Supabase PostgreSQL

    Visitor->>Browser: Loads any public website page
    Browser->>Browser: Checks path (exits if path starts with /analytics)
    Browser->>Browser: Reads or generates bu_vid in localStorage
    Browser->>Edge: navigator.sendBeacon('/.netlify/functions/track', data)
    Edge->>Track: Passes request with x-nf-client-connection-ip
    Track->>Track: Validates payload length < 2KB & Zod schema
    Track->>Redis: INCR rl:track:<IP> (60s sliding window)
    Redis-->>Track: Return request count (rejection if > 60)
    Track->>DB: supabase.from('analytics_events').insert(...)
    DB-->>Track: Success
    Track-->>Browser: HTTP 200 { success: true }
```

### Feature Flow 3: Agency Dashboard Authentication & Reporting

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Agency Team Member
    participant UI as analytics.html
    participant SupaAuth as Supabase Auth Service
    participant API as netlify/functions/analytics.js
    participant DB as Supabase PostgreSQL

    Admin->>UI: Enters Email & Password on Dashboard
    UI->>SupaAuth: supabase.auth.signInWithPassword({ email, password })
    SupaAuth-->>UI: Returns Session with JWT access_token
    UI->>API: GET /.netlify/functions/analytics [Authorization: Bearer <token>]
    API->>SupaAuth: supabase.auth.getUser(token) to verify identity
    SupaAuth-->>API: Returns verified user object
    API->>API: Checks if user.email in process.env.AUTHORIZED_EMAILS
    alt Not in allowlist
        API-->>UI: HTTP 403 Forbidden
        UI-->>Admin: Displays "Access Denied: Not in Allowlist"
    else Authorized Team Member
        API->>DB: supabase.rpc('get_analytics_summary', { tz: 'Asia/Kolkata' })
        DB-->>API: Returns aggregated daily JSON stats
        API->>API: Calculates Today & 7-Day unique visitors & page views
        API-->>UI: HTTP 200 { metrics: { ... }, chart_data: [ ... ] }
        UI->>UI: Renders metric stat cards and CSS bar chart
    end
```

---

## 6. Security Architecture & Content Security Policy

### Production Security Headers
Configured in both `netlify.toml` (for production) and `server.js` (for local development):

| Header | Production Directive / Value | Purpose |
| :--- | :--- | :--- |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains; preload` | Forces HTTPS communication for 1 full year. |
| `Content-Security-Policy` | Detailed in table below | Strict whitelist restricting resource sources. |
| `X-Content-Type-Options` | `nosniff` | Blocks MIME-type sniffing. |
| `X-Frame-Options` | `SAMEORIGIN` | Mitigates clickjacking framing attacks. |
| `X-XSS-Protection` | `1; mode=block` | Legacy XSS filter activation. |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Protects referrer privacy across external origins. |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=()` | Disables sensitive browser hardware APIs. |
| `Cross-Origin-Opener-Policy` | `same-origin` | Isolates browsing context from external popups. |
| `Cross-Origin-Resource-Policy` | `same-origin` | Prevents other domains from reading local assets. |

### Content Security Policy (CSP) Directives Breakdown
```
default-src 'self';
script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net;
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
font-src 'self' https://fonts.gstatic.com data:;
img-src 'self' data: https://builtbyus.co.in https://builtbyus.dev;
connect-src 'self';
frame-src 'self';
frame-ancestors 'self';
base-uri 'self';
form-action 'self';
object-src 'none';
```
- **`connect-src 'self'`**: Crucial architectural constraint across marketing pages (`/*`). Browsers are permitted to send network requests **exclusively** to the origin domain (`/.netlify/functions/*`).
- **`/analytics*` Dashboard CSP Override**: Only `/analytics` and `/analytics.html` extend `connect-src` with the exact Supabase Auth origin (`https://nirtydxacoujcbrbztyo.supabase.co`, zero wildcards) and apply `X-Robots-Tag: noindex, nofollow`.
- **`script-src`**: Strictly limited to local domain, Tailwind CDN, and cdnjs (for GSAP).
- **`object-src 'none'`**: Disallows Flash and legacy browser plugin objects.

---

## 7. Status of Documented vs Implemented Features

To ensure complete documentation accuracy, the table below distinguishes between **verified code implementations** and **planned or documented specifications**:

| Feature | Code Status | Verification Details |
| :--- | :--- | :--- |
| Zod Input Validation | **Active Implementation** | Implemented in `netlify/functions/submit-lead.js` and `track.js`. |
| Strict Supabase RLS | **Active Implementation** | Enforced in `database/schemas/project_leads.sql` and `database/migrations/`. Verified in tests. |
| Exclusive Service Role DB Write | **Active Implementation** | Functions authenticate exclusively with `SUPABASE_SERVICE_ROLE_KEY`. |
| Anonymous Client DB Revocation | **Active Implementation** | Anon role has zero table/sequence permissions. |
| Node.js Local Dev Server | **Active Implementation** | `server.js` serves strictly from `public/` and mirrors Netlify function routes and headers. |
| Upstash Redis Rate Limiting | **Active Implementation in `track.js`** | Implemented in `netlify/functions/track.js` (60 req/min). |
| Upstash Redis in `submit-lead.js` | **Historically Removed** | Previously present in git history; simplified in favor of direct Zod validation + DB write. |
| Cloudflare Turnstile Verification | **Historically Removed** | Removed from frontend and `submit-lead.js` prior to restructuring. |
| Dashboard Email Allowlist Auth | **Active Implementation** | Implemented in `netlify/functions/analytics.js` (`AUTHORIZED_EMAILS`). |

---

## 8. Build, Startup, Testing, and Deployment Lifecycles

### 1. Local Development Lifecycle
1. Developer runs `npm run dev`.
2. `server.js` starts on `http://localhost:3000`.
3. Injects security headers and sets `Cache-Control: no-cache` for instant reloading.
4. Internal router handles static files and serverless functions simultaneously.

### 2. Testing Lifecycle
1. Developer or CI runs `npm run test:security`.
2. `tests/security/run-all.js` executes:
   - Header, isolation & analytics directive checks (`test-headers.js`)
   - Headless browser CSP validation (`test-browser-csp.js`)
   - Unit function validation (`test-function.js`)
   - Analytics unit tests (`test-analytics.js`)
   - Mocked API authorization tests (`test-analytics-api.js`)
   - Live RLS probing (`test-rls-schema.js`)
   - Behavioral input constraint tests (`test-behavioral.js`)
   - Secret leakage and dependency audit (`test-secrets-audit.js`)

### 3. Continuous Integration Lifecycle (GitHub Actions)
1. Triggered on push/PR to `main` or `master`.
2. Installs dependencies via `npm ci`.
3. Starts `node server.js &`.
4. Runs `npm run test:security`.
5. Fails pipeline if any test fails or vulnerable dependency is detected.

### 4. Production Deployment Lifecycle (Netlify)
1. Code pushed to GitHub repository.
2. Netlify publishes strictly from `public/` (`publish = "public"`).
3. Netlify automatically packages JavaScript files under `netlify/functions/` as AWS Lambda functions.
4. Injects environment variables configured in Netlify Site Settings.
5. Deploys to global edge CDN with `netlify.toml` headers and redirect rules active.
