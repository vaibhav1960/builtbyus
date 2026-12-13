# Builtbyus Studio — API & Database Reference

This reference documents all backend API endpoints, serverless functions, database schemas, integrity constraints, triggers, and stored procedures in the Builtbyus platform based on static code inspection and verified database schemas.

---

## Part 1: API Endpoint Reference

All endpoints are hosted as Netlify Serverless Functions and routed under `/.netlify/functions/*`. In local development, they are served identically by `server.js` alongside static files from `public/`.

---

### Endpoint 1: Submit Project Lead Brief

- **Route:** `/.netlify/functions/submit-lead`
- **HTTP Method:** `POST`
- **Source File:** `netlify/functions/submit-lead.js`
- **Handler Function:** `exports.handler`
- **Authentication Requirements:** **Public / Unauthenticated**. No client token required.
- **Backend Authorization:** Authenticates to Supabase via server-side `SUPABASE_SERVICE_ROLE_KEY`.

#### Request Headers
| Header | Value | Required | Purpose |
| :--- | :--- | :--- | :--- |
| `Content-Type` | `application/json` | Yes | Specifies JSON payload. |

#### Request Body Parameters (JSON)
| Field | Type | Required | Constraints & Validation Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `name` | string | **Yes** | Trimmed, 1 to 100 characters. Cannot be blank. | Full name of the prospective client. |
| `email` | string | Optional* | Trimmed, max 255 chars, valid email format regex, auto-lowercased. | Contact email. |
| `phone` | string | Optional* | Trimmed, 7 to 30 characters. | Contact phone with country code (e.g. `+91 9876543210`). |
| `services` | string | No | Trimmed, max 200 characters. | Service category requested (e.g. `Website`, `Branding`). |
| `details` | string | No | Trimmed, max 2000 characters. | Detailed project requirements. |
| `message` | string | No | Trimmed, max 2000 characters. | Alternative or additional message field. |
| `budget` | string | No | Enum: `'Under $5,000'`, `'$5,000 - $10,000'`, `'$10,000 - $25,000'`, `'$25,000+'`. | Budget tier. |
| `timeline` | string | No | Enum: `'ASAP'`, `'1-3 months'`, `'3-6 months'`, `'Flexible'`. | Target launch timeline. |

*\*Validation Rule:* At least one contact method (`email` or `phone`) is **strictly required**. If both are omitted or empty, Zod rejects the request with HTTP 400.
*\*Strict Schema Rule:* Any unexpected keys in the JSON body will be rejected by `.strict()` with HTTP 400.

#### Successful Response (HTTP 201 Created)
```json
{
  "success": true,
  "message": "Project brief submitted successfully."
}
```

#### Error Responses
- **HTTP 400 Bad Request (Validation Failure):**
  ```json
  {
    "error": "Validation error: email: At least one contact method (email or phone) is required"
  }
  ```
- **HTTP 400 Bad Request (Malformed JSON):**
  ```json
  {
    "error": "Malformed JSON payload."
  }
  ```
- **HTTP 405 Method Not Allowed:**
  ```json
  {
    "error": "Method Not Allowed. Only POST is supported."
  }
  ```
- **HTTP 500 Server Configuration Error:**
  ```json
  {
    "error": "Server configuration error: Database access key is missing."
  }
  ```
- **HTTP 502 Bad Gateway (Supabase Service Unavailable):**
  ```json
  {
    "error": "Database service was unable to save the brief. Please retry shortly."
  }
  ```

#### Database Tables Accessed
- `public.project_leads` (INSERT operation via Supabase REST API `/rest/v1/project_leads`).

#### Rate Limiting & Security Protections
- Response headers include `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Cache-Control: no-store`.
- Parameter tampering defense: client cannot supply `id`, `status`, or `created_at`.
- Strict length and enum boundaries defeat oversized payload DoS and buffer inflation.

