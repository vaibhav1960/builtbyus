const { createClient } = require('@supabase/supabase-js');

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff'
    },
    body: JSON.stringify(payload)
  };
}

exports.handler = async (event, context) => {
  if (event.httpMethod !== 'GET') {
    return jsonResponse(405, { error: 'Method Not Allowed' });
  }

  try {
    // 1. JWT Authentication
    const headers = event.headers || {};
    const authHeader = headers.authorization || headers.Authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return jsonResponse(401, { error: 'Missing or invalid token' });
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      return jsonResponse(401, { error: 'Missing or invalid token' });
    }

    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      console.warn('Supabase credentials missing');
      return jsonResponse(500, { error: 'Configuration error' });
    }

    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

    // Verify token
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return jsonResponse(401, { error: 'Unauthorized: Invalid or expired token' });
    }

    // 2. Explicit Authorization Check
    const allowedEmailsStr = process.env.AUTHORIZED_EMAILS || '';
    const allowedEmails = allowedEmailsStr
      .split(',')
      .map(e => e.trim().toLowerCase())
      .filter(Boolean);

    if (!user.email || allowedEmails.length === 0 || !allowedEmails.includes(user.email.toLowerCase())) {
      return jsonResponse(403, { error: 'Forbidden: User not in allowlist' });
    }

    // 3. Fetch aggregated data using RPC to bypass 1000 row limits and handle timezone correctly
    const { data: rawData, error: dbError } = await supabase.rpc('get_analytics_summary', { tz: 'Asia/Kolkata' });

    if (dbError) {
      console.error('DB Error:', dbError.code || dbError.message);
      return jsonResponse(500, { error: 'Failed to fetch analytics' });
    }

    const dailyData = rawData || [];

    // Calculate Today & 7 Day metrics in JS using the grouped dailyData
    // We use Asia/Kolkata current date
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
    const todayStr = formatter.format(now); // YYYY-MM-DD
    
    // Create Date object for exactly 7 days ago in local timezone context for comparison
    const sevenDaysAgoDate = new Date(now);
    sevenDaysAgoDate.setDate(sevenDaysAgoDate.getDate() - 6); // Includes today, so -6
    const sevenDaysAgoStr = formatter.format(sevenDaysAgoDate);

    let todayUnique = 0;
    let todayViews = 0;
    let sevenDayUnique = 0;
    let sevenDayViews = 0;

    dailyData.forEach(row => {
      if (row.day === todayStr) {
        todayUnique += row.unique_visitors;
        todayViews += row.page_views;
      }
      if (row.day >= sevenDaysAgoStr && row.day <= todayStr) {
        // Note: summing unique_visitors over days means 7-day unique is the sum of daily uniques
        // (a visitor returning on 2 different days counts as 2 unique daily visits in this sum)
        // This is standard for "Daily Unique Visitors" sum, but if we wanted distinct over 7 days,
        // we'd need a different query. The prompt specifies: 
        // "Calculate unique visitors using distinct anonymous visitor IDs per calendar day."
        // We will sum the daily unique visitors for the 7-day metric to represent "Total Daily Unique Visitors over 7 days".
        sevenDayUnique += row.unique_visitors;
        sevenDayViews += row.page_views;
      }
    });

    return jsonResponse(200, {
      metrics: {
        today: { unique_visitors: todayUnique, page_views: todayViews },
        seven_days: { unique_visitors: sevenDayUnique, page_views: sevenDayViews }
      },
      chart_data: dailyData
    });
  } catch (err) {
    console.error('Analytics API error:', err.message);
    return jsonResponse(500, { error: 'Internal Server Error' });
  }
};
