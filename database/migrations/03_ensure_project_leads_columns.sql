-- ====================================================================
-- Builtbyus Studio: Forward Idempotent Column Alignment Migration
-- File: database/migrations/03_ensure_project_leads_columns.sql
--
-- Purpose:
-- Safely ensures all columns referenced by netlify/functions/submit-lead.js
-- and public.enforce_lead_defaults() exist even if project_leads was
-- originally created with the initial schema (before message/budget/timeline).
-- Non-destructive: uses ADD COLUMN IF NOT EXISTS and DROP NOT NULL on phone.
-- ====================================================================

ALTER TABLE public.project_leads ADD COLUMN IF NOT EXISTS services TEXT;
ALTER TABLE public.project_leads ADD COLUMN IF NOT EXISTS details TEXT;
ALTER TABLE public.project_leads ADD COLUMN IF NOT EXISTS message TEXT;
ALTER TABLE public.project_leads ADD COLUMN IF NOT EXISTS budget TEXT;
ALTER TABLE public.project_leads ADD COLUMN IF NOT EXISTS timeline TEXT;

-- Email-only leads are valid in LeadSchema; ensure phone allows NULL
ALTER TABLE public.project_leads ALTER COLUMN phone DROP NOT NULL;

-- Ensure service_role retains full permissions
GRANT ALL ON public.project_leads TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
