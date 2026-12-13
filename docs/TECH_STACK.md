# Builtbyus Studio — Technology & Language Inventory

This document provides a comprehensive, verified inventory of all programming languages, markup languages, styling frameworks, database dialects, configuration formats, runtimes, and libraries used across the Builtbyus codebase.

---

## 1. Classification & Overview

| Category | Technologies Used in Project |
| :--- | :--- |
| **Programming Languages** | JavaScript (Node.js CommonJS & Browser Vanilla JS / ES6+) |
| **Markup Languages** | HTML5, XML (Sitemap Protocol) |
| **Styling Languages & Systems** | Tailwind CSS (v3 via CDN), Vanilla CSS3 (Custom CSS Properties, 3D Transforms) |
| **Database & Query Languages** | PostgreSQL SQL (DDL, DML), PL/pgSQL (Procedural Stored Functions & Triggers) |
| **Configuration & Serialized Formats** | JSON, TOML (`netlify.toml`), YAML (`.github/workflows`), Robots Exclusion (`robots.txt`) |
| **Execution Runtimes** | Node.js (v18 - v20 LTS recommended), Modern Web Browsers (Chromium, Gecko, WebKit) |
| **Cloud & Deployment Platforms** | Netlify (Static Hosting & AWS Lambda Edge Serverless), Supabase (Managed Postgres & Auth), Upstash (Serverless Redis) |
| **Version Control & CI** | Git, GitHub Actions |

> **Note on TypeScript:**
> This repository **does NOT use TypeScript**. There are no `.ts` or `.tsx` files, no `tsconfig.json`, and no TypeScript build/compilation step. All application and serverless code is authored directly in standard JavaScript.

---

## 2. Core Languages & Formats Inventory

| Technology | Verified Version | Files Where Used | Role in Project | Why Needed | How to Check Version | Compatibility Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **JavaScript (Node.js)** | Node.js 18.x – 20.x | `server.js`, `scripts/build-config.js`, `netlify/functions/*.js`, `tests/security/*.js` | Backend server, config build, serverless functions, test suite | Executes API endpoints, build config emission, database operations, and test runner | `node -v` | Use CommonJS (`require` / `module.exports`) across all server files. |
| **JavaScript (Browser)** | ECMAScript 2020+ | `public/assets/js/*.js` | Frontend interactivity, animations, form submission, analytics | Manages lead form submissions, modals, entrance animations, dashboard auth, and analytics beacon | Check browser release / devtools | Requires modern browser supporting ES6, Promises, `fetch`, and `navigator.sendBeacon`. |
| **HTML5** | HTML5 Standard | `public/*.html` | Structural markup | Semantic foundation for web pages and search engine crawlers | W3C HTML5 Standard Validator | Validated for modern responsive viewports and accessibility attributes. |
| **Tailwind CSS** | CDN Runtime (v3.x) | `public/*.html` | Utility-first CSS styling framework | Rapid styling with custom neo-brutalist theme configuration | Inspect script tag in `<head>`: `https://cdn.tailwindcss.com` | CDN runtime processes class names on DOM load. Must be whitelisted in CSP (`script-src https://cdn.tailwindcss.com`). |
| **Vanilla CSS3** | CSS3 Standard | `public/assets/css/{global,home,legal,dashboard}.css` | Custom animations, perspectives, theme tokens | Implements 3D card flipping (`perspective`, `preserve-3d`), custom font rules, and bar charts | Inspect rendered CSS in browser devtools | Fully supported in all evergreen browsers. |
| **PostgreSQL SQL** | PostgreSQL 15+ (Supabase) | `database/schemas/*.sql`, `database/migrations/*.sql`, `database/maintenance/cleanup.sql` | Relational database schema, integrity constraints, and RLS | Defines table schemas, default timestamps, identity keys, and access permissions | `SELECT version();` in Supabase SQL editor | Adheres to Supabase PostgreSQL dialect with RLS and schema security extensions. |
| **PL/pgSQL** | PostgreSQL 15+ | `database/schemas/project_leads.sql`, `database/schemas/analytics_rpc.sql` | Server-side triggers and stored procedures | Forces default status/timestamps on insert; calculates aggregated analytics summaries | Run `\df` in PostgreSQL psql CLI | Trigger functions must be declared `SECURITY DEFINER` where elevated privileges are needed. |
| **JSON** | RFC 8259 Standard | `package.json`, `package-lock.json`, API request/response payloads | Metadata, dependency definitions, and API serialization | Standard data interchange format for serverless functions and npm | `node -e "JSON.parse(...)"` | Strict parsing enforced in backend via `JSON.parse` with error guards. |
| **TOML** | TOML v1.0.0 | `netlify.toml` | Netlify platform configuration | Declares CDN publish dir, clean URL redirects, and HTTP security headers | Netlify build CLI parser | Indentation and bracket syntax must follow TOML standards to avoid Netlify build failures. |
| **YAML** | YAML 1.2 | `.github/workflows/security.yml` | CI/CD pipeline automation | Defines automated testing workflow on GitHub Actions | GitHub Actions runner parser | Indentation-sensitive; 2 spaces per indentation level. |
| **XML** | XML 1.0 | `sitemap.xml` | Search engine indexing index | Communicates canonical URLs, priorities, and update frequencies to search engines | XML schema validator | Conforms to Sitemaps.org 0.9 protocol. |

