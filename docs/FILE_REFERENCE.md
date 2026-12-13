# BuiltByUs Studio — File-by-File Reference

Complete inventory of the restructured BuiltByUs Studio repository.

---

## Directory Index

| Folder | Role | Visibility |
| :--- | :--- | :--- |
| `public/` | Public web root served by Netlify (`publish = "public"`) and `server.js` | Public |
| `public/assets/css/` | Extracted modular stylesheets (`global.css`, `home.css`, `legal.css`, `dashboard.css`) | Public |
| `public/assets/js/` | Extracted frontend JavaScript modules (`navigation.js`, `contact.js`, `animations.js`, `main.js`, `analytics-tracker.js`, `analytics-config.js`, `analytics-dashboard.js`) | Public |
| `public/assets/images/` | Categorized media (`branding/`, `icons/`, `social/`, `portfolio/`) | Public |
| `netlify/functions/` | Netlify Serverless Functions (`submit-lead.js`, `track.js`, `analytics.js`) | Backend Compute |
| `database/schemas/` | PostgreSQL schemas (`project_leads.sql`, `analytics_events.sql`, `analytics_rpc.sql`) | Internal / DB |
| `database/migrations/` | Hardening & schema alignment migrations (`01_harden_project_leads.sql`, `02_revoke_anon_direct_insert.sql`, `03_ensure_project_leads_columns.sql`) | Internal / DB |
| `database/maintenance/` | Manual maintenance script (`cleanup.sql` — destructive delete, never auto-run) | Internal / DB |
| `scripts/` | Build scripts (`build-config.js` generating `public/assets/js/analytics-config.js`) | Internal Build |
| `tests/security/` | Automated 8-suite security & CSP harness (`run-all.js` + 8 test modules) | Internal / CI |
| `docs/` | Consolidated technical documentation | Internal Docs |
| `.github/workflows/` | GitHub Actions security audit CI (`security.yml`) | CI |

---

## 1. Root Configuration & Server

- **`package.json` & `package-lock.json`**: Defines `"build": "node scripts/build-config.js"`, `"dev": "node server.js"`, `"start": "node server.js"`, `"test:security": "node tests/security/run-all.js"`, runtime `dependencies` (`@supabase/supabase-js`, `@upstash/redis`, `zod`), and `devDependencies` (`puppeteer-core`).
- **`server.js`**: Zero-dependency Node HTTP server serving strictly from `public/`, loading `.env` from root, serving `/assets/js/analytics-config.js` dynamically from env vars, routing `/.netlify/functions/*` locally, resolving clean extensionless HTML paths (`/privacy`, `/terms`, `/analytics`), enforcing `301` legacy asset redirects, blocking path traversal/dotfiles/symlinks outside `public/`, and setting CSP/security headers.
- **`netlify.toml`**: Configures `command = "node scripts/build-config.js"`, `publish = "public"`, `directory = "netlify/functions"` (`node_bundler = "esbuild"`), `/privacy` / `/terms` / `/analytics` clean rewrites, legacy `301` asset redirects, custom `404`, strict global CSP (`connect-src 'self'`), `/analytics*` dashboard `X-Robots-Tag: noindex, nofollow` + explicit Supabase Auth CSP, and `/assets/*` immutable caching.
- **`scripts/build-config.js`**: Build-time generator reading only `SUPABASE_URL` and `SUPABASE_ANON_KEY` to write `public/assets/js/analytics-config.js`; rejects accidental `service_role` or `sb_secret_` values.
- **`.env.example`**: Safe template documenting required runtime environment variables with dummy placeholders only.
- **`.gitignore` & `.gitleaksignore`**: Excludes secrets, logs, build/cache outputs, OS junk, and allowlists known non-secret false-positive strings.
- **`README.md`**: Primary repository overview, installation, commands, and documentation links.

---

## 2. Public Web Files (`public/`)

- **`public/index.html`**: Main marketing homepage, hero stickers, GSAP split cards, selected work grid (`sole.png`, `viralminds-digital.jpg`, `trisha-jewellers.png`, `washed.png`), team cards, lead modal, cookie consent banner, and JSON-LD `ProfessionalService` schema.
- **`public/services.html`, `public/work.html`, `public/why-us.html`, `public/about.html`**: Dedicated studio pages accessible via clean `/services`, `/work`, `/why-us`, and `/about` routes sharing the neo-brutalist design language and `site-chrome.js`.
- **`public/privacy.html` & `public/terms.html`**: Legal compliance pages preserving original canonical URLs (`https://builtbyus.co.in/privacy.html` and `https://builtbyus.co.in/terms.html`) and accessible via `/privacy` and `/terms`.
- **`public/analytics.html`**: Internal analytics dashboard (`noindex, nofollow`, loading `dashboard.css` & `analytics-dashboard.js`).
- **`public/404.html`**: Custom branded 404 page (`noindex, follow`).
- **`public/robots.txt`, `public/sitemap.xml`, `public/google23ae8870b67e05f9.html`**: Crawler directives, XML sitemap, and Google Search Console verification file.

