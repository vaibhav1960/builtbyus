 # BuiltByUs Studio — Project Restructuring, Cleanup & Security Audit Report

**Website:** `https://builtbyus.co.in/`  
**Branch:** `refactor/project-restructuring` (branched cleanly from `main` @ `7820c31`; nothing pushed or deployed)  
**Date:** December 7, 2026

---

## 1. Original Folder Structure

```text
e:\newbuisness\ (publish = ".")
├── .github/workflows/security.yml
├── docs/
│   ├── API_DATABASE_REFERENCE.md
│   ├── ARCHITECTURE.md
│   ├── COMMANDS.md
│   ├── DEBUGGING_GUIDE.md
│   ├── DEPENDENCY_MAP.md
│   ├── FILE_REFERENCE.md
│   ├── README.md
│   ├── TECH_STACK.md
│   └── TESTING_SECURITY.md
├── migrations/
│   ├── 01_harden_project_leads.sql
│   └── 02_revoke_anon_direct_insert.sql
├── netlify/functions/
│   ├── analytics.js
│   ├── submit-lead.js
│   └── track.js
├── saved_sections/
│   └── straight-from-the-dm.html
├── security-tests/
│   ├── run-all.js
│   ├── test-analytics-api.js
│   ├── test-analytics.js
│   ├── test-behavioral.js
│   ├── test-browser-csp.js
│   ├── test-function.js
│   ├── test-headers.js
│   ├── test-rls-schema.js
│   └── test-secrets-audit.js
├── work/
│   ├── clay-and-glaze.jpg
│   ├── jmc-interiors.png
│   ├── pashupati.jpg
│   ├── sole.png
│   ├── thrillhikers.jpg
│   ├── trisha-jewellers.png
│   ├── washed.png
│   └── woody-tales.jpg
├── .env.example
├── .gitleaksignore
├── .gitignore
├── 404.html
├── MANUAL_STEPS.md
├── PROJECT_COMPLETE_GUIDE.txt
├── PROJECT_DOCUMENTATION.md
├── analytics.html
├── analytics.js
├── architecture_diagram.md
├── cleanup.sql
├── favicon.png
├── favicon.svg
├── google23ae8870b67e05f9.html
├── index.html
├── logo.png
├── navbar-logo.png
├── netlify.toml
├── og-image.png
├── og-image.svg
├── package-lock.json
├── package.json
├── privacy.html
├── robots.txt
├── server.js
├── sitemap.xml
├── supabase-analytics-rpc.sql
├── supabase-analytics-schema.sql
├── supabase-config.js
├── supabase-schema.sql
└── terms.html
```

---

## 2. Final Folder Structure

```text
e:\newbuisness\ (publish = "public")
├── .github/workflows/
│   └── security.yml
├── public/
│   ├── 404.html
│   ├── analytics.html
│   ├── google23ae8870b67e05f9.html
│   ├── index.html
│   ├── privacy.html
│   ├── robots.txt
│   ├── sitemap.xml
│   ├── terms.html
│   └── assets/
│       ├── css/
│       │   ├── dashboard.css
│       │   ├── global.css
│       │   ├── home.css
│       │   └── legal.css
│       ├── images/
│       │   ├── branding/
│       │   │   ├── logo.png
│       │   │   └── navbar-logo.png
│       │   ├── icons/
│       │   │   ├── favicon.png
│       │   │   └── favicon.svg
│       │   ├── portfolio/
│       │   │   ├── jmc-interiors.png
│       │   │   ├── sole.png
│       │   │   ├── trisha-jewellers.png
│       │   │   └── washed.png
│       │   └── social/
│       │       └── og-image.png
│       └── js/
│           ├── analytics-dashboard.js
│           ├── analytics-tracker.js
│           ├── animations.js
│           ├── contact.js
│           ├── main.js
│           └── navigation.js
├── netlify/functions/
│   ├── analytics.js
│   ├── submit-lead.js
│   └── track.js
├── database/
│   ├── maintenance/
│   │   └── cleanup.sql
│   ├── migrations/
│   │   ├── 01_harden_project_leads.sql
│   │   └── 02_revoke_anon_direct_insert.sql
│   └── schemas/
│       ├── analytics_events.sql
│       ├── analytics_rpc.sql
│       └── project_leads.sql
├── archive/
│   ├── branding-sources/
│   │   └── og-image.svg
│   ├── portfolio-legacy/
│   │   ├── clay-and-glaze.jpg
│   │   ├── pashupati.jpg
│   │   ├── thrillhikers.jpg
│   │   └── woody-tales.jpg
│   └── saved_sections/
│       └── straight-from-the-dm.html
├── tests/security/
│   ├── run-all.js
│   ├── test-analytics-api.js
│   ├── test-analytics.js
│   ├── test-behavioral.js
│   ├── test-browser-csp.js
│   ├── test-function.js
│   ├── test-headers.js
│   ├── test-rls-schema.js
│   └── test-secrets-audit.js
├── docs/
│   ├── API_DATABASE_REFERENCE.md
│   ├── ARCHITECTURE.md
│   ├── COMMANDS.md
│   ├── DEBUGGING_GUIDE.md
│   ├── DEPENDENCY_MAP.md
│   ├── DEPLOYMENT.md
│   ├── FILE_REFERENCE.md
│   ├── RESTRUCTURING_REPORT.md
│   ├── TECH_STACK.md
│   └── TESTING_SECURITY.md
├── .env.example
├── .gitleaksignore
├── .gitignore
├── README.md
├── netlify.toml
├── package-lock.json
├── package.json
└── server.js
```

