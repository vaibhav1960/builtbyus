const assert = require('assert');

// Removed top-level require, will require dynamically in run()
async function run() {
  console.log('--- Testing Analytics API (analytics) ---');
  let passed = 0;
  let failed = 0;

  const origEnv = { ...process.env };
  process.env.NODE_ENV = 'test';
  process.env.SUPABASE_URL = 'http://test-url.com';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test_key';
  process.env.AUTHORIZED_EMAILS = 'admin@builtbyus.co.in';

  const { resolvePublicConfig } = require('../../scripts/build-config');

  const mockGetUser = async (token) => {
    if (token === 'valid_token_admin') return { data: { user: { email: 'admin@builtbyus.co.in' } }, error: null };
    if (token === 'valid_token_hacker') return { data: { user: { email: 'hacker@evil.com' } }, error: null };
    if (token === 'valid_token_no_email') return { data: { user: { id: 'anon-uid' } }, error: null };
    return { data: { user: null }, error: new Error('Invalid token') };
  };

  const mockRpc = async (fnName, params) => {
    if (fnName === 'get_analytics_summary') {
      const now = new Date();
      const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
      const todayStr = formatter.format(now);
      
      return {
        data: [
          { day: todayStr, page_views: 15, unique_visitors: 8 }
        ],
        error: null
      };
    }
    return { data: null, error: new Error('Unknown RPC') };
  };

  const supabaseMock = {
    createClient: () => ({
      auth: { getUser: mockGetUser },
      rpc: mockRpc
    })
  };

  const Module = require('module');
  const originalRequire = Module.prototype.require;
  Module.prototype.require = function(request) {
    if (request === '@supabase/supabase-js') return supabaseMock;
    return originalRequire.apply(this, arguments);
  };

  async function test(description, fn) {
    try {
      await fn();
      console.log(`  ✓ ${description}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${description}`);
      console.error(`    Error: ${err.message}`);
      failed++;
    }
  }

  // Clear cache in case it was already loaded by another test suite
  delete require.cache[require.resolve('../../netlify/functions/analytics')];
  const { handler } = require('../../netlify/functions/analytics');

  await test('Rejects non-GET methods with HTTP 405', async () => {
    const res = await handler({ httpMethod: 'POST', headers: {} });
    assert.strictEqual(res.statusCode, 405);
  });

  await test('Rejects missing authorization header with HTTP 401', async () => {
    const res = await handler({ httpMethod: 'GET', headers: {} });
    assert.strictEqual(res.statusCode, 401);
  });

  await test('Rejects invalid or expired token with HTTP 401', async () => {
    const res = await handler({ httpMethod: 'GET', headers: { authorization: 'Bearer bad_token' } });
    assert.strictEqual(res.statusCode, 401);
  });

  await test('Rejects unauthorized team member with HTTP 403 (allowlist enforcement)', async () => {
    const res = await handler({ httpMethod: 'GET', headers: { authorization: 'Bearer valid_token_hacker' } });
    assert.strictEqual(res.statusCode, 403);
    const body = JSON.parse(res.body);
    assert(body.error.includes('allowlist'));
  });

  await test('Accepts authorized team member and returns aggregated metrics accurately', async () => {
    const res = await handler({ httpMethod: 'GET', headers: { authorization: 'Bearer valid_token_admin' } });
    assert.strictEqual(res.statusCode, 200);
    const body = JSON.parse(res.body);
    assert.strictEqual(body.metrics.today.page_views, 15);
    assert.strictEqual(body.metrics.today.unique_visitors, 8);
    // Because today is also part of 7 days
    assert.strictEqual(body.metrics.seven_days.page_views, 15);
  });

  await test('Accepts capitalized Authorization header and fails closed when allowlist is empty or email is missing', async () => {
    const resCap = await handler({ httpMethod: 'GET', headers: { Authorization: 'Bearer valid_token_admin' } });
    assert.strictEqual(resCap.statusCode, 200);

    const resNoEmail = await handler({ httpMethod: 'GET', headers: { authorization: 'Bearer valid_token_no_email' } });
    assert.strictEqual(resNoEmail.statusCode, 403);

    const prevAllow = process.env.AUTHORIZED_EMAILS;
    process.env.AUTHORIZED_EMAILS = '';
    const resEmptyAllow = await handler({ httpMethod: 'GET', headers: { authorization: 'Bearer valid_token_admin' } });
    assert.strictEqual(resEmptyAllow.statusCode, 403);
    process.env.AUTHORIZED_EMAILS = prevAllow;
  });

  await test('Public analytics config builder extracts safe anon config without failing when unset', async () => {
    const prevUrl = process.env.SUPABASE_URL;
    const prevAnon = process.env.SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_ANON_KEY;
    const emptyCfg = resolvePublicConfig();
    assert.strictEqual(emptyCfg.supabaseUrl, '');
    assert.strictEqual(emptyCfg.supabaseAnonKey, '');

    process.env.SUPABASE_URL = 'https://example.supabase.co/some/path';
    process.env.SUPABASE_ANON_KEY = 'anon_public_demo_key';
    const populatedCfg = resolvePublicConfig();
    assert.strictEqual(populatedCfg.supabaseUrl, 'https://example.supabase.co');
    assert.strictEqual(populatedCfg.supabaseAnonKey, 'anon_public_demo_key');

    if (prevUrl !== undefined) process.env.SUPABASE_URL = prevUrl; else delete process.env.SUPABASE_URL;
    if (prevAnon !== undefined) process.env.SUPABASE_ANON_KEY = prevAnon; else delete process.env.SUPABASE_ANON_KEY;
  });

  // Restore require and env
  Module.prototype.require = originalRequire;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.AUTHORIZED_EMAILS;
  Object.assign(process.env, origEnv);

  if (failed > 0) throw new Error(`${failed} tests failed`);
  console.log(`  ${passed} passed, ${failed} failed, 0 skipped.\n`);
  return { passed, failed, skipped: 0 };
}

if (require.main === module) {
  run().catch(() => process.exit(1));
}
module.exports = run;