### Public CSS (`public/assets/css/`)
- **`global.css`**: Shared design tokens (`--color-*`), custom cursor SVGs, font helper classes, `.dot-grid`, `.text-outline`, selection colors.
- **`home.css`**: Homepage keyframes (`marquee`, `rot`, `rotAntiClockwise`), `.golden-beam`, `.split-card-*`, `.flip-perspective`, `.char-flip`, `#mainHeader` scroll detach styles, `.capsule-hidden-init`.
- **`legal.css`**: Minimal typography refinement shared by `privacy.html`, `terms.html`, and `404.html`.
- **`dashboard.css`**: Dark UI cards and CSS bar chart styles for `analytics.html`.

### Public JavaScript (`public/assets/js/`)
- **`navigation.js`**: `handleNavbarDetach` scroll detach listener and `toggleMobileMenu`.
- **`site-chrome.js`**: Active nav link highlighting plus shared `#projectModal`, `#toast`, and `#cookieBanner` injection for dedicated subpages.
- **`contact.js`**: Lead capture modal (`openModal`, `closeModal`), client validation (`validateLeadForm`), and `POST /.netlify/functions/submit-lead` handler (`handleFormSubmit`).
- **`animations.js`**: Draggable stickers, GSAP ScrollTrigger `initScrollSplitCard`, 3D character swap `initFlippingWordSwap`, and `initPageEntranceAnimation`.
- **`main.js`**: Cookie consent management (`initCookieConsent`, `acceptCookies`, `declineCookies`) and startup initialization orchestrator.
- **`analytics-tracker.js`**: Privacy-friendly visitor beacon sending `{ visitor_id, path }` via `navigator.sendBeacon` to `/.netlify/functions/track` (excluding `/analytics*`).
- **`analytics-config.js`**: Checked-in empty runtime configuration populated at Netlify build time by `scripts/build-config.js` (or dynamically by `server.js` locally) providing `window.__BUILTBYUS_ANALYTICS_CONFIG__`.
- **`analytics-dashboard.js`**: Dashboard authentication via `@supabase/supabase-js` and chart rendering from `GET /.netlify/functions/analytics`.

### Public Images (`public/assets/images/`)
- **`branding/`**: `logo.png` (512x512 square studio badge used in footer & apple-touch-icon), `navbar-logo.png` (256x256 cropped transparent `B` navbar emblem).
- **`icons/`**: `favicon.svg`, `favicon.png`.
- **`social/`**: `og-image.png` (1200x630 Open Graph preview image).
- **`portfolio/`**: `sole.png`, `viralminds-digital.jpg`, `trisha-jewellers.png`, `washed.png`.

---

## 3. Serverless Backend (`netlify/functions/`)

- **`submit-lead.js`**: Validates lead payloads strictly with Zod (`LeadSchema`), requires valid server-side `SUPABASE_SERVICE_ROLE_KEY` (rejecting `sb_publishable_`), inserts rows into `public.project_leads`, logs PII-free classified Supabase failures with correlation IDs (`[submit-lead:<reqId>]`), and masks upstream details with HTTP `502`.
- **`track.js`**: Validates analytics pings (`<= 2048` bytes), filters `/analytics*`, enforces 60 req/min per IP via Upstash Redis (fail-closed `503` in production if Redis is unconfigured), and inserts into `public.analytics_events`.
- **`analytics.js`**: Verifies Supabase JWT via `supabase.auth.getUser(token)`, restricts access via `AUTHORIZED_EMAILS` allowlist (`403` fail-closed if unset), and executes `get_analytics_summary({ tz: 'Asia/Kolkata' })`.

---

## 4. Database (`database/`)

- **`database/schemas/`**: `project_leads.sql`, `analytics_events.sql`, `analytics_rpc.sql`.
- **`database/migrations/`**: `01_harden_project_leads.sql`, `02_revoke_anon_direct_insert.sql`, `03_ensure_project_leads_columns.sql`.
- **`database/maintenance/cleanup.sql`**: Destructive cleanup SQL script (`DELETE FROM public.project_leads` for test records); kept strictly for manual review and never auto-executed.

*(Historical unreferenced archive assets from `saved_sections/`, `portfolio-legacy/`, and `og-image.svg` were backed up externally and removed from the working repository.)*

---

## 5. Security Test Suite (`tests/security/`)

Orchestrated by `tests/security/run-all.js` (`npm run test:security`): `test-headers.js`, `test-browser-csp.js`, `test-function.js`, `test-analytics.js`, `test-analytics-api.js`, `test-rls-schema.js`, `test-behavioral.js`, and `test-secrets-audit.js`.