---

## 3. Files Moved With Old and New Paths

| Old Path | New Path | Action / Purpose |
| :--- | :--- | :--- |
| `index.html` | `public/index.html` | Public root + CSS/JS extracted (`2167` -> `1165` lines) |
| `privacy.html` | `public/privacy.html` | Public legal page + shared CSS (`global.css`, `legal.css`) |
| `terms.html` | `public/terms.html` | Public legal page + shared CSS (`global.css`, `legal.css`) |
| `analytics.html` | `public/analytics.html` | Public dashboard + `noindex, nofollow` + CSS/JS extraction |
| `404.html` | `public/404.html` | Public 404 fallback + shared CSS (`global.css`, `legal.css`) |
| `robots.txt` | `public/robots.txt` | Public crawler directives (removed obsolete `/saved_sections/`) |
| `sitemap.xml` | `public/sitemap.xml` | Public XML sitemap |
| `google23ae8870b67e05f9.html` | `public/google23ae8870b67e05f9.html` | Google Search Console verification file preserved at `/` |
| `analytics.js` | `public/assets/js/analytics-tracker.js` | Visitor pageview beacon (`301` redirect from `/analytics.js`) |
| `logo.png` | `public/assets/images/branding/logo.png` | Studio square logo (`301` redirect from `/logo.png`) |
| `navbar-logo.png` | `public/assets/images/branding/navbar-logo.png` | Navbar logo emblem (`301` redirect from `/navbar-logo.png`) |
| `favicon.svg` | `public/assets/images/icons/favicon.svg` | Vector favicon (`301` redirect from `/favicon.svg`) |
| `favicon.png` | `public/assets/images/icons/favicon.png` | PNG favicon (`301` redirect from `/favicon.png`) |
| `og-image.png` | `public/assets/images/social/og-image.png` | Open Graph image (`301` redirect from `/og-image.png`) |
| `work/sole.png` | `public/assets/images/portfolio/sole.png` | Active portfolio asset (`301` redirect from `/work/sole.png`) |
| `work/jmc-interiors.png` | `public/assets/images/portfolio/jmc-interiors.png` | Active portfolio asset (`301` redirect from `/work/jmc-interiors.png`) |
| `work/trisha-jewellers.png` | `public/assets/images/portfolio/trisha-jewellers.png` | Active portfolio asset (`301` redirect from `/work/trisha-jewellers.png`) |
| `work/washed.png` | `public/assets/images/portfolio/washed.png` | Active portfolio asset (`301` redirect from `/work/washed.png`) |
| `supabase-schema.sql` | `database/schemas/project_leads.sql` | Organized database schema |
| `supabase-analytics-schema.sql` | `database/schemas/analytics_events.sql` | Organized analytics schema |
| `supabase-analytics-rpc.sql` | `database/schemas/analytics_rpc.sql` | Organized analytics RPC |
| `migrations/*` | `database/migrations/*` | Organized hardening migrations |
| `cleanup.sql` | `database/maintenance/cleanup.sql` | Isolated manual maintenance SQL (never auto-executed) |
| `security-tests/*` | `tests/security/*` | Organized automated test suite + updated imports/paths |

---

## 4. Files Deleted With Reasons

