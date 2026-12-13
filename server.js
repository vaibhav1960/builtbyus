const http = require('http');
const fs = require('fs');
const path = require('path');
const { resolvePublicConfig, renderClientConfigScript } = require('./scripts/build-config');

// Automatically load local .env from project root if present
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  try {
    const envLines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of envLines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const eqIdx = trimmed.indexOf('=');
        const k = trimmed.slice(0, eqIdx).trim();
        const v = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
        if (!process.env[k]) {
          process.env[k] = v;
        }
      }
    }
  } catch (e) {}
}

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const PUBLIC_REAL_DIR = fs.realpathSync(PUBLIC_DIR);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.otf': 'font/otf',
  '.ttf': 'font/ttf',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const LEGACY_ASSET_REDIRECTS = {
  '/logo.png': '/assets/images/branding/logo.png',
  '/navbar-logo.png': '/assets/images/branding/navbar-logo.png',
  '/favicon.svg': '/assets/images/icons/favicon.svg',
  '/favicon.png': '/assets/images/icons/favicon.png',
  '/og-image.png': '/assets/images/social/og-image.png',
  '/analytics.js': '/assets/js/analytics-tracker.js',
  '/work/sole.png': '/assets/images/portfolio/sole.png',
  '/work/trisha-jewellers.png': '/assets/images/portfolio/trisha-jewellers.png',
  '/work/washed.png': '/assets/images/portfolio/washed.png',
};

function setSecurityHeaders(res, reqPath = '/') {
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');

  const isAnalyticsRoute = reqPath === '/analytics' || reqPath.startsWith('/analytics.');
  let analyticsSupaOrigin = 'https://nirtydxacoujcbrbztyo.supabase.co';
  try {
    const cfgOrigin = resolvePublicConfig().supabaseUrl;
    if (cfgOrigin) analyticsSupaOrigin = cfgOrigin;
  } catch (e) {}
  const csp = isAnalyticsRoute
    ? [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com https://cdn.jsdelivr.net",
        "style-src 'self' 'unsafe-inline'",
        "font-src 'self' data:",
        "img-src 'self' data:",
        `connect-src 'self' ${analyticsSupaOrigin}`,
        "frame-src 'self'",
        "frame-ancestors 'self'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
      ].join('; ')
    : [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: https://builtbyus.co.in https://builtbyus.dev",
        "connect-src 'self'",
        "frame-src 'self'",
        "frame-ancestors 'self'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
      ].join('; ');

  res.setHeader('Content-Security-Policy', csp);
  if (isAnalyticsRoute) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

function serve404(res, reqPath = '') {
  const notFoundPath = path.join(PUBLIC_DIR, '404.html');
  fs.readFile(notFoundPath, (err, content) => {
    setSecurityHeaders(res, reqPath);
    res.setHeader('X-Robots-Tag', 'noindex, follow');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    if (err) {
      res.end('<h1>404 — Page Not Found</h1><p><a href="/">Return to Home</a></p>');
    } else {
      res.end(content);
    }
  });
}

function resolvePublicFile(rawUrlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(rawUrlPath);
  } catch (e) {
    return null;
  }

  if (decoded.includes('\0') || decoded.includes('\\')) {
    return null;
  }

  const normalized = path.posix.normalize(decoded);
  if (normalized.startsWith('..') || normalized.includes('/../')) {
    return null;
  }

  // Block dotfiles / hidden segments
  const segments = normalized.split('/').filter(Boolean);
  if (segments.some((s) => s.startsWith('.'))) {
    return null;
  }

  const relativePath = normalized === '/' ? 'index.html' : normalized.replace(/^\/+/, '');
  const candidate = path.resolve(PUBLIC_DIR, relativePath);

  if (candidate !== PUBLIC_DIR && !candidate.startsWith(PUBLIC_DIR + path.sep)) {
    return null;
  }

  return candidate;
}

