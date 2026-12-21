-- Fixe le search_path des fonctions de déclencheur (recommandation de sécurité Supabase)
alter function public.touch_updated_at() set search_path = public;
alter function public.audit_log_immutable() set search_path = public;
