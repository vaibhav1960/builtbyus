// Build-time Public Analytics Dashboard Config Generator
// Reads ONLY public client credentials (SUPABASE_URL, SUPABASE_ANON_KEY) from environment.
// Never emits server-side secrets (service_role, Redis tokens, authorized email lists).

const fs = require('fs');
const path = require('path');

const OUT_PATH = path.join(__dirname, '..', 'public', 'assets', 'js', 'analytics-config.js');

function sanitizeEnv(val) {
  return String(val || '').trim().replace(/^["']|["']$/g, '').trim();
}

function resolvePublicConfig() {
  const rawUrl = sanitizeEnv(process.env.SUPABASE_URL);
  const rawAnon = sanitizeEnv(process.env.SUPABASE_ANON_KEY);

  let supabaseUrl = '';
  if (rawUrl && !rawUrl.includes('your-project')) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        supabaseUrl = parsed.origin;
      }
    } catch (e) {
      supabaseUrl = '';
    }
  }

  let supabaseAnonKey = '';
  if (rawAnon && !rawAnon.includes('your_supabase_anon_key')) {
    // Reject accidental private/service-role key injection
    const lower = rawAnon.toLowerCase();
    const isJwtSecret = (() => {
      try {
        const parts = rawAnon.split('.');
        if (parts.length !== 3) return false;
        const payload = Buffer.from(parts[1], 'base64url').toString('utf8');
        return payload.includes('"role":"service_role"') || payload.includes('"role": "service_role"');
      } catch (e) {
        return false;
      }
    })();

    if (!lower.startsWith('sb_secret_') && !isJwtSecret) {
      supabaseAnonKey = rawAnon;
    } else {
      console.error('SECURITY ERROR: Refusing to embed non-public Supabase key in client config.');
      process.exit(1);
    }
  }

  return { supabaseUrl, supabaseAnonKey };
}

function renderClientConfigScript(config) {
  return `// Auto-configured public dashboard auth settings (populated cleanly at Netlify build time or via local dev server)\nwindow.__BUILTBYUS_ANALYTICS_CONFIG__ = ${JSON.stringify(config, null, 2)};\n`;
}

if (require.main === module) {
  const cfg = resolvePublicConfig();
  fs.writeFileSync(OUT_PATH, renderClientConfigScript(cfg), 'utf8');
  console.log(
    `Generated public/assets/js/analytics-config.js (supabaseUrl=${cfg.supabaseUrl ? 'SET' : 'EMPTY'}, supabaseAnonKey=${cfg.supabaseAnonKey ? 'SET' : 'EMPTY'})`
  );
}

module.exports = { resolvePublicConfig, renderClientConfigScript };