#### How to Test Endpoint (PowerShell)
```powershell
Invoke-RestMethod -Uri "http://localhost:3000/.netlify/functions/submit-lead" `
  -Method Post `
  -Headers @{ "Content-Type" = "application/json" } `
  -Body '{"name":"Alex Morgan","phone":"+91 9876543210","email":"alex@example.com","services":"Website","details":"New ecommerce site"}'
```

---

### Endpoint 2: Record Anonymous Tracking Event

- **Route:** `/.netlify/functions/track`
- **HTTP Method:** `POST`
- **Source File:** `netlify/functions/track.js`
- **Handler Function:** `exports.handler`
- **Authentication Requirements:** **Public / Anonymous**.

#### Request Headers
| Header | Value | Required | Purpose |
| :--- | :--- | :--- | :--- |
| `Content-Type` | `application/json` | Yes | Specifies JSON payload. |
| `x-nf-client-connection-ip` | IP Address | Injected by Netlify | Authoritative client IP used for sliding-window rate limiting. |

#### Request Body Parameters (JSON)
| Field | Type | Required | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- |
| `visitor_id` | string | **Yes** | 1 to 100 characters. | Pseudonymous client identifier (stored in `localStorage` under `bu_vid`). |
| `path` | string | **Yes** | 1 to 255 characters. | Website pathname visited (e.g. `/` or `/privacy`). |

#### Size & Path Limits
- Raw body must not exceed **2048 bytes** (returns HTTP 413 if exceeded).
- If `path` begins with `/analytics`, the request returns HTTP 200 without writing to the database.

#### Rate Limiting (Upstash Redis)
- Key: `rl:track:<clientIp>`
- Window: 60 seconds
- Limit: **60 requests per IP per minute**
- Exceeding limit returns: `HTTP 429 Too Many Requests`
- If Redis is unreachable in production: returns `HTTP 503 Service Unavailable`.

#### Successful Response (HTTP 200 OK)
```json
{
  "success": true
}
```

#### Error Responses
- **HTTP 400 Bad Request:** `{ "error": "Invalid payload" }` or `{ "error": "Missing body" }`
- **HTTP 405 Method Not Allowed:** `{ "error": "Method Not Allowed" }`
- **HTTP 413 Payload Too Large:** `{ "error": "Payload too large" }`
- **HTTP 429 Too Many Requests:** `{ "error": "Too Many Requests" }`
- **HTTP 500 Configuration Error:** `{ "error": "Configuration error" }`
- **HTTP 503 Service Unavailable:** `{ "error": "Rate limiting unavailable" }`

#### Database Tables Accessed
- `public.analytics_events` (INSERT operation via Supabase JS SDK).

#### How to Test Endpoint (PowerShell)
```powershell
Invoke-RestMethod -Uri "http://localhost:3000/.netlify/functions/track" `
  -Method Post `
  -Headers @{ "Content-Type" = "application/json" } `
  -Body '{"visitor_id":"vid_test123456789","path":"/"}'
```

---

### Endpoint 3: Agency Analytics Reporting API

- **Route:** `/.netlify/functions/analytics`
- **HTTP Method:** `GET`
- **Source File:** `netlify/functions/analytics.js`
- **Handler Function:** `exports.handler`
- **Authentication Requirements:** **Supabase User JWT**. Must provide `Authorization: Bearer <token>`.
- **Authorization Requirements:** User email must be present in `process.env.AUTHORIZED_EMAILS`.

#### Request Headers
| Header | Value | Required | Purpose |
| :--- | :--- | :--- | :--- |
| `Authorization` | `Bearer <access_token>` | **Yes** | Authenticated Supabase session JWT. |

#### Request Parameters / Body
None. Accepts only HTTP `GET` requests without a body.

#### Successful Response (HTTP 200 OK)
```json
{
  "metrics": {
    "today": {
      "unique_visitors": 24,
      "page_views": 82
    },
    "seven_days": {
      "unique_visitors": 142,
      "page_views": 510
    }
  },
  "chart_data": [
    {
      "day": "2026-10-04",
      "page_views": 68,
      "unique_visitors": 18
    },
    {
      "day": "2026-10-05",
      "page_views": 82,
      "unique_visitors": 24
    }
  ]
}
```

