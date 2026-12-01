REVOKE ALL ON public.user_roles, public.memberships, public.membership_changes FROM anon, authenticated;
GRANT SELECT ON public.user_roles, public.memberships, public.membership_changes TO authenticated;
GRANT ALL ON public.user_roles, public.memberships, public.membership_changes TO service_role;