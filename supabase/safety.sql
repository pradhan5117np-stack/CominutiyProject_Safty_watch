-- Verified email authentication, moderation and private call signalling.
-- Included in setup.sql and improvements.sql. Safe to apply again.
create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles where id=auth.uid() and approved)
$$;
create or replace function public.is_admin(member uuid default auth.uid()) returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles where id=member and approved and admin_role in ('street_admin','community_admin'))
$$;
create or replace function public.is_community_admin(member uuid default auth.uid()) returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles where id=member and approved and admin_role='community_admin')
$$;

create or replace function public.register_member(member_name text,member_street text,member_house text,member_language text,member_role text,member_phone text)
returns public.profiles language plpgsql security definer set search_path=public as $$
declare result public.profiles; admin_value text; street_value uuid; verified_phone text;
begin
  if auth.uid() is null or not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then
    raise exception 'Verify your email before joining';
  end if;
  perform pg_advisory_xact_lock(922337200);
  if exists(select 1 from public.profiles where id=auth.uid()) then
    select * into result from public.profiles where id=auth.uid(); return result;
  end if;
  if member_name is null or length(trim(member_name)) not between 2 and 80
    or member_street is null or length(trim(member_street)) not between 2 and 100
    or member_house is null or length(trim(member_house)) not between 1 and 30
    or member_language is null or member_language not in ('en','kn','hi')
    or member_role is null or member_role not in ('Resident','Emergency volunteer','Senior resident','Parent or guardian') then
    raise exception 'Invalid registration';
  end if;
  admin_value := case when not exists(select 1 from public.profiles) then 'community_admin' else 'none' end;
  insert into public.streets(name) values(trim(member_street)) on conflict(name) do nothing;
  select id into street_value from public.streets where name=trim(member_street);
  insert into public.households(street_id,house_number) values(street_value,trim(member_house)) on conflict do nothing;
  insert into public.profiles(id,name,street,house,language,role,admin_role,approved)
    values(auth.uid(),trim(member_name),trim(member_street),trim(member_house),member_language,member_role,admin_value,true) returning * into result;
  -- The compatibility phone argument is not trusted or stored. Contact identity comes from Auth.
  select phone into verified_phone from auth.users where id=auth.uid() and phone_confirmed_at is not null;
  if coalesce(verified_phone,'')<>'' then
    insert into public.private_contacts(owner_id,phone) values(auth.uid(),verified_phone);
  end if;
  insert into public.memberships(member_id,street_id) values(auth.uid(),street_value);
  insert into public.audit_logs(actor_id,action,target_id) values(auth.uid(),'register',auth.uid());
  return result;
end $$;

