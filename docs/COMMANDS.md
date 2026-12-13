# Builtbyus Studio — Complete Command Reference

This cheat sheet provides exact terminal commands for local development, dependency management, testing, diagnostics, process management, and Git version control on Windows (PowerShell) and cross-platform environments.

---

## 1. Project Lifecycle & NPM Scripts

Every command in this section is defined in `package.json` or native to `npm`.

### Install Dependencies
```powershell
# Standard local installation:
npm install

# Clean, deterministic installation for CI / Production:
npm ci
```
- **What It Does:** `npm install` installs dependencies declared in `package.json`. `npm ci` removes `node_modules` and installs directly from `package-lock.json` to guarantee bit-for-bit identical packages.
- **When to Use:** Use `npm install` when cloning the repo or adding a dependency; use `npm ci` in CI workflows or for clean rebuilds.
- **Safety:** Safe.

### Start Local Development Server
```powershell
# Via npm script:
npm run dev

# Direct node invocation:
node server.js
```
- **What It Does:** Starts the native Node.js HTTP server on `http://localhost:3000`, loads `.env`, binds Netlify function routers, applies security headers, and serves static files.
- **When to Use:** Primary command for local coding and testing.
- **Safety:** Safe. Press `Ctrl + C` to stop.

### Start Production Server
```powershell
npm start
```
- **What It Does:** Executes `"node server.js"`. Configured as standard Node.js server start script.
- **When to Use:** When deploying to Node-based hosting platforms or local production simulations.
- **Safety:** Safe.

### Build Public Dashboard Config
```powershell
npm run build
```
- **What It Does:** Executes `node scripts/build-config.js` (configured in `netlify.toml` as `[build] command`) to generate `public/assets/js/analytics-config.js` from `SUPABASE_URL` and `SUPABASE_ANON_KEY`, while failing non-zero if a private `service_role` or `sb_secret_` key is mistakenly supplied. Static HTML/CSS/JS/images in `public/` require no bundler compilation.
- **Safety:** Safe. Emits empty strings when env vars are unset so zero credentials enter Git.

### Run Automated Security Test Suite
```powershell
npm run test:security
```
- **What It Does:** Executes `node tests/security/run-all.js`, running all 8 test modules (headers/isolation, CSP, function validation, tracking, analytics API, RLS schema, behavioral constraints, and secret audits).
- **When to Use:** Before committing code, after updating dependencies, or before deploying.
- **Safety:** Safe. Non-destructive; does not delete production data.

---

## 2. Individual Security & QA Test Commands

Run individual test modules to diagnose specific subsystems without running the full suite:

```powershell
# Test 1: Security Headers, CSP & public/ Isolation (netlify.toml and live server)
node tests/security/test-headers.js

# Test 2: Real Browser CSP Compliance (launches Chrome/Edge headless)
node tests/security/test-browser-csp.js

# Test 3: Lead Submission Serverless Function (Zod boundaries & validation)
node tests/security/test-function.js

# Test 4: Analytics Tracking Serverless Function (track.js payload limits)
node tests/security/test-analytics.js

# Test 5: Analytics Reporting API (JWT authentication & email allowlist)
node tests/security/test-analytics-api.js

# Test 6: Database Schema & Live Supabase RLS Hardening (probes anon access)
node tests/security/test-rls-schema.js

# Test 7: Behavioral Boundary Defense (anti-tampering & DoS payload tests)
node tests/security/test-behavioral.js

# Test 8: Secret Leakage & NPM Dependency Audit (scans git history and CVEs)
node tests/security/test-secrets-audit.js
```

---

## 3. Dependency & Security Auditing Commands

```powershell
# 1. Inspect top-level installed dependencies and resolved versions:
npm list --depth=0

# 2. Check for outdated packages against npm registry:
npm outdated

# 3. Perform automated vulnerability audit of dependencies:
npm audit

# 4. Export detailed vulnerability report in JSON:
npm audit --json
```
- **What They Do:** Inspects package tree, identifies available minor/major updates, and flags known CVEs in the dependency tree.
- **When to Use:** Regular maintenance and security audits.
- **Safety:** 100% safe read-only operations. Never run `npm audit fix --force` blindly without reviewing diffs.

---

## 4. Runtime & Tool Version Checks

Run these commands to confirm your local environment meets requirements:

```powershell
# Node.js version (Recommended: v18.x or v20.x LTS)
node -v

# npm CLI version (Recommended: v9.x or v10.x)
npm -v

# Git version
git --version

# PowerShell version
$PSVersionTable.PSVersion
```

---

## 5. Port & Process Diagnostics (Windows PowerShell)

Use these commands when `server.js` fails with `EADDRINUSE: address already in use :::3000`.

### Check Port 3000 Ownership
```powershell
Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue | Format-Table OwningProcess, LocalAddress, LocalPort, State
```
- **What It Does:** Lists any active process listening on port 3000 and outputs its Process ID (`OwningProcess`).
- **Safety:** Safe read-only command.

### Identify the Process Name
```powershell
# Replace <PID> with the OwningProcess number from the previous command
Get-Process -Id <PID>
```
- **What It Does:** Displays the process name, memory usage, and executable path for that PID.
- **Safety:** Safe read-only command.

### Terminate a Hanging Process
```powershell
# Gracefully stop the process:
Stop-Process -Id <PID>

# Forcefully stop if hanging:
Stop-Process -Id <PID> -Force
```
- **When to Use:** When an orphaned Node.js background instance holds port 3000 open.
- **Safety:** Be cautious to terminate only the Node.js process owning port 3000.

### Launch Local Server on an Alternative Port
```powershell
$env:PORT=3001; node server.js
```
- **What It Does:** Temporarily sets the `PORT` environment variable to 3001 for this command only.
- **Safety:** Safe.

---

## 6. JavaScript & Configuration Syntax Checks

Validate file syntax before executing code:

```powershell
# Check server.js syntax:
node --check server.js

# Check all serverless functions syntax:
Get-ChildItem -Path .\netlify\functions\*.js | ForEach-Object { node --check $_.FullName }

# Check all security test files syntax:
Get-ChildItem -Path .\tests\security\*.js, .\public\assets\js\*.js | ForEach-Object { node --check $_.FullName }
```

---

## 7. Safe Git Status, Recovery & Branching Commands

Use these Git workflows to inspect changes, create recovery points, and review diffs safely:

### 1. Safe Status Check
```powershell
git status -s
```
- **What It Does:** Shows a compact list of modified (`M`), added (`A`), or untracked (`??`) files.
- **Safety:** 100% safe.

### 2. Review Diffs Before Committing
```powershell
# View changes across all tracked files:
git diff

# View staged changes:
git diff --staged

# View diff for a specific file:
git diff index.html
```

### 3. Create an Instant Safe Recovery Point (Stash)
```powershell
# Save current uncommitted work to a labeled stash:
git stash save "Recovery point before manual changes - $(Get-Date -Format 'yyyy-MM-dd HH:mm')"

# List all available recovery points:
git stash list

# Restore the most recent recovery point:
git stash pop
```
- **When to Use:** Before attempting manual fixes or testing changes that might need to be rolled back.
- **Safety:** Completely safe; preserves modifications in Git stash storage.

### 4. Create an Experimental Branch
```powershell
# Create and switch to a temporary debugging branch:
git checkout -b fix/manual-investigation

# Return to master/main safely:
git checkout master
```

### 5. Verify Clean Status Before Pushing
```powershell
# Verify no unstaged secret files or temporary assets exist:
git status
```
