-- ====================================================================
-- Builtbyus Studio: Supabase RPC for Analytics Aggregation
-- Run this in your Supabase SQL Editor.
-- ====================================================================

CREATE OR REPLACE FUNCTION public.get_analytics_summary(tz TEXT DEFAULT 'Asia/Kolkata')
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  WITH raw_data AS (
    SELECT 
      (created_at AT TIME ZONE 'UTC' AT TIME ZONE tz)::DATE as day,
      visitor_id
    FROM public.analytics_events
    WHERE created_at >= (NOW() AT TIME ZONE 'UTC' AT TIME ZONE tz - INTERVAL '30 days')
      AND path NOT LIKE '/analytics%'
  ),
  daily_stats AS (
    SELECT 
      day,
      COUNT(*) as page_views,
      COUNT(DISTINCT visitor_id) as unique_visitors
    FROM raw_data
    GROUP BY day
    ORDER BY day ASC
  )
  SELECT json_agg(row_to_json(daily_stats)) INTO result FROM daily_stats;
  
  RETURN COALESCE(result, '[]'::JSON);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant access to service_role only (since API uses service_role)
REVOKE ALL ON FUNCTION public.get_analytics_summary(TEXT) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_analytics_summary(TEXT) TO service_role;