create table if not exists public.member_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(blocker_id,blocked_id), check(blocker_id<>blocked_id)
);
create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id),
  target_type text not null check(target_type in ('alert','member')),
  target_id uuid not null,
  reason text not null check(length(trim(reason)) between 5 and 2000),
  status text not null default 'open' check(status in ('open','reviewed','dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists content_reports_status_created on public.content_reports(status,created_at desc);
create or replace function public.members_blocked(first_id uuid,second_id uuid) returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.member_blocks where
    (blocker_id=first_id and blocked_id=second_id) or (blocker_id=second_id and blocked_id=first_id))
$$;
alter table public.member_blocks enable row level security;
alter table public.content_reports enable row level security;
drop policy if exists "blocks own read" on public.member_blocks;
create policy "blocks own read" on public.member_blocks for select to authenticated using(blocker_id=auth.uid());
drop policy if exists "blocks own insert" on public.member_blocks;
create policy "blocks own insert" on public.member_blocks for insert to authenticated with check(blocker_id=auth.uid() and public.is_approved());
drop policy if exists "blocks own update" on public.member_blocks;
create policy "blocks own update" on public.member_blocks for update to authenticated using(blocker_id=auth.uid()) with check(blocker_id=auth.uid() and public.is_approved());
drop policy if exists "blocks own delete" on public.member_blocks;
create policy "blocks own delete" on public.member_blocks for delete to authenticated using(blocker_id=auth.uid());
drop policy if exists "reports private read" on public.content_reports;
create policy "reports private read" on public.content_reports for select to authenticated using(reporter_id=auth.uid() or public.is_admin());
drop policy if exists "reports own insert" on public.content_reports;
create policy "reports own insert" on public.content_reports for insert to authenticated with check(reporter_id=auth.uid() and public.is_approved() and status='open');
create or replace function public.validate_content_report() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if new.target_type='member' and not exists(select 1 from public.profiles where id=new.target_id and approved) then raise exception 'Member unavailable'; end if;
  if new.target_type='alert' and not exists(select 1 from public.alerts where id=new.target_id and (status='published' or author_id=auth.uid() or public.is_admin())) then raise exception 'Alert unavailable'; end if;
  return new;
end $$;
drop trigger if exists validate_content_report on public.content_reports;
create trigger validate_content_report before insert on public.content_reports for each row execute function public.validate_content_report();
create or replace function public.review_content_report(report_id uuid,decision text) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if decision is null or decision not in ('reviewed','dismissed') then raise exception 'Invalid decision'; end if;
  update public.content_reports set status=decision where id=report_id and status='open';
  if not found then raise exception 'Report unavailable'; end if;
  insert into public.audit_logs(actor_id,action,target_id) values(auth.uid(),'Content report '||decision,report_id);
end $$;
revoke update,delete on public.content_reports from authenticated;
drop policy if exists "messages create" on public.messages;
create policy "messages create" on public.messages for insert to authenticated with check(
  sender_id=auth.uid() and recipient_id<>auth.uid() and public.is_approved()
  and exists(select 1 from public.profiles where id=recipient_id and approved)
  and not public.members_blocked(sender_id,recipient_id)
  and chat_id=(least(sender_id::text,recipient_id::text)||':'||greatest(sender_id::text,recipient_id::text))
);

-- Signals are accessible only to the two verified participants, never a public broadcast.
create table if not exists public.call_signals (
  id uuid primary key default gen_random_uuid(), call_id uuid not null,
  sender_id uuid not null references public.profiles(id),
  recipient_id uuid not null references public.profiles(id),
  kind text not null check(kind in ('offer','answer','candidate','end','reject','busy')),
  payload jsonb not null default '{}'::jsonb check(octet_length(payload::text)<=65536),
  created_at timestamptz not null default now(), check(sender_id<>recipient_id)
);
create index if not exists call_signals_recipient_created on public.call_signals(recipient_id,created_at);
alter table public.call_signals enable row level security;
drop policy if exists "signals participant read" on public.call_signals;
create policy "signals participant read" on public.call_signals for select to authenticated using(
  public.is_approved() and (sender_id=auth.uid() or recipient_id=auth.uid()) and created_at>now()-interval '2 minutes'
);
drop policy if exists "signals verified send" on public.call_signals;
create policy "signals verified send" on public.call_signals for insert to authenticated with check(
  sender_id=auth.uid() and public.is_approved()
  and exists(select 1 from public.profiles where id=recipient_id and approved)
  and (kind in ('end','reject','busy') or not public.members_blocked(sender_id,recipient_id))
  and created_at between now()-interval '10 seconds' and now()+interval '10 seconds'
);
revoke update,delete on public.call_signals from authenticated;

-- Pending members cannot read the directory or interact through a direct API request.
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using(id=auth.uid() or public.is_approved());
do $$ declare tab text; begin
  foreach tab in array array['streets','households','alerts','alert_media','sos_requests','sos_responses','sos_locations','sos_escalations','chats','chat_members','messages','call_sessions','help_requests','lost_found','hazards','water_schedules','drainage_reports','cctv_cameras','cctv_requests','notifications','announcements','audit_logs'] loop
    execute format('drop policy if exists "approved members only" on public.%I',tab);
    execute format('create policy "approved members only" on public.%I as restrictive for all to authenticated using(public.is_approved()) with check(public.is_approved())',tab);
  end loop;
  foreach tab in array array['member_blocks','content_reports','call_signals'] loop
    execute format('grant select,insert on public.%I to authenticated',tab);
    execute format('revoke all on public.%I from anon',tab);
    begin execute format('alter publication supabase_realtime add table public.%I',tab); exception when duplicate_object then null; end;
  end loop;
end $$;
grant update,delete on public.member_blocks to authenticated;
revoke execute on function public.register_member(text,text,text,text,text,text) from public,anon;
grant execute on function public.register_member(text,text,text,text,text,text) to authenticated;
revoke execute on function public.review_content_report(uuid,text) from public,anon;
grant execute on function public.review_content_report(uuid,text) to authenticated;

-- Short-lived connection metadata should not accumulate indefinitely.
create or replace function public.prune_call_signals() returns trigger
language plpgsql security definer set search_path=public as $$
begin delete from public.call_signals where created_at<now()-interval '2 minutes'; return new; end $$;
drop trigger if exists prune_call_signals on public.call_signals;
create trigger prune_call_signals after insert on public.call_signals for each statement execute function public.prune_call_signals();
