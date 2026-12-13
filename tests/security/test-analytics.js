const assert = require('assert');

// Ensure test environment variables are established
process.env.NODE_ENV = 'test';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test_service_role_secret_key';

const { handler } = require('../../netlify/functions/track');

async function run() {
  console.log('--- Testing Analytics Tracking Function (track) ---');
  let passed = 0;
  let failed = 0;
  let skipped = 0;

  async function test(description, fn) {
    try {
      const result = await fn();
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

  // 1. Method check
  await test('Rejects non-POST methods with HTTP 405', async () => {
    const res = await handler({ httpMethod: 'GET', headers: {} });
    assert.strictEqual(res.statusCode, 405);
  });

  // 2. Malformed JSON check
  await test('Rejects malformed JSON body with HTTP 400', async () => {
    const res = await handler({
      httpMethod: 'POST',
      headers: { 'x-nf-client-connection-ip': '127.0.0.1' },
      body: 'not a json {{'
    });
    assert.strictEqual(res.statusCode, 400);
    const body = JSON.parse(res.body);
    assert(body.error.includes('Invalid JSON'));
  });

  // 3. Payload size check
  await test('Rejects oversized payload with HTTP 413', async () => {
    const res = await handler({
      httpMethod: 'POST',
      headers: { 'x-nf-client-connection-ip': '127.0.0.2' },
      body: 'A'.repeat(2049)
    });
    assert.strictEqual(res.statusCode, 413);
  });

  // 4. Invalid payload check
  await test('Rejects invalid payload schema with HTTP 400', async () => {
    const res = await handler({
      httpMethod: 'POST',
      headers: { 'x-nf-client-connection-ip': '127.0.0.3' },
      body: JSON.stringify({
        unknown: 'field',
        visitor_id: 123 // Should be a string
      })
    });
    assert.strictEqual(res.statusCode, 400);
  });

  // 5. Exclude dashboard traffic
  await test('Ignores /analytics traffic and returns 200 without DB insertion', async () => {
    const res = await handler({
      httpMethod: 'POST',
      headers: { 'x-nf-client-connection-ip': '127.0.0.4' },
      body: JSON.stringify({
        visitor_id: 'vid_test123',
        path: '/analytics/settings'
      })
    });
    assert.strictEqual(res.statusCode, 200);
    const body = JSON.parse(res.body);
    assert.strictEqual(body.note, 'ignored');
  });

  // 6. Valid event check
  await test('Accepts valid tracking event', async () => {
    const res = await handler({
      httpMethod: 'POST',
      headers: { 'x-nf-client-connection-ip': '127.0.0.5' },
      body: JSON.stringify({
        visitor_id: 'vid_test456',
        path: '/about'
      })
    });
    
    // For unit testing without DB credentials, expect 500 configuration error or database error
    if (process.env.SUPABASE_SERVICE_ROLE_KEY === 'test_service_role_secret_key') {
      assert([500, 401, 403].includes(res.statusCode), `Expected failure for dummy key, got ${res.statusCode}`);
    } else {
      assert([200, 503].includes(res.statusCode), `Expected 200 or 503, got ${res.statusCode}`);
    }
  });

  await test('[INTEGRATION] Successfully tracks analytics event with real DB', async () => {
    if (process.env.SUPABASE_SERVICE_ROLE_KEY === 'test_service_role_secret_key' || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return 'SKIPPED';
    }
    const res = await handler({
      httpMethod: 'POST',
      headers: { 'x-nf-client-connection-ip': '127.0.0.6' },
      body: JSON.stringify({
        visitor_id: 'vid_integration_test',
        path: '/test'
      })
    });
    
    // Fail if endpoint is incorrect or returns HTML (handled by checking valid API response)
    if (res.statusCode === 500 && res.body) {
      const b = JSON.parse(res.body);
      assert.notStrictEqual(b.error, 'Database error', 'Database insert failed (possible HTML/incorrect endpoint)');
    }
    assert.strictEqual(res.statusCode, 200, `Expected 200 for integration test, got ${res.statusCode}`);
  });

  // 8. Rate-limiting & fail-closed production safety (mocked Upstash Redis)
  await test('Enforces 60 req/min IP rate limit (429) and fail-closed production behavior (503)', async () => {
    const Module = require('module');
    const origRequire = Module.prototype.require;
    let fakeCount = 61;

    Module.prototype.require = function(request) {
      if (request === '@upstash/redis') {
        return {
          Redis: class {
            async incr() { return fakeCount; }
            async expire() { return 1; }
          }
        };
      }
      return origRequire.apply(this, arguments);
    };

    try {
      const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
      const prevTok = process.env.UPSTASH_REDIS_REST_TOKEN;
      const prevEnv = process.env.NODE_ENV;

      process.env.UPSTASH_REDIS_REST_URL = 'https://mock-redis.upstash.io';
      process.env.UPSTASH_REDIS_REST_TOKEN = 'mock_token';
      delete require.cache[require.resolve('../../netlify/functions/track')];
      const trackMocked = require('../../netlify/functions/track');

      const res429 = await trackMocked.handler({
        httpMethod: 'POST',
        headers: { 'x-nf-client-connection-ip': '203.0.113.5' },
        body: JSON.stringify({ visitor_id: 'vid_rl_test', path: '/' })
      });
      assert.strictEqual(res429.statusCode, 429);

      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
      process.env.NODE_ENV = 'production';
      const res503 = await trackMocked.handler({
        httpMethod: 'POST',
        headers: { 'x-nf-client-connection-ip': '203.0.113.6' },
        body: JSON.stringify({ visitor_id: 'vid_rl_prod', path: '/' })
      });
      assert.strictEqual(res503.statusCode, 503);

      if (prevUrl !== undefined) process.env.UPSTASH_REDIS_REST_URL = prevUrl; else delete process.env.UPSTASH_REDIS_REST_URL;
      if (prevTok !== undefined) process.env.UPSTASH_REDIS_REST_TOKEN = prevTok; else delete process.env.UPSTASH_REDIS_REST_TOKEN;
      process.env.NODE_ENV = prevEnv;
    } finally {
      Module.prototype.require = origRequire;
      delete require.cache[require.resolve('../../netlify/functions/track')];
    }
  });

  if (failed > 0) {
    throw new Error(`${failed} analytics test(s) failed`);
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