#### Error Responses
- **HTTP 401 Unauthorized:**
  ```json
  { "error": "Missing or invalid token" }
  ```
  or
  ```json
  { "error": "Unauthorized: Invalid or expired token" }
  ```
- **HTTP 403 Forbidden (Allowlist Rejection):**
  ```json
  { "error": "Forbidden: User not in allowlist" }
  ```
- **HTTP 405 Method Not Allowed:**
  ```json
  { "error": "Method Not Allowed" }
  ```
- **HTTP 500 Internal Server Error:**
  ```json
  { "error": "Failed to fetch analytics" }
  ```

#### Database Stored Procedures Accessed
- `public.get_analytics_summary(tz TEXT)` (RPC execution via Supabase JS SDK).

#### How to Test Endpoint (PowerShell)
```powershell
Invoke-RestMethod -Uri "http://localhost:3000/.netlify/functions/analytics" `
  -Method Get `
  -Headers @{ "Authorization" = "Bearer YOUR_SUPABASE_ACCESS_TOKEN" }
```

---

## Part 2: Database Schema & Objects Reference

### Table: `public.project_leads`

Defined in: `database/schemas/project_leads.sql` and `database/migrations/01_harden_project_leads.sql`.

```sql
CREATE TABLE IF NOT EXISTS public.project_leads (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  services TEXT,
  details TEXT,
  message TEXT,
  budget TEXT,
  timeline TEXT,
  status TEXT DEFAULT 'new' NOT NULL
);
```

#### Column Definitions
| Column Name | PostgreSQL Type | Nullable | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `BIGINT` | No | `GENERATED ALWAYS AS IDENTITY` | Unique primary key ID. |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | No | `NOW()` | Submission timestamp (enforced by trigger). |
| `name` | `TEXT` | No | None | Client full name (1 to 100 characters). |
| `phone` | `TEXT` | Yes | `NULL` | Client phone number (7 to 30 characters). |
| `email` | `TEXT` | Yes | `NULL` | Client email address (max 255 chars, regex validated). |
| `services` | `TEXT` | Yes | `NULL` | Requested service category (max 200 chars). |
| `details` | `TEXT` | Yes | `NULL` | Client project description (max 2000 chars). |
| `message` | `TEXT` | Yes | `NULL` | Additional client message (max 2000 chars). |
| `budget` | `TEXT` | Yes | `NULL` | Client budget tier. |
| `timeline` | `TEXT` | Yes | `NULL` | Desired launch timeline. |
| `status` | `TEXT` | No | `'new'` | Internal CRM lead status. |

#### Database CHECK Constraints
1. **`chk_project_leads_status`**:
   `CHECK (status IN ('new', 'contacted', 'qualified', 'converted', 'archived'))`
2. **`chk_project_leads_budget`**:
   `CHECK (budget IS NULL OR budget IN ('Under $5,000', '$5,000 - $10,000', '$10,000 - $25,000', '$25,000+'))`
3. **`chk_project_leads_timeline`**:
   `CHECK (timeline IS NULL OR timeline IN ('ASAP', '1-3 months', '3-6 months', 'Flexible'))`
4. **`chk_project_leads_name`**:
   `CHECK (length(trim(name)) >= 1 AND length(trim(name)) <= 100)`
5. **`chk_project_leads_phone`**:
   `CHECK (phone IS NULL OR (length(trim(phone)) >= 7 AND length(trim(phone)) <= 30))`
6. **`chk_project_leads_email`**:
   `CHECK (email IS NULL OR (length(trim(email)) <= 255 AND email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'))`
7. **`chk_project_leads_services`**:
   `CHECK (services IS NULL OR length(services) <= 200)`
8. **`chk_project_leads_details`**:
   `CHECK (details IS NULL OR length(details) <= 2000)`
9. **`chk_project_leads_message`**:
   `CHECK (message IS NULL OR length(message) <= 2000)`