function isInsideRealPublicDir(targetPath) {
  try {
    const real = fs.realpathSync(targetPath);
    return real === PUBLIC_REAL_DIR || real.startsWith(PUBLIC_REAL_DIR + path.sep);
  } catch (e) {
    return false;
  }
}

const server = http.createServer((req, res) => {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (forwardedProto && forwardedProto !== 'https') {
    const host = req.headers.host || 'builtbyus.co.in';
    res.writeHead(301, { Location: `https://${host}${req.url}` });
    return res.end();
  }

  // Local Netlify Serverless Function Routing
  if (req.url.startsWith('/.netlify/functions/submit-lead')) {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        const { handler } = require('./netlify/functions/submit-lead');
        const result = await handler({ httpMethod: req.method, headers: req.headers, body });
        res.writeHead(result.statusCode, result.headers);
        res.end(result.body);
      } catch (err) {
        setSecurityHeaders(res, req.url);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  if (req.url.startsWith('/.netlify/functions/track')) {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        const { handler } = require('./netlify/functions/track');
        const result = await handler({ httpMethod: req.method, headers: req.headers, body });
        res.writeHead(result.statusCode, result.headers || { 'Content-Type': 'application/json' });
        res.end(result.body);
      } catch (err) {
        setSecurityHeaders(res, req.url);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  if (req.url.startsWith('/.netlify/functions/analytics')) {
    (async () => {
      try {
        const { handler } = require('./netlify/functions/analytics');
        const result = await handler({ httpMethod: req.method, headers: req.headers, body: null });
        res.writeHead(result.statusCode, result.headers || { 'Content-Type': 'application/json' });
        res.end(result.body);
      } catch (err) {
        setSecurityHeaders(res, req.url);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    })();
    return;
  }

  const reqPath = (req.url || '/').split('?')[0];

  // Serve dynamically generated public analytics config in local dev (strictly public anon key only)
  if (reqPath === '/assets/js/analytics-config.js') {
    const publicCfg = resolvePublicConfig();
    const jsBody = renderClientConfigScript(publicCfg);
    setSecurityHeaders(res, reqPath);
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    return res.end(jsBody);
  }

  // Legacy Asset Compatibility Redirects
  if (LEGACY_ASSET_REDIRECTS[reqPath]) {
    setSecurityHeaders(res, reqPath);
    res.writeHead(301, { Location: LEGACY_ASSET_REDIRECTS[reqPath] });
    return res.end();
  }

  const filePath = resolvePublicFile(reqPath);
  if (!filePath) {
    return serve404(res, reqPath);
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile() || !isInsideRealPublicDir(filePath)) {
      // Clean HTML extension fallback inside public/ (e.g. /privacy, /terms, /analytics)
      const tryHtmlPath = `${filePath}.html`;
      if (tryHtmlPath.startsWith(PUBLIC_DIR + path.sep)) {
        fs.stat(tryHtmlPath, (htmlErr, htmlStats) => {
          if (!htmlErr && htmlStats.isFile() && isInsideRealPublicDir(tryHtmlPath)) {
            return fs.readFile(tryHtmlPath, (readErr, content) => {
              if (readErr) return serve404(res, reqPath);
              setSecurityHeaders(res, reqPath);
              res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
              res.end(content);
            });
          }
          return serve404(res, reqPath);
        });
        return;
      }
      return serve404(res, reqPath);
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (readErr, content) => {
      if (readErr) {
        setSecurityHeaders(res, reqPath);
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        return res.end('500 Internal Server Error');
      }

      setSecurityHeaders(res, reqPath);
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    });
  });
});

server.listen(PORT, () => {
  console.log(`\n========================================`);
  console.log(`🚀 Builtbyus is running locally!`);
  console.log(`👉 Local:   http://localhost:${PORT}`);
  console.log(`📁 Public:  ${PUBLIC_DIR}`);
  console.log(`🔒 Security headers & HTTPS ready`);
  console.log(`⚡ Netlify Function local router ready`);
  console.log(`📄 404 fallback configured`);
  console.log(`========================================\n`);
});
