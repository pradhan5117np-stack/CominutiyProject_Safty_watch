create or replace function public.member_approval_default()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.approved := true;
  return new;
end;
$$;

drop trigger if exists member_approval_default on public.profiles;
create trigger member_approval_default
before insert on public.profiles
for each row execute function public.member_approval_default();

create or replace function public.update_member(
  member_id uuid,
  new_role text default null,
  new_approved boolean default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actor public.profiles;
  target public.profiles;
begin
  perform pg_advisory_xact_lock(922337201);
  select * into actor from public.profiles where id = auth.uid();
  select * into target from public.profiles where id = update_member.member_id for update;
  if actor.id is null or not actor.approved or actor.admin_role = 'none'
    or target.id is null or member_id = auth.uid() then
    raise exception 'Not authorized';
  end if;
  if new_approved is false then
    raise exception 'Member approval is not required';
  end if;
  if actor.admin_role <> 'community_admin'
    and (new_role is not null or target.street <> actor.street or target.admin_role <> 'none') then
    raise exception 'Community admin access required';
  end if;
  if new_role is not null and new_role not in ('none', 'street_admin', 'community_admin') then
    raise exception 'Invalid role';
  end if;
  update public.profiles
  set admin_role = coalesce(new_role, admin_role), approved = true
  where id = update_member.member_id;
  update public.memberships
  set status = 'approved'
  where memberships.member_id = update_member.member_id;
  insert into public.audit_logs(actor_id, action, target_id)
  values(auth.uid(), 'Updated membership', member_id);
end;
$$;

update public.profiles set approved = true where approved = false;
update public.memberships set status = 'approved';
insert into public.settings(key, value)
values('auto_approve_new_members', 'true'::jsonb)
on conflict(key) do update set value = 'true'::jsonb;