| Deleted File | Size | Reason |
| :--- | :--- | :--- |
| `supabase-config.js` | 376 B | Non-functional 9-line comment notice confirming removal of client-side Supabase access; notice preserved in `docs/ARCHITECTURE.md` and redundant test check updated in `tests/security/test-secrets-audit.js`. |
| `PROJECT_COMPLETE_GUIDE.txt` | 40,917 B | Duplicated content across `docs/*.md`; all unique troubleshooting/recovery guidance exists cleanly inside structured Markdown docs (`docs/`). |
| `PROJECT_DOCUMENTATION.md` | 3,897 B | Redundant root documentation index superseded by root `README.md`. |
| `architecture_diagram.md` | 6,822 B | Outdated diagram (still documented removed Cloudflare Turnstile & `upstashRedis` in `submit-lead.js`); merged accurately into `docs/ARCHITECTURE.md`. |
| `MANUAL_STEPS.md` | 6,118 B | Superseded by consolidated `docs/DEPLOYMENT.md` (preserving Supabase Auth hardening and account 2FA checklists). |
| `docs/README.md` | 6,329 B | Consolidated into root `README.md` to eliminate dual index files. |

### Dead Code Removed During JS Extraction
- Removed unused `let modalOpenTime = 0;`, `let supabaseClient = null;`, and `function getSupabaseClient()` from `public/assets/js/contact.js` (historical dead code referencing non-existent `window.BUILTBYUS_SUPABASE`; `index.html` never loads client-side Supabase).

---

## 5. Files Merged

- **`PROJECT_DOCUMENTATION.md` + `docs/README.md`** -> `README.md`
- **`architecture_diagram.md` + `supabase-config.js` security notice + `docs/ARCHITECTURE.md`** -> `docs/ARCHITECTURE.md`
- **`MANUAL_STEPS.md` + deployment checks** -> `docs/DEPLOYMENT.md`

---

## 6. Files Archived (Outside `public/`)

| Original Path | Archived Path | Reason |
| :--- | :--- | :--- |
| `saved_sections/straight-from-the-dm.html` | `archive/saved_sections/straight-from-the-dm.html` | Intentionally saved future UI component (`Archived on: 2026-09-25`), unreferenced by live pages; isolated outside public deployment root. |
| `work/clay-and-glaze.jpg` | `archive/portfolio-legacy/clay-and-glaze.jpg` | Legacy unreferenced portfolio image preserved outside `public/`. |
| `work/pashupati.jpg` | `archive/portfolio-legacy/pashupati.jpg` | Legacy unreferenced portfolio image preserved outside `public/`. |
| `work/thrillhikers.jpg` | `archive/portfolio-legacy/thrillhikers.jpg` | Legacy unreferenced portfolio image preserved outside `public/`. |
| `work/woody-tales.jpg` | `archive/portfolio-legacy/woody-tales.jpg` | Legacy unreferenced portfolio image preserved outside `public/`. |
| `og-image.svg` | `archive/branding-sources/og-image.svg` | Unreferenced editable SVG source for `og-image.png`; preserved outside `public/`. |

---

## 7. Dependencies Reorganized / Audited

- **Runtime `dependencies` (`package.json`):** `@supabase/supabase-js` (`^2.117.2`), `@upstash/redis` (`^1.39.0`), `zod` (`^4.6.5`).
- **Moved to `devDependencies`:** `puppeteer-core` (`^25.12.0` — used solely in `tests/security/test-browser-csp.js`, never imported by runtime server or Netlify Functions). Compatible with `.github/workflows/security.yml` (`npm ci` installs `devDependencies`) and Netlify production bundling.
- **`node_modules` Git tracking:** Verified not tracked (`git ls-files node_modules` returned empty). Cleanly reinstalled via `npm ci --no-audit --no-fund`.
- **No arbitrary upgrades applied:** Preserved exact pinned versions per policy; see Section 11 for pre-existing audit advisories.

---

## 8. Original and Final Project Sizes (Equivalent Scope)

*Measured across workspace files excluding `.git/` and `node_modules/`.*

| Scope | Baseline (Pre-Restructure) | Final (Excluding `RESTRUCTURING_REPORT.md`) | Delta |
| :--- | :--- | :--- | :--- |
| **Total Workspace (excl. `.git/`, `node_modules/`)** | `64` files / `2,274,502` B (`2.17 MB`) | `69` files / `2,183,179` B (`2.08 MB`) | `-91,323` B (`-4.0%`) |
| **Public Web Exposure (`publish` root)** | `64` files / `2,274,502` B (`publish = "."`) | `27` files / `1,446,888` B (`publish = "public"`) | **`-827,614` B (`-36.4%`)** |
| **Non-Public Backend (`netlify/`, `database/`, `tests/`, `docs/`, `archive/`)** | Mixed at root / exposed | `34` files / `697,684` B isolated outside `public/` | 100% non-public |

