# Builtbyus Studio — Manual Debugging Handbook

This handbook is written for a software architect or engineer who needs to manually diagnose, isolate, and fix problems across the Builtbyus codebase without automated AI tools. Every section details symptoms, inspection targets, browser/terminal debugging procedures, minimal safe fixes, and rollback instructions using the actual project files.

---

## General Manual Debugging Methodology

When encountering an unexpected bug or system failure, follow this 6-step discipline:
1. **Observe and Replicate:** Note the exact HTTP status code, console error, or visual failure.
2. **Inspect the Periphery First:** Check terminal output, browser developer console, and Network tab.
3. **Trace the Data Flow:** Identify whether the breakdown occurs at the Client Tier (`index.html`), Edge Routing Tier (`server.js` / `netlify.toml`), Function Compute Tier (`netlify/functions/*`), or Database Tier (`public.project_leads`).
4. **Isolate Root Cause:** Verify configuration variables and database constraints before modifying code.
5. **Apply Minimal Targeted Fix:** Change only the specific line or configuration setting required.
6. **Verify and Regression Test:** Run `npm run test:security` and manual browser tests to confirm the fix introduced no regressions.

---

## 1. Application Fails to Start

### Symptoms
Running `npm run dev` or `node server.js` fails immediately with a terminal stack trace, or the command exits without output.

### Where to Look First
- PowerShell / Terminal output.
- Check port 3000 status on the host machine.

### Files to Inspect
- `server.js` (entry point).
- `.env` (check for syntax errors or corrupted lines).

### Diagnostic Commands (PowerShell)
```powershell
# Check if port 3000 is already in use by another running process
Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue | Format-Table OwningProcess, LocalAddress, LocalPort, State

# Identify which process owns the port (replace <PID> with OwningProcess from above)
Get-Process -Id <PID>
```
*Safety Note:* Read-only inspection commands; 100% safe to run.

### Root Cause & Minimal Safe Fix
1. **Port Collision (`EADDRINUSE: address already in use :::3000`):**
   - Another Node instance or background process is already bound to port 3000.
   - *Fix:* Either stop the existing process (`Stop-Process -Id <PID>`), or launch with a custom port:
     ```powershell
     $env:PORT=3001; node server.js
     ```
2. **Syntax Error in `server.js`:**
   - Run Node syntax check without executing:
     ```powershell
     node --check server.js
     ```
   - Fix the syntax error indicated at the line and character position.

### Verification
Run `npm run dev` and confirm the startup banner appears:
```
🚀 Builtbyus is running locally!
👉 Local: http://localhost:3000
```

---

## 2. `npm install` or Dependency Errors

### Symptoms
`npm install` or `npm ci` fails with `EACCES`, `EEXIST`, `ETARGET`, or `EINTEGRITY`.

### Where to Look First
- Terminal npm error log output (`npm-debug.log`).
- `package.json` vs `package-lock.json`.

### Files to Inspect
- `package.json`
- `package-lock.json`

### Diagnostic Commands (PowerShell)
```powershell
# Verify Node and npm runtime versions
node -v
npm -v

# Inspect installed dependency tree without modifying files
npm list --depth=0
```

### Root Cause & Minimal Safe Fix
1. **Node Version Mismatch:**
   - Dependencies like `puppeteer-core` require Node.js 18+. If running on Node 14 or 16, installation fails.
   - *Fix:* Upgrade local Node.js to Node 20 LTS.
2. **Lockfile Out of Sync:**
   - *Safe Procedure:* Never delete `package-lock.json` routinely. Run:
     ```powershell
     npm install --package-lock-only
     ```
   - This regenerates missing lock definitions while preserving dependency constraints.

---

## 3. Build, Script & Syntax Errors

### Symptoms
Running `npm run test:security` or starting a script fails with `SyntaxError: Unexpected token` or `Cannot find module`.

### Where to Look First
- Node.js traceback indicating file path, line number, and character caret (`^`).

### Files to Inspect
- File reported in stack trace (e.g. `netlify/functions/submit-lead.js` or `tests/security/*.js`).

### Diagnostic Commands
```powershell
# Check syntax of all JavaScript files across the project
Get-ChildItem -Recurse -Filter *.js -Exclude node_modules | ForEach-Object {
    node --check $_.FullName
    if ($LASTEXITCODE -eq 0) { Write-Host "✓ OK: $($_.Name)" -ForegroundColor Green }
}
```

### Root Cause & Minimal Safe Fix
- Missing closing parenthesis, misplaced comma, or invalid JSON payload inside JavaScript literals.
- Fix the targeted line in the affected file and re-run syntax check.

---

## 4. Frontend Blank Screen or Rendering Errors

### Symptoms
Navigating to `http://localhost:3000` renders a blank white page, broken styling, or unstyled text.