---

## 3. Production & Development Dependencies Inventory

All packages are declared in `package.json` and locked in `package-lock.json` (runtime dependencies in `dependencies`; test-only browser engine in `devDependencies`):

### 1. `zod`
- **Declared Version:** `^4.6.7`
- **Files Used:** `netlify/functions/submit-lead.js`, `netlify/functions/track.js`.
- **Role:** Server-side schema validation and input sanitation.
- **Why Needed:** Guarantees strict boundary enforcement on incoming untrusted JSON payloads before interacting with the database. Prevents buffer overflow, parameter tampering, SQL injection, and invalid data entry.
- **How to Check Version:** `npm list zod`
- **Compatibility Notes:** Serverless functions use `LeadSchema.safeParse()` to return structured validation issues without throwing uncaught runtime exceptions.

### 2. `@supabase/supabase-js`
- **Declared Version:** `^2.117.2`
- **Files Used:** `netlify/functions/track.js`, `netlify/functions/analytics.js`, `tests/security/test-analytics-api.js`, `tests/security/test-analytics.js`.
- **Role:** Official JavaScript client for interacting with Supabase Auth and PostgREST.
- **Why Needed:** Handles JWT user token verification (`auth.getUser`) and stored procedure invocation (`rpc('get_analytics_summary')`).
- **How to Check Version:** `npm list @supabase/supabase-js`
- **Compatibility Notes:** In `submit-lead.js`, direct native `https.request` is used to minimize function bundle size and cold-start latency, while `@supabase/supabase-js` is used where advanced auth/RPC methods are required.

### 3. `@upstash/redis`
- **Declared Version:** `^1.39.0`
- **Files Used:** `netlify/functions/track.js`.
- **Role:** Serverless HTTP-based Redis client.
- **Why Needed:** Implements durable sliding-window rate limiting on analytics tracking requests without holding persistent TCP socket connections (ideal for serverless functions).
- **How to Check Version:** `npm list @upstash/redis`
- **Compatibility Notes:** Operates over stateless REST HTTP. Fails safely in `track.js` if credentials are unconfigured or Redis is temporarily unavailable.

### 4. `puppeteer-core` (`devDependencies`)
- **Declared Version:** `^25.19.0`
- **Files Used:** `tests/security/test-browser-csp.js`.
- **Role:** Lightweight browser automation engine for security compliance testing.
- **Why Needed:** Launches local installed Chrome or Edge without downloading an extra 300MB Chromium binary, testing real browser CSP compliance, console errors, and DOM rendering.
- **How to Check Version:** `npm list puppeteer-core`
- **Compatibility Notes:** Looks up existing system Chrome (`chrome.exe`) or Edge (`msedge.exe`) paths on Windows or environment variable `CHROME_BIN` on Linux CI.

---

## 4. Frontend CDN Libraries & External Assets

| Library / Resource | Host / Origin | Version / Reference | Files Where Used | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Tailwind CSS CDN** | `https://cdn.tailwindcss.com` | Latest v3 Play CDN | `public/*.html` | Generates on-demand styles and utilities based on markup classes. |
| **GSAP (GreenSock)** | `https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js` | v3.12.5 | `public/index.html`, `public/assets/js/animations.js` | Powers smooth 60fps entrance timelines, micro-interactions, and 3D ticker effects. |
| **ScrollTrigger** | `https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js` | v3.12.5 | `public/index.html`, `public/assets/js/animations.js` | Coordinates scroll-driven animations and sticky split card scroll. |
| **Google Fonts** | `https://fonts.googleapis.com` & `https://fonts.gstatic.com` | Current Web Fonts | `public/index.html`, `privacy.html`, `terms.html`, `404.html` | Delivers custom typography (`Lilita One`, `Isometra`, `Archivo`, `Space Grotesk`). |
| **Supabase JS (Client)** | `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2` | v2.x | `public/analytics.html` | Provides client-side password authentication for the agency dashboard. |

---

## 5. System Tools & Environmental Prerequisites

| Tool | Minimum Version | Recommended Version | Purpose | Command to Check |
| :--- | :--- | :--- | :--- | :--- |
| **Node.js** | 18.0.0 | 20.x LTS | Server and script runtime | `node -v` |
| **npm** | 9.0.0 | 10.x | Dependency management | `npm -v` |
| **Git** | 2.30.0 | Latest | Version control and history scanning | `git --version` |
| **PowerShell** | 5.1 | 7.x (pwsh) | Primary Windows shell | `$PSVersionTable.PSVersion` |
| **Google Chrome / Edge** | Current | Current | Real-browser CSP test execution | `Start-Process chrome.exe --version` |