*(Adding this report `docs/RESTRUCTURING_REPORT.md` adds 1 non-public Markdown file inside `docs/`.)*

---

## 9. Security Improvements

1. **Strict Public Root Isolation (`netlify.toml` + `server.js`):** Switched Netlify `publish = "public"` and `server.js` `PUBLIC_DIR = path.join(__dirname, 'public')`. Internal files (`.env`, `.git`, `server.js`, `package.json`, `database/`, `tests/`, `docs/`, `netlify/`, `archive/`) cannot be served publicly (verified HTTP `404`).
2. **Traversal, Dotfile & Symlink Containment (`server.js`):** Replaced simple `path.normalize` with URL decode validation, null-byte/backslash rejection, dot-segment blocking, `path.resolve` containment checks, and `fs.realpathSync` verification (`isInsideRealPublicDir`) to block encoded traversal (`/%2e%2e/package.json`) and symlink escapes.
3. **Analytics Dashboard Isolation & Strict Per-Route CSP:** Added `<meta name="robots" content="noindex, nofollow" />` and server/Netlify `X-Robots-Tag: noindex, nofollow` on `/analytics*`; kept global `connect-src 'self'` across all marketing pages while permitting only the exact authorized Supabase Auth origin (`https://nirtydxacoujcbrbztyo.supabase.co`, no wildcard `*.supabase.co`) on `/analytics*`.
4. **Expanded Secret Scanning (`tests/security/test-secrets-audit.js`):** Scans `public/index.html` plus every extracted JS file in `public/assets/js/` for leaked keys or disallowed direct DB references.
5. **Hardened `.gitignore`:** Excludes `.env`, `.env.*`, `.netlify/`, `dist/`, `build/`, `coverage/`, `.cache/`, `.tmp/`, `*.log`, IDE, and OS artifacts while preserving `!.env.example`.

---

## 10. Test Results

### A. Security Suite (`npm run test:security`)
- **Result:** **64 PASSED | 1 FAILED | 6 SKIPPED** (`7628ms`)
  - **Headers, Public Isolation & Analytics Directives (`test-headers.js`):** `23 passed, 0 failed` (verified CSP, HSTS, nosniff, XFO, Referrer-Policy, Permissions-Policy, COOP, CORP, `12` blocked internal/traversal paths returning `404`, `/analytics.html` `noindex, nofollow` + explicit origin).
  - **Browser CSP (`test-browser-csp.js`):** `5 passed, 0 failed` (Chromium headless: Tailwind CDN, GSAP, zero CSP DOM violations, zero console CSP errors).
  - **Lead Function (`test-function.js`):** `12 passed, 0 failed, 1 skipped` (unit/validation/DoS tests pass; 1 live DB integration test skipped — missing `SUPABASE_SERVICE_ROLE_KEY`).
  - **Analytics Track Function (`test-analytics.js`):** `6 passed, 0 failed, 1 skipped` (1 live DB integration test skipped — missing `SUPABASE_SERVICE_ROLE_KEY`).
  - **Analytics API (`test-analytics-api.js`):** `5 passed, 0 failed` (mocked `@supabase/supabase-js` verifies 405, 401, 403 allowlist, and 200 aggregation).
  - **RLS & Schema (`test-rls-schema.js`):** `10 passed, 0 failed` (static schema checks + live Supabase REST probe confirms `anon` cannot SELECT/UPDATE/DELETE).
  - **Behavioral (`test-behavioral.js`):** `3 passed, 0 failed, 4 skipped` (staging DB tests skipped — `SUPABASE_STAGING_URL` not set).
  - **Secrets & Dependency Audit (`test-secrets-audit.js`):** `3 passed, 1 failed` — Git history scan, `.env.example`, and `public/` client JS/HTML secret scans passed; failed solely on pre-existing `Found 4 high severity vulnerabilities`.