### Where to Look First
- Browser Developer Tools -> **Console** tab (`F12` in Chrome/Edge).
- Browser Developer Tools -> **Network** tab (look for red HTTP 404, 403, or failed CDN loads).

### Files to Inspect
- `public/index.html` (specifically `<head>` CDN scripts and CSS links).
- `server.js` (MIME types dictionary).

### Common Root Causes & Safe Fixes
1. **CDN Script Blocked by CSP or Offline Mode:**
   - *Console Log:* `Refused to load script from 'https://cdn.tailwindcss.com' because it violates CSP...`
   - *Fix:* Verify `netlify.toml` and `server.js` include `https://cdn.tailwindcss.com` and `https://cdnjs.cloudflare.com` in `script-src`.
   - If developing offline without internet, CDN scripts cannot resolve. Connect to the internet or install local asset bundles.
2. **Incorrect MIME Type on Local Server:**
   - *Console Log:* `Refused to execute script from ... because its MIME type ('text/plain') is not executable`.
   - *Fix:* Check `MIME_TYPES` in `server.js` to ensure the file extension has the appropriate `Content-Type` header (e.g. `.js` -> `application/javascript; charset=utf-8`).

---

## 5. Broken Routes or API Requests

### Symptoms
Submitting the lead form fails with an alert, or navigating to `/privacy` returns a generic 404.

### Where to Look First
- Browser Network tab: filter by `Fetch/XHR`.
- Click the failed request to view **Headers**, **Payload**, and **Response**.

### Files to Inspect
- `server.js` (local route dispatchers at lines 106-175).
- `netlify.toml` (redirect rules at lines 7-21).
- `index.html` (form fetch target at line 1594).

### Diagnostic Procedure
1. Confirm the endpoint URL matches:
   - Lead submission must target: `/.netlify/functions/submit-lead`
   - Analytics tracking must target: `/.netlify/functions/track`
   - Dashboard API must target: `/.netlify/functions/analytics`
2. Test the local function directly via PowerShell:
   ```powershell
   # Test local function endpoint
   Invoke-RestMethod -Uri "http://localhost:3000/.netlify/functions/submit-lead" -Method Post -Body '{"name":"Test Diagnosis","email":"test@example.com"}' -ContentType "application/json"
   ```

---

## 6. HTTP Status Code Reference & Diagnostics

### HTTP 400 Bad Request
- **Cause:** Zod validation rejected the request body or JSON payload is malformed.
- **Where to Inspect:** `netlify/functions/submit-lead.js` (lines 20-71) or `netlify/functions/track.js`.
- **Response Format:** `{ "error": "Validation error: <details>" }`
- **Common Triggers:**
  - `name` is blank or exceeds 100 characters.
  - `email` is invalid and `phone` was omitted (at least one contact method is required).
  - Client sent an unapproved `budget` or `timeline` string.
  - Unknown fields were sent in payload (rejected by Zod `.strict()`).

### HTTP 401 Unauthorized
- **Cause:** Missing, invalid, or expired JWT token in protected API request.
- **Where to Inspect:** `netlify/functions/analytics.js` (lines 9-28), `public/analytics.html`, and `public/assets/js/analytics-dashboard.js`.
- **Fix:** On dashboard, sign out and sign in again to refresh the Supabase session token.

### HTTP 403 Forbidden
- **Cause:** User authenticated successfully with Supabase, but their email is not authorized for dashboard access.
- **Where to Inspect:** `netlify/functions/analytics.js` (line 35).
- **Fix:** Add the user's email to `AUTHORIZED_EMAILS` in `.env` or Netlify environment variables:
  ```env
  AUTHORIZED_EMAILS=admin@builtbyus.co.in,team@builtbyus.co.in
  ```

### HTTP 404 Not Found
- **Cause:** Request path does not match any file or Netlify function.
- **Where to Inspect:** `netlify.toml` redirects and `server.js` clean-URL handler.
- **Fix:** Check spelling of the URL. Ensure file exists on disk (e.g. `privacy.html`).

### HTTP 405 Method Not Allowed
- **Cause:** Sending a `GET` request to `submit-lead` or `track` (which require `POST`), or sending a `POST` request to `analytics` (which requires `GET`).
- **Fix:** Adjust the HTTP verb in the client request.

### HTTP 413 Payload Too Large
- **Cause:** Payload sent to `/.netlify/functions/track` exceeds the strict 2048-byte boundary.
- **Where to Inspect:** `netlify/functions/track.js` (lines 23-25).
- **Fix:** Keep tracking payloads lightweight (`{ visitor_id, path }`).

### HTTP 429 Too Many Requests
- **Cause:** IP address exceeded the Upstash rate limit threshold (60 requests/minute in `track.js`).
- **Where to Inspect:** `netlify/functions/track.js` (lines 58-66).
- **Fix:** Wait 60 seconds for the Redis key `rl:track:<IP>` to expire.