#### Database Trigger: `trg_enforce_lead_defaults`
- **Timing:** `BEFORE INSERT`
- **Frequency:** `FOR EACH ROW`
- **Function:** `public.enforce_lead_defaults()`
- **Security:** `SECURITY DEFINER`
- **Action:**
  - `NEW.status := 'new';` (overrides any client status)
  - `NEW.created_at := NOW();` (overrides client timestamp)
  - Trims whitespace from `name`, `phone`, `details`, `message`
  - Converts `email` to lowercase

#### Row Level Security (RLS) & Access Control
- `ALTER TABLE public.project_leads ENABLE ROW LEVEL SECURITY;`
- **Policies:** **Zero public policies.** (All public SELECT, INSERT, UPDATE, DELETE policies have been permanently dropped).
- **Grants & Revocations:**
  - `REVOKE ALL ON public.project_leads FROM anon, authenticated;`
  - `REVOKE USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;`
  - `GRANT ALL ON public.project_leads TO service_role;`
  - `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;`

#### Performance Indexes
- `idx_project_leads_created_at`: B-tree index on `created_at DESC`.

---

### Table: `public.analytics_events`

Defined in: `database/schemas/analytics_events.sql`.

```sql
CREATE TABLE IF NOT EXISTS public.analytics_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  visitor_id TEXT NOT NULL,
  path TEXT NOT NULL
);
```

#### Database Constraints
- `chk_analytics_path`: `CHECK (length(trim(path)) >= 1 AND length(trim(path)) <= 255)`
- `chk_analytics_visitor_id`: `CHECK (length(trim(visitor_id)) >= 1 AND length(trim(visitor_id)) <= 100)`

#### Database Trigger: `trg_enforce_analytics_defaults`
- `BEFORE INSERT FOR EACH ROW EXECUTE FUNCTION public.enforce_analytics_defaults();`
- Trims `visitor_id` and `path`, forces `created_at = NOW()`.

#### RLS & Grants
- RLS enabled; all public policies dropped.
- Access revoked from `anon` and `authenticated`; granted exclusively to `service_role`.
- Indexes: `idx_analytics_events_created_at` (`created_at DESC`), `idx_analytics_events_visitor_id` (`visitor_id`).

---

### Stored Procedure: `public.get_analytics_summary`

Defined in: `database/schemas/analytics_rpc.sql`.

```sql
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
```

#### Grants
- `REVOKE ALL ON FUNCTION public.get_analytics_summary(TEXT) FROM public, anon, authenticated;`
- `GRANT EXECUTE ON FUNCTION public.get_analytics_summary(TEXT) TO service_role;`

---

## Part 3: How to Inspect & Verify Database Objects

If you have database credentials and want to inspect the live PostgreSQL database manually:

1. **Via Supabase Dashboard:**
   - Log into [supabase.com](https://supabase.com).
   - Select your project.
   - Go to **Table Editor** to view rows in `project_leads` or `analytics_events`.
   - Go to **Database** -> **Policies** to verify Row Level Security status and confirm zero public policies exist.
   - Go to **SQL Editor** -> run schema inspection queries:
     ```sql
     -- Check RLS status
     SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';

     -- Check constraints
     SELECT conname, pg_get_constraintdef(c.oid)
     FROM pg_constraint c
     JOIN pg_namespace n ON n.oid = c.connamespace
     WHERE n.nspname = 'public';

     -- Check triggers
     SELECT trigger_name, event_manipulation, event_object_table
     FROM information_schema.triggers
     WHERE trigger_schema = 'public';
     ```

2. **Via Automated Test Runner:**
   - Run `node tests/security/test-rls-schema.js` to probe the REST API and confirm anonymous access is blocked.

### Maintenance Script Note (`cleanup.sql`)
- `database/maintenance/cleanup.sql` contains destructive `DELETE FROM public.project_leads` queries intended solely for manual cleanup of old security test records via the Supabase SQL Editor. Never automate or execute this file blindly in production.