### B. Full End-to-End Browser, Viewport & Regression Comparison
- **Public Routes:** `/`, `/privacy`, `/privacy.html`, `/terms`, `/terms.html`, `/analytics`, `/analytics.html`, `/robots.txt`, `/sitemap.xml`, `/google23ae8870b67e05f9.html` all return `200`; unknown paths return `404` (`noindex, follow`).
- **Legacy Asset `301` Redirects:** All 10 legacy paths (`/logo.png`, `/navbar-logo.png`, `/favicon.svg`, `/favicon.png`, `/og-image.png`, `/analytics.js`, `/work/{sole,jmc-interiors,trisha-jewellers,washed}.png`) return `301` to `/assets/...`.
- **Responsive Viewports (`360px`, `390px`, `768px`, `1024px`, `1440px`, `1920px`):** Zero horizontal overflow (`scrollWidth === clientWidth`), GSAP + ScrollTrigger initialized, entrance stickers visible (`opacity: 1`), 3D word swap active, visual layout matches baseline screenshots cleanly.
- **Interactive Flows:** Navbar detaches cleanly on scroll (`nav-detached`), ScrollTrigger split cards flip (`back0Opacity: 1` at 78% track scroll), mobile menu toggles (`390px`), all portfolio images load (`brokenImgCount: 0`), `public/index.html` and `public/analytics.html` have `0` browser console errors, contact form validates & submits cleanly with mocked `/.netlify/functions/submit-lead` (`201` -> toast), and `analytics-tracker.js` fires `POST /.netlify/functions/track`.
- **SEO Preservation:** Title, meta description, canonical URLs (`https://builtbyus.co.in/`, `privacy.html`, `terms.html`), robots directives, JSON-LD valid, updated OG/schema image paths resolving `200`.

---

## 11. Remaining Issues and Limitations

1. **Pre-existing `npm audit` Advisories (4 High Severity):** `npm audit` reports `4 high` vulnerabilities (`chromium-bidi`, `puppeteer-core@25.12.0`, `ws`, `zod@4.6.5`). Per restructuring constraints, package versions were not arbitrarily upgraded; remediate deliberately in a dedicated dependency PR (`puppeteer-core@^25.19.0` & `zod@^4.6.7`).
2. **6 Skipped Database Integration Tests:** Missing `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STAGING_URL`, and `SUPABASE_STAGING_ANON_KEY` prevented live database insert and staging trigger/constraint integration tests.
3. **Analytics Dashboard Client Configuration:** `public/assets/js/analytics-dashboard.js` contains placeholder `YOUR_SUPABASE_URL_HERE` / `YOUR_SUPABASE_ANON_KEY_HERE`; live login authentication on `/analytics` was not tested against real Supabase Auth credentials and requires valid URL + public `anon` key injection at deployment.
4. **Live Lead Form `502` on Production (`https://builtbyus.co.in/`):** Not resolvable from local code inspection alone because `submit-lead.js` masks upstream Supabase HTTP errors; requires checking live Netlify Function logs (`Logs -> Functions -> submit-lead`), confirming `SUPABASE_SERVICE_ROLE_KEY` in Netlify env vars, and confirming live `public.project_leads` columns match `database/schemas/project_leads.sql`.

---

## 12. Manual Configuration Steps

1. Configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, and `AUTHORIZED_EMAILS` in Netlify Site Settings (and `.env` locally for backend integration testing).
2. Verify Netlify Build settings match `netlify.toml` (`publish = "public"`, `functions = "netlify/functions"`).
3. Inject valid `SUPABASE_URL` and public `SUPABASE_ANON_KEY` into `public/assets/js/analytics-dashboard.js` during deployment if using `/analytics`.
4. Confirm Supabase schema (`database/schemas/project_leads.sql`, `analytics_events.sql`, `analytics_rpc.sql`) and Auth hardening (`Allow new users to sign up` = OFF).

---

## 13. Rollback Instructions

- Return cleanly to pre-restructure branch without losing history:
  ```powershell
  git checkout main
  ```
- Additionally, a full pre-restructure file backup (excluding `.git` and `node_modules`) was saved outside the repository before edits began at the session scratch backup directory.

---

## 14. Final Local Development & Deployment Commands

```powershell
# Install deterministic dependencies cleanly
npm ci

# Start local server (serves public/ & routes Netlify Functions at http://localhost:3000)
npm run dev

# Run full security & isolation test suite
npm run test:security
```

**Production Deployment (Netlify CLI or Git-linked Netlify Deploy after review & commit):**
Push `refactor/project-restructuring` (or merge into `main`) once reviewed; Netlify deploys `publish = "public"` with serverless functions in `netlify/functions/`.
