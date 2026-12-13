const { createClient } = require('@supabase/supabase-js');
const { Redis } = require('@upstash/redis');
const { z } = require('zod');

// Schema validation
const payloadSchema = z.object({
  visitor_id: z.string().min(1).max(100),
  path: z.string().min(1).max(255)
});

exports.handler = async (event, context) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  try {
    const rawBody = event.body;
    if (!rawBody) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Missing body' }) };
    }
    
    // Strict size limit ~ 2KB
    if (rawBody.length > 2048) {
      return { statusCode: 413, body: JSON.stringify({ error: 'Payload too large' }) };
    }

    let payload;
    try {
      payload = JSON.parse(rawBody);
    } catch (e) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Invalid JSON' }) };
    }

    const result = payloadSchema.safeParse(payload);

    if (!result.success) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Invalid payload' }) };
    }

    const { visitor_id, path } = result.data;

    // Do not track the dashboard explicitly, though the client script should already exclude it
    if (path.startsWith('/analytics')) {
      return { statusCode: 200, body: JSON.stringify({ success: true, note: 'ignored' }) };
    }

    // Rate Limiting (IP-based)
    const clientIp = event.headers['x-nf-client-connection-ip'] || event.headers['x-forwarded-for'] || '127.0.0.1';
    
    // Ensure fail-safe rate limiting logic
    if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
      try {
        const redis = new Redis({
          url: process.env.UPSTASH_REDIS_REST_URL,
          token: process.env.UPSTASH_REDIS_REST_TOKEN,
        });

        // Max 60 requests per IP per minute
        const key = `rl:track:${clientIp}`;
        const count = await redis.incr(key);
        if (count === 1) {
          await redis.expire(key, 60);
        }
        if (count > 60) {
          return { statusCode: 429, body: JSON.stringify({ error: 'Too Many Requests' }) };
        }
      } catch (redisError) {
        console.error("Redis rate limit error:", redisError);
        // Fail safely: Reject the request if rate limiter is broken
        return { statusCode: 503, body: JSON.stringify({ error: 'Service Unavailable (Rate Limiter Down)' }) };
      }
    } else {
      // If we are in production and no redis is available, reject (fail safely)
      if (process.env.NETLIFY === 'true' || process.env.NODE_ENV === 'production') {
        return { statusCode: 503, body: JSON.stringify({ error: 'Rate limiting unavailable' }) };
      }
    }

    // Supabase
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      console.warn("Supabase credentials missing");
      return { statusCode: 500, body: JSON.stringify({ error: 'Configuration error' }) };
    }

    // Connect using service role key
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

    const { error: dbError } = await supabase
      .from('analytics_events')
      .insert([{ visitor_id, path }]);

    if (dbError) {
      console.error("Supabase insert error:", dbError);
      return { statusCode: 500, body: JSON.stringify({ error: 'Database error' }) };
    }

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store'
      },
      body: JSON.stringify({ success: true })
    };
  } catch (err) {
    console.error("Track function error:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal Server Error' })
    };
  }
};
