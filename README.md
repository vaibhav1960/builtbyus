# BuiltByUs Studio

Marketing website, lead capture backend, and private analytics dashboard for **BuiltByUs Studio** ([https://builtbyus.co.in/](https://builtbyus.co.in/)).

## Project Overview

BuiltByUs Studio is a static HTML5 + Tailwind CSS + GSAP web application backed by zero-trust **Netlify Serverless Functions**, **Supabase PostgreSQL** (Row Level Security enabled with zero public policies), and **Upstash Redis** rate limiting.

## Technology Stack

- **Frontend:** Semantic HTML5, Tailwind CSS Play CDN (`cdn.tailwindcss.com`), modular custom CSS (`public/assets/css/`), GSAP 3.12.5 + ScrollTrigger, modular vanilla ES6+ JavaScript (`public/assets/js/`).
- **Backend / Compute:** Node.js 20 Netlify Functions (`netlify/functions/submit-lead.js`, `track.js`, `analytics.js`), build-time client config generator (`scripts/build-config.js`), and local Node HTTP server (`server.js` serving exclusively from `public/`).
- **Database & Cache:** Supabase PostgreSQL (`public.project_leads`, `public.analytics_events`, `get_analytics_summary()` RPC) accessed server-side via `SUPABASE_SERVICE_ROLE_KEY`, plus Upstash Redis (`@upstash/redis`) for rate limiting in `track.js`.
- **Validation & Testing:** Zod (`zod`) strict schema validation, native Node `assert` security test suite (`tests/security/`), Puppeteer Core (`puppeteer-core` in `devDependencies`) browser CSP compliance checks, and GitHub Actions CI.

## Installation

```bash
npm ci
```

## Environment Configuration

Copy `.env.example` to `.env` for local backend testing (never commit `.env`):

```env
PORT=3000
NODE_ENV=development
SUPABASE_URL=https://nirtydxacoujcbrbztyo.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here
AUTHORIZED_EMAILS=admin@builtbyus.co.in
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# Optional Staging DB Integration Variables (used ONLY in staging tests)
SUPABASE_STAGING_URL=
SUPABASE_STAGING_ANON_KEY=
```

## Local Development

Start the local server (`http://localhost:3000`, serving strictly from `public/` and routing `/.netlify/functions/*` locally):

```bash
npm run dev
```

## Folder Structure

```text
.
├── public/                      # Public web root published by Netlify & server.js
│   ├── index.html               # Homepage & lead capture modal
│   ├── services.html            # Dedicated Services page (/services)
│   ├── work.html                # Dedicated Work showcase page (/work)
│   ├── why-us.html              # Dedicated Why Us & Process page (/why-us)
│   ├── about.html               # Dedicated About & Team page (/about)
│   ├── privacy.html             # Privacy Policy (/privacy rewrite)
│   ├── terms.html               # Terms & Conditions (/terms rewrite)
│   ├── analytics.html           # Private analytics dashboard (noindex, nofollow)
│   ├── 404.html                 # Branded 404 fallback page
│   ├── robots.txt               # Crawler rules
│   ├── sitemap.xml              # Indexed URLs sitemap
│   ├── google23ae8870b67e05f9.html
│   └── assets/
│       ├── css/                 # global.css, home.css, legal.css, dashboard.css
│       ├── js/                  # navigation.js, contact.js, animations.js, main.js, analytics-*
│       └── images/              # branding/, icons/, social/, portfolio/
├── netlify/functions/           # Serverless API endpoints (submit-lead, track, analytics)
├── database/
│   ├── schemas/                 # project_leads.sql, analytics_events.sql, analytics_rpc.sql
│   ├── migrations/              # 01_harden_project_leads.sql, 02_revoke..., 03_ensure_project_leads_columns.sql
│   └── maintenance/             # cleanup.sql (manual destructive cleanup query — never auto-run)
├── scripts/                     # build-config.js (safe build-time analytics-config.js generator)
├── tests/security/              # Automated 8-suite security & CSP harness
├── docs/                        # Technical documentation
├── .github/workflows/           # CI workflow (security.yml)
├── server.js                    # Local HTTP + Netlify Function server (serves public/)
├── netlify.toml                 # Netlify build, redirects, and security headers
├── package.json
├── package-lock.json
├── .env.example
├── .gitignore
└── .gitleaksignore
```

## Testing Commands

```bash
# Run full security & QA test suite (requires local server running on port 3000 for live HTTP/CSP checks)
npm run test:security

# Individual suites
node tests/security/test-headers.js
node tests/security/test-browser-csp.js
node tests/security/test-function.js
node tests/security/test-analytics.js
node tests/security/test-analytics-api.js
node tests/security/test-rls-schema.js
node tests/security/test-behavioral.js
node tests/security/test-secrets-audit.js
```

## Deployment Process

Netlify builds and publishes strictly from `public/` (`publish = "public"` in `netlify.toml`) with serverless functions sourced from `netlify/functions/`. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for required Netlify environment variables, Supabase schema/RLS setup, dashboard configuration, and post-deploy checks.

## Documentation

- [Architecture Guide](docs/ARCHITECTURE.md)
- [API & Database Reference](docs/API_DATABASE_REFERENCE.md)
- [Deployment & Operations Guide](docs/DEPLOYMENT.md)
- [Debugging Handbook](docs/DEBUGGING_GUIDE.md)
- [Command Cheat Sheet](docs/COMMANDS.md)
- [Dependency & Impact Map](docs/DEPENDENCY_MAP.md)
- [File-by-File Reference](docs/FILE_REFERENCE.md)
- [Tech Stack Inventory](docs/TECH_STACK.md)
- [Testing & Security Reference](docs/TESTING_SECURITY.md)
- [Restructuring Report](docs/RESTRUCTURING_REPORT.md)