### HTTP 500 Internal Server Error
- **Cause:** Unhandled exception or missing server configuration.
- **Where to Inspect:** Function terminal logs or Netlify Function log console.
- **Primary Cause in `submit-lead.js`:** `SUPABASE_SERVICE_ROLE_KEY` environment variable is completely missing or empty.

### HTTP 502 Bad Gateway
- **Cause:** Function executed, but upstream Supabase database rejected the REST insertion (invalid credentials, database unreachable, or CHECK constraint violation).
- **Where to Inspect:** Supabase project status; function logs reporting `Supabase DB error: <status> <body>`.

---

## 7. Backend Crashes & Unhandled Exceptions

### Symptoms
Local server stops running or Netlify function returns execution timeout.

### Where to Look First
- Server terminal output for uncaught exception traces.

### Isolation Procedure
1. Check if the function handler has a `try { ... } catch (err)` block wrapping asynchronous operations.
2. Verify all `Promise` executions have `.catch()` or `await` inside `try/catch`.
3. Check `server.js` line 110-126: verifies local runner catches errors in required handlers and responds with HTTP 500 rather than crashing the process.

---

## 8. Database Connection Failures

### Symptoms
Function logs display `Supabase request timed out` or `ECONNREFUSED`.

### Where to Look First
- Supabase Project Status Dashboard (check if project is paused or under maintenance).
- Verify `SUPABASE_URL` in `.env` matches your active Supabase project URL (`https://<project-ref>.supabase.co`).

### Diagnostic Commands (PowerShell)
```powershell
# Test TCP/TLS connection to Supabase host directly
Test-NetConnection -ComputerName nirtydxacoujcbrbztyo.supabase.co -Port 443
```

### Minimal Safe Fix
- If Supabase project is **paused** (common on free tier after inactivity), log into the Supabase web dashboard and click **Restore Project**.
- Verify DNS resolution of the Supabase project domain.

---

## 9. SQL Errors & Schema Mismatches

### Symptoms
Function returns HTTP 502 with error message `new row for relation "project_leads" violates check constraint "chk_project_leads_name"` or similar.

### Where to Look First
- `database/schemas/project_leads.sql` (lines 31-76).
- `netlify/functions/submit-lead.js` (lines 169-186).

### Diagnostic Procedure
1. Read the exact constraint name in the Supabase error response:
   - `chk_project_leads_status`: Sent status value not in allowed set (`new`, `contacted`, `qualified`, `converted`, `archived`).
   - `chk_project_leads_budget`: Budget string does not match allowed budget enum.
   - `chk_project_leads_timeline`: Timeline string does not match allowed timeline enum.
   - `chk_project_leads_name`: Name was empty or exceeded 100 characters.
   - `chk_project_leads_email`: Email does not match standard email regex.
2. Verify trigger `enforce_lead_defaults()`:
   - In Supabase SQL Editor:
     ```sql
     SELECT trigger_name, event_manipulation, action_statement
     FROM information_schema.triggers
     WHERE event_object_table = 'project_leads';
     ```

---

## 10. Authentication & Session Problems

### Symptoms
Agency team member cannot log into `/analytics.html`; receives "Invalid login credentials".

### Where to Look First
- Supabase Dashboard -> **Authentication** -> **Users**.
- Browser Console on `public/analytics.html` (`public/assets/js/analytics-dashboard.js`).

### Root Cause & Safe Fix
1. **User Account Does Not Exist in Supabase:**
   - In Supabase Dashboard -> Authentication -> Users -> Click **Add User** -> **Create User**.
   - Enter team member email and password.
2. **Missing `AUTHORIZED_EMAILS` Entry:**
   - If authentication succeeds in Supabase but API returns HTTP 403, add the user's email to `AUTHORIZED_EMAILS` in `.env` and in Netlify Site Settings.

---

## 11. Analytics Data Not Appearing

### Symptoms
Dashboard displays "No traffic data recorded yet" or 0 pageviews despite website visits.

### Where to Look First
1. Open public website with browser devtools Network tab open.
2. Verify request to `/.netlify/functions/track` succeeds with HTTP 200.
3. Check `public/assets/js/analytics-tracker.js` line 3: notice it explicitly ignores `/analytics` pages to prevent skewing stats.

### Isolation Procedure
1. Check if database table `public.analytics_events` contains records:
   ```sql
   SELECT COUNT(*) FROM public.analytics_events;
   ```
2. Test RPC function execution directly in Supabase SQL Editor:
   ```sql
   SELECT public.get_analytics_summary('Asia/Kolkata');
   ```
   If this query fails with `function public.get_analytics_summary does not exist`, execute `database/schemas/analytics_rpc.sql` in the SQL editor.

