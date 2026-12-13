# Builtbyus Studio — Testing and Security Reference

This reference details the automated security and quality test suite in Builtbyus Studio, explaining how each test executes, what it proves, testing limitations, regression testing workflows, and the security boundaries enforced.

---

## 1. Test Architecture & Runner Overview

The test suite is located in `/tests/security/` and orchestrated by `tests/security/run-all.js`. It runs natively on Node.js without requiring third-party testing frameworks like Jest or Mocha. All assertions are executed via Node's native `assert` module.

### Master Execution Command
```bash
npm run test:security
```
Under the hood, `package.json` executes:
```bash
node tests/security/run-all.js
```

### Complete Test Suite Summary
- Note: Staging and live DB integration tests (`6` total across `test-function.js`, `test-analytics.js`, and `test-behavioral.js`) require optional environment variables (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STAGING_URL`, `SUPABASE_STAGING_ANON_KEY`) and report `SKIPPED` cleanly when omitted locally or in CI.

---

## 2. Test File Inventory & Coverage

| Test File | Primary Coverage | Execution Technique | Key Assertions |
| :--- | :--- | :--- | :--- |
| `tests/security/run-all.js` | Test suite orchestrator | Sequential runner | Aggregates results, tracks pass/fail/skip counts, sets process exit code. |
| `tests/security/test-headers.js` | HTTP headers, CSP & isolation | Node `http.get` + TOML parser | Verifies security headers, `/analytics*` noindex + explicit Supabase Auth origin, clean URL rewrites, `301` legacy redirects, `404` fallback, and internal files (`/.env`, `/server.js`, `/scripts/*`, `database/`) returning 404. |
| `tests/security/test-browser-csp.js` | Real browser CSP & script collision compliance | `puppeteer-core` with system Chrome / Edge | Verifies Tailwind CDN and GSAP load on `/` without `securitypolicyviolation` DOM events or console errors, and verifies `/analytics` loads `@supabase/supabase-js` + `analytics-dashboard.js` cleanly without global scope collisions or CSP errors. |
| `tests/security/test-function.js` | `submit-lead.js` unit & input bounds | Direct handler invocation with mock events | Asserts HTTP 405 on non-POST; HTTP 500 on missing or `sb_publishable_` service key; PII-free `classifySupabaseError()` taxonomy; HTTP 400 on bad JSON, missing name, oversized inputs, invalid email, unapproved enums, extra fields. |
| `tests/security/test-analytics.js` | `track.js` unit, rate limit & bounds | Direct handler invocation + mocked Redis | Asserts HTTP 405 on non-POST; HTTP 400 on bad JSON/payload; HTTP 413 on payloads >2KB; Redis `429` throttling & production `503` fail-closed guard; filters `/analytics` paths. |
| `tests/security/test-analytics-api.js` | `analytics.js` auth & build config | Module-level require interception (mock Supabase client) + `build-config.js` | Asserts HTTP 401 on missing/expired tokens; HTTP 403 on non-whitelisted email or empty `AUTHORIZED_EMAILS`; aggregation accuracy; and verifies `scripts/build-config.js` strips placeholders & blocks secret/service-role keys. |
| `tests/security/test-rls-schema.js` | SQL hardening & live RLS defense | Static file inspection + live HTTPS probe | Asserts RLS enabled and public policies dropped; probes live Supabase REST API to prove `anon` cannot read, update, or delete. |
| `tests/security/test-behavioral.js` | Anti-tampering & DoS payload bounds | Direct handler invocation + optional staging REST | Asserts rejection of client-forged `status`/`created_at`, rejection of 500KB+ bodies, and staging trigger/constraint checks. |
| `tests/security/test-secrets-audit.js` | Credential scan & dependency audit | `child_process` + Git log regex | Asserts zero high/critical npm vulnerabilities; scans full `git log -p --all` and scans `public/` client files for leaked keys or direct DB references. |

---

## 3. How to Run Tests

### Running the Complete Test Suite
```powershell
# In PowerShell / Windows Terminal:
npm run test:security
```

### Running Individual Test Modules
To isolate a specific subsystem during debugging, execute that file directly with `node`:

```powershell
node tests/security/test-headers.js
node tests/security/test-browser-csp.js
node tests/security/test-function.js
node tests/security/test-analytics.js
node tests/security/test-analytics-api.js
node tests/security/test-rls-schema.js
node tests/security/test-behavioral.js
node tests/security/test-secrets-audit.js
```

### Server & Database Prerequisites Before Running Tests
1. **Local Server (`server.js`):**
   - Must be running on `http://localhost:3000` for `test-headers.js` and `test-browser-csp.js` to execute live HTTP and browser probes.
   - If `server.js` is not running, `test-headers.js` falls back to reading `netlify.toml` and warns: `Live server check skipped (not responding)`.
   - In GitHub Actions CI, `.github/workflows/security.yml` automatically starts `node server.js &` before running tests.
2. **System Web Browser:**
   - `test-browser-csp.js` looks for an existing Chrome (`chrome.exe`) or Edge (`msedge.exe`) executable. If no browser is found, it safely logs a warning and skips.
3. **Staging Database Integration Credentials (6 Skipped Tests):**
   Six integration tests skip cleanly by default when live credentials are absent:
   - **`test-function.js` (`1` skipped) & `test-analytics.js` (`1` skipped):** Require an isolated staging `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (never use production credentials in automated test runs).
   - **`test-behavioral.js` (`4` skipped):** Require `SUPABASE_STAGING_URL` and `SUPABASE_STAGING_ANON_KEY`.

   **Safe Staging Setup & Execution:**
   1. Provision a dedicated staging Supabase project (separate from production).
   2. Run the schemas and forward migrations in order on the staging project:
      - `database/schemas/project_leads.sql`
      - `database/migrations/01_harden_project_leads.sql`
      - `database/migrations/03_ensure_project_leads_columns.sql`
      - `database/schemas/analytics_events.sql` and `database/schemas/analytics_rpc.sql`
      *(Note: applying `database/migrations/02_revoke_anon_direct_insert.sql` revokes `anon` direct inserts cleanly for production hardening, which means `test-behavioral.js` staging checks sending direct `POST` requests with `SUPABASE_STAGING_ANON_KEY` will fail/reject unless tested against service-role or Netlify Function endpoints.)*
   3. Export the staging variables in your shell session only (do not commit `.env`) and run the suite:
      ```powershell
      $env:SUPABASE_URL = "https://your-staging-project.supabase.co"
      $env:SUPABASE_SERVICE_ROLE_KEY = "your_staging_service_role_key"
      $env:SUPABASE_STAGING_URL = "https://your-staging-project.supabase.co"
      $env:SUPABASE_STAGING_ANON_KEY = "your_staging_anon_key"
      npm run test:security
      ```
   4. Clean up test rows in the **staging** project manually after testing (`DELETE FROM public.project_leads WHERE phone = '+91 9876543210'; DELETE FROM public.analytics_events WHERE path = '/test-integration-probe';`). **Never run `database/maintenance/cleanup.sql` or test inserts against production.**

---

## 4. What Automated Tests Do and Do NOT Prove

### What Passing Tests PROVE:
- The local server and `netlify.toml` configure the required HTTP security headers.
- The Content Security Policy successfully allows Tailwind and GSAP without console errors.
- `submit-lead.js` and `track.js` strictly reject invalid HTTP verbs, malformed JSON, and oversized or malicious inputs via Zod.
- Direct database access from the anonymous client role is completely blocked by Supabase RLS.
- Committed Git history and frontend bundles contain zero unencrypted service role keys or private certificates.
- The npm dependency graph contains zero high or critical CVE vulnerabilities.

### What Passing Tests Do NOT Prove:
- **Do NOT prove the application is completely unhackable:** Automated tests test known threat vectors and programmed rules; they cannot anticipate 0-day exploits in third-party services.
- **Do NOT prove live production database integrity:** Tests run against local mocks and staging assertions; they do not guarantee that production Supabase configuration has not been altered via the dashboard.
- **Do NOT prove account-level security:** Tests cannot verify whether Two-Factor Authentication (2FA) is enabled on developer GitHub, Netlify, or Supabase accounts.
- **Do NOT prove DDoS resilience:** Unit tests test rate limit logic; they do not simulate massive volumetric Layer-7 DDoS attacks.

---

## 5. Automated vs Non-Automated Security Controls

| Security Control | Automated via `test:security`? | Verification Method / Non-Automated Procedure |
| :--- | :--- | :--- |
| **HTTP Security Headers** | **YES** | Automated via `test-headers.js`. |
| **Browser CSP Enforcement** | **YES** | Automated via `test-browser-csp.js` (Puppeteer Core). |
| **Input Validation Bounds** | **YES** | Automated via `test-function.js` (Zod schema tests). |
| **Row Level Security (RLS)** | **YES** | Automated via `test-rls-schema.js` (live REST probes). |
| **Secret Scanning in Git** | **YES** | Automated via `test-secrets-audit.js` (`git log -p`). |
| **Dependency Vulnerabilities** | **YES** | Automated via `test-secrets-audit.js` (`npm audit`). |
| **Rate Limiting Logic** | **YES** | Automated in `test-analytics.js`. |
| **Supabase Dashboard 2FA** | **NO** | Manual inspection in Supabase Account Settings. |
| **GitHub Account 2FA** | **NO** | Manual inspection in GitHub Account Settings. |
| **Netlify Account 2FA** | **NO** | Manual inspection in Netlify User Settings. |
| **Email Signups Disabled** | **NO** | Manual verification in Supabase Dashboard -> Auth -> Providers -> Email -> "Allow new users to sign up" = OFF. |
| **DNS Registrar Security** | **NO** | Manual inspection of domain registrar (locking, DNSSEC). |

---

## 6. How to Add a Regression Test When Fixing a Bug

When fixing a bug in the application, write a regression test before modifying production code to ensure the issue never recurs:

### Step-by-Step Procedure
1. **Identify the Subsystem:**
   - If the bug is in lead submission validation -> Open `tests/security/test-function.js`.
   - If the bug is in tracking -> Open `tests/security/test-analytics.js`.
   - If the bug is in headers or CSP -> Open `tests/security/test-headers.js`.
2. **Add a Failing Test Case:**
   Add a test case describing the defect. Example: ensuring phone numbers with special characters are sanitized:
   ```javascript
   await test('Rejects phone numbers with invalid characters', async () => {
     const res = await handler({
       httpMethod: 'POST',
       headers: {},
       body: JSON.stringify({ name: 'Test', phone: '<script>alert(1)</script>' })
     });
     assert.strictEqual(res.statusCode, 400);
   });
   ```
3. **Run the Test to Confirm Failure:**
   ```powershell
   node tests/security/test-function.js
   ```
   Confirm the test fails as expected.
4. **Apply the Minimal Code Fix:**
   Edit the handler or schema (e.g. `netlify/functions/submit-lead.js`) to resolve the defect.
5. **Re-Run the Test to Confirm Resolution:**
   ```powershell
   node tests/security/test-function.js
   ```
   Confirm the test passes.
6. **Run Full Security Suite:**
   ```powershell
   npm run test:security
   ```
   Confirm zero regressions across all other suites.
