-- A signed token can outlive sign-out. Only expose the caller's active login.
begin;
create function public.mindreps_session()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('user_id', s.user_id, 'session_id', s.id)
  from auth.sessions as s
  where s.user_id = auth.uid()
    and s.id = (auth.jwt() ->> 'session_id')::uuid
    and (s.not_after is null or s.not_after > now());
$$;
revoke all on function public.mindreps_session() from public, anon;
grant execute on function public.mindreps_session() to authenticated;
commit;
