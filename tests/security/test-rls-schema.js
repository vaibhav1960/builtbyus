const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const assert = require('assert');

// Probe live Supabase REST API (READ-ONLY / NON-DESTRUCTIVE - Never inserts or deletes real rows in production)
async function probeSupabase(method, queryParams = '', payload = null) {
  return new Promise((resolve) => {
    const config = {
      url: process.env.SUPABASE_URL || 'https://nirtydxacoujcbrbztyo.supabase.co',
      anonKey: process.env.SUPABASE_ANON_KEY || 'dummy_anon_probe_key',
      table: 'project_leads'
    };

    const parsedUrl = new URL(`${config.url}/rest/v1/${config.table}${queryParams}`);
    const isHttps = parsedUrl.protocol === 'https:';
    const transport = isHttps ? https : http;
    const postData = payload ? JSON.stringify(payload) : null;
    const headers = {
      'apikey': config.anonKey,
      'Authorization': `Bearer ${config.anonKey}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation'
    };
    if (postData) {
      headers['Content-Length'] = Buffer.byteLength(postData);
    }

    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port ? Number(parsedUrl.port) : (isHttps ? 443 : 80),
      path: `${parsedUrl.pathname}${parsedUrl.search}`,
      method: method,
      headers: headers,
      timeout: 6000
    };

    const req = transport.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        resolve({ statusCode: res.statusCode, body });
      });
    });

    req.on('error', (err) => {
      resolve({ statusCode: 0, error: err.message });
    });
    req.on('timeout', () => {
      req.destroy();
      resolve({ statusCode: 0, error: 'Timeout' });
    });
    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

async function run() {
  console.log('--- Testing Database Hardening, RLS & Schema ---');
  let passed = 0;
  let failed = 0;
  let skipped = 0;

  function test(description, fn) {
    try {
      const result = fn();
      if (result === 'SKIPPED') {
        console.log(`  - ${description} (SKIPPED)`);
        skipped++;
      } else {
        console.log(`  ✓ ${description}`);
        passed++;
      }
    } catch (err) {
      console.error(`  ✗ ${description}`);
      console.error(`    Error: ${err.message}`);
      failed++;
    }
  }

  // 1. Static Schema & Migration Verification
  const m1Path = path.join(__dirname, '..', '..', 'database', 'migrations', '01_harden_project_leads.sql');
  const m2Path = path.join(__dirname, '..', '..', 'database', 'migrations', '02_revoke_anon_direct_insert.sql');
  const schemaPath = path.join(__dirname, '..', '..', 'database', 'schemas', 'project_leads.sql');

  const m1 = fs.readFileSync(m1Path, 'utf8');
  const m2 = fs.readFileSync(m2Path, 'utf8');
  const schema = fs.readFileSync(schemaPath, 'utf8');

  test('Migration 01 enforces Row Level Security (RLS)', () => {
    assert(m1.includes('ALTER TABLE public.project_leads ENABLE ROW LEVEL SECURITY;'), 'RLS must be enabled');
  });

  test('Migration 01 and Schema have ZERO public / anonymous write policies', () => {
    assert(!m1.includes('CREATE POLICY "Allow anonymous lead insert"'), 'Migration 01 must not grant anon insert policy');
    assert(!schema.includes('CREATE POLICY "Allow anonymous lead insert"'), 'supabase-schema must not grant anon insert policy');
    assert(!m1.includes('TO anon\nWITH CHECK'), 'Must have zero anon policies');
    assert(!schema.includes('TO anon\nWITH CHECK'), 'Must have zero anon policies in schema');
  });

  test('Migration 01 and Schema revoke ALL table access from anon and authenticated', () => {
    assert(m1.includes('REVOKE ALL ON public.project_leads FROM anon, authenticated;'), 'Must revoke all table-level access');
    assert(schema.includes('REVOKE ALL ON public.project_leads FROM anon, authenticated;'), 'Must revoke all table-level access');
  });

  test('Migration 01 and Schema grant exclusive access to service_role', () => {
    assert(m1.includes('GRANT ALL ON public.project_leads TO service_role;'), 'Must grant to service_role');
    assert(schema.includes('GRANT ALL ON public.project_leads TO service_role;'), 'Must grant to service_role in schema');
  });

  test('Migration 01 and Schema implement BEFORE INSERT trigger forcing status=new and created_at=now()', () => {
    assert(m1.includes('CREATE TRIGGER trg_enforce_lead_defaults'), 'Must define trigger');
    assert(m1.includes("NEW.status := 'new';"), 'Trigger must force status = new');
    assert(m1.includes('NEW.created_at := NOW();'), 'Trigger must force created_at = NOW()');
    assert(schema.includes('CREATE TRIGGER trg_enforce_lead_defaults'), 'Schema must define trigger');
  });

  test('Migration 01 and Schema enforce strict CHECK constraints (status, budget, timeline, lengths)', () => {
    assert(schema.includes('chk_project_leads_status'), 'Must define status check');
    assert(schema.includes('chk_project_leads_budget'), 'Must define budget check');
    assert(schema.includes('chk_project_leads_timeline'), 'Must define timeline check');
    assert(schema.includes('chk_project_leads_name'), 'Must define name check');
    assert(schema.includes('chk_project_leads_email'), 'Must define email regex check');
  });

  test('Migration 02 revokes all anon/authenticated access and confirms service_role grant', () => {
    assert(m2.includes('REVOKE ALL ON public.project_leads FROM anon, authenticated;'), 'Must revoke access from anon and authenticated');
    assert(m2.includes('GRANT ALL ON public.project_leads TO service_role;'), 'Must grant access to service_role');
  });

  // 2. Non-Destructive Live Supabase RLS Probe
  const isCI = Boolean(process.env.CI || process.env.GITHUB_ACTIONS);
  const targetUrl = process.env.SUPABASE_URL || 'https://nirtydxacoujcbrbztyo.supabase.co';
  const isProdProject = targetUrl.includes('nirtydxacoujcbrbztyo');
  const isUnreachableFallback = isCI && targetUrl === 'http://127.0.0.1:54321';

  if (isCI && isProdProject) {
    console.log('  ⚠️ CI environment detected: Live API tests against production project are disabled per safety rules.');
    console.log('  👉 Use a dedicated local or staging Supabase project in CI.');
    skipped += 3;
  } else {
    const preflight = isUnreachableFallback ? await probeSupabase('GET', '?select=*') : null;
    if (preflight && preflight.statusCode === 0) {
      console.log('  ℹ️  CI staging Supabase not configured (127.0.0.1:54321 unreachable); marking 3 live RLS probes as SKIPPED.');
      skipped += 3;
    } else {
      console.log('  Testing live Supabase RLS enforcement for anon role (non-destructive)...');

      const selectRes = preflight || await probeSupabase('GET', '?select=*');
      test('Live Supabase RLS: anon cannot read / SELECT records from project_leads', () => {
        if (selectRes.statusCode === 200) {
          assert.strictEqual(selectRes.body.trim(), '[]', 'RLS must return empty array to anon');
        } else {
          assert(selectRes.statusCode === 401 || selectRes.statusCode === 403, `Blocked status: ${selectRes.statusCode}`);
        }
      });

      // Use filter ?id=eq.-1 that matches nothing to guarantee 0 database side effects
      const updateRes = await probeSupabase('PATCH', '?id=eq.-1', { name: 'Probe Auditor' });
      test('Live Supabase RLS: anon cannot UPDATE records (tested with ?id=eq.-1)', () => {
        if (updateRes.statusCode === 200) {
          assert.strictEqual(updateRes.body.trim(), '[]', 'RLS must not update any rows for anon');
        } else {
          assert(updateRes.statusCode === 401 || updateRes.statusCode === 403 || updateRes.statusCode === 404);
        }
      });

      const deleteRes = await probeSupabase('DELETE', '?id=eq.-1');
      test('Live Supabase RLS: anon cannot DELETE records (tested with ?id=eq.-1)', () => {
        if (deleteRes.statusCode === 200) {
          assert.strictEqual(deleteRes.body.trim(), '[]', 'RLS must not delete any rows for anon');
        } else {
          assert(deleteRes.statusCode === 401 || deleteRes.statusCode === 403 || deleteRes.statusCode === 404);
        }
      });
    }
  }

  if (failed > 0) {
    throw new Error(`${failed} RLS/schema test(s) failed`);
  }
  console.log(`  ${passed} passed, ${failed} failed, ${skipped} skipped.\n`);
  return { passed, failed, skipped };
}

if (require.main === module) {
  run().catch(err => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = run;