---

## 12. CORS & Content Security Policy Errors

### Symptoms
Browser console displays:
`Refused to connect to '...' because it violates the following Content Security Policy directive: "connect-src 'self'"`

### Where to Look First
- `netlify.toml` (lines 28) and `server.js` (lines 51-64).

### Root Cause & Safe Fix
- The application architecture enforces `connect-src 'self'` across all public marketing pages (`/*`). Only `/analytics*` explicitly permits the single Supabase Auth origin (`https://nirtydxacoujcbrbztyo.supabase.co`).
- If an integration is required, proxy the call through a Netlify Serverless Function (`/.netlify/functions/...`), allowing the browser to connect to `'self'`.

---

## 13. Security Header Failures

### Symptoms
Security test runner reports: `Server returns Content-Security-Policy: FAILED`.

### Diagnostic Commands
```powershell
# Run security test suite to see exact failed assertion
node tests/security/test-headers.js
```

### Root Cause & Fix
- Check `server.js` lines 46-79. Confirm `setSecurityHeaders(res)` is called on every request before sending the response body.
- Compare with `netlify.toml` lines 24-36. Ensure directive values match between both files.

---

## 14. Environment Variable Problems

### Symptoms
Serverless functions return 500 with `Server configuration error: Database access key is missing`.

### Where to Look First
- Local: `.env` file in project root.
- Production: Netlify Dashboard -> **Site configuration** -> **Environment variables**.

### Diagnostic Commands (PowerShell)
```powershell
# Check if .env exists locally (without displaying secret values)
Test-Path .env

# Verify variable keys defined in local .env
Get-Content .env | Where-Object { $_ -match '^[A-Z_]+=' } | ForEach-Object { $_.Split('=')[0] }
```

### Minimal Safe Fix
Ensure these exact variable names are declared:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `AUTHORIZED_EMAILS` (comma-separated list for dashboard)
- `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (for analytics rate limiting)

---

## 15. Deployment & Domain Configuration Problems

### Symptoms
Netlify build fails, or visiting `https://builtbyus.co.in` displays a Netlify 404.

### Where to Look First
- Netlify Build Log.
- Netlify DNS settings.

### Diagnostic Procedure
1. **Publish Directory:**
   - Verify `netlify.toml` has `publish = "public"`. Static website files live inside `public/`.
2. **Redirect Rules:**
   - Clean URLs require the rewrite rules in `netlify.toml` (lines 7-21).
3. **Custom Domain DNS:**
   - Verify Apex domain (`builtbyus.co.in`) has an `A` record pointing to Netlify's load balancer IP (`75.2.60.5`).
   - Verify `www` subdomain has a `CNAME` pointing to `<site-name>.netlify.app`.

---

## 16. Static Asset & File Path Problems

### Symptoms
Images in the portfolio section fail to render; browser displays broken image icon with HTTP 404.

### Where to Look First
- Browser Network tab: note requested image path (e.g. `/assets/images/portfolio/sole.png`).

### Files to Inspect
- `public/index.html` (search for `<img src="...">`).
- `public/assets/images/` directories.

### Diagnostic Commands (PowerShell)
```powershell
# List all portfolio image assets on disk
Get-ChildItem -Path .\public\assets\images\portfolio
```

### Root Cause & Fix
- Windows filesystem is case-insensitive, but Linux/Netlify servers are **case-sensitive**.
- If `public/index.html` requests `/assets/images/portfolio/Sole.png` and the disk file is `sole.png`, it works on local Windows dev but returns 404 in Netlify production.
- *Fix:* Ensure all filenames in HTML attributes match the exact lowercase filenames on disk.

---

## 17. Test Failures & Regressions

### Symptoms
`npm run test:security` exits with non-zero exit code and reports failures in summary.

### Diagnostic Command
```powershell
npm run test:security
```

### Systematic Resolution Procedure
1. Check which of the 8 suites failed:
   - `Header tests` -> Inspect `netlify.toml` & `server.js`.
   - `Browser CSP tests` -> Headless Chrome found a CSP violation; check console logs in test output.
   - `Function tests` -> Input validation or response format regression in `submit-lead.js`.
   - `Analytics tracking tests` -> Payload limit or schema regression in `track.js`.
   - `Analytics API tests` -> JWT logic or metric aggregation regression in `netlify/functions/analytics.js`.
   - `RLS & schema tests` -> Policy or constraint mismatch in SQL definitions.
   - `Behavioral tests` -> Boundary validation failure in serverless function.
   - `Secrets & audit tests` -> Vulnerable dependency or accidental credential committed in Git.
2. Run only the specific failing test module:
   ```powershell
   node tests/security/test-function.js
   ```
3. Apply targeted fix, re-run test, and verify suite returns `ALL SECURITY TEST SUITES PASSED`.
