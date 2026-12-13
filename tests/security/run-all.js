// ====================================================================
// Builtbyus Studio: Automated Security & QA Test Suite Runner
// Command: npm run test:security
// ====================================================================

const testHeaders = require('./test-headers');
const testBrowserCsp = require('./test-browser-csp');
const testFunction = require('./test-function');
const testAnalytics = require('./test-analytics');
const testAnalyticsApi = require('./test-analytics-api');
const testRlsSchema = require('./test-rls-schema');
const testBehavioral = require('./test-behavioral');
const testSecretsAudit = require('./test-secrets-audit');

async function main() {
  console.log('\n======================================================');
  console.log('🛡️  BUILTBYUS APPLICATION SECURITY TEST SUITE');
  console.log('======================================================\n');

  const startTime = Date.now();
  let totalPassed = 0;
  let totalFailed = 0;
  let totalSkipped = 0;

  async function runSuite(name, fn) {
    try {
      const result = await fn();
      if (result) {
        totalPassed += result.passed || 0;
        totalFailed += result.failed || 0;
        totalSkipped += result.skipped || 0;
      }
    } catch (err) {
      console.error(`❌ ${name} failed:`, err.message);
      totalFailed++;
    }
  }

  await runSuite('Header tests', testHeaders);
  await runSuite('Browser CSP tests', testBrowserCsp);
  await runSuite('Function tests', testFunction);
  await runSuite('Analytics tracking tests', testAnalytics);
  await runSuite('Analytics API tests', testAnalyticsApi);
  await runSuite('RLS & schema tests', testRlsSchema);
  await runSuite('Behavioral tests', testBehavioral);
  await runSuite('Secrets & audit tests', async () => testSecretsAudit());

  const durationMs = Date.now() - startTime;

  console.log('======================================================');
  console.log(`📊 SUMMARY: ${totalPassed} PASSED | ${totalFailed} FAILED | ${totalSkipped} SKIPPED`);
  if (totalSkipped > 0) {
    console.log('ℹ️  Some integration tests were skipped due to missing production environment variables.');
    console.log('   (e.g., SUPABASE_SERVICE_ROLE_KEY or SUPABASE_STAGING_URL).');
    console.log('   Configure them locally to run the full suite.');
  }
  
  if (totalFailed === 0) {
    console.log(`✅ ALL SECURITY TEST SUITES PASSED (${durationMs}ms)`);
    console.log('======================================================\n');
    process.exit(0);
  } else {
    console.error(`❌ ${totalFailed} TEST(S) FAILED (${durationMs}ms)`);
    console.log('======================================================\n');
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Unhandled fatal error in test runner:', err);
  process.exit(1);
});
