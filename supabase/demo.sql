-- Shared live demo: anonymous Auth users remain subject to the authenticated
-- role's existing row policies. The setup code hash is never exposed through
-- the API. Create the code in SQL Editor using docs/SETUP_ONCE.md.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.demo_config (
  id boolean primary key default true check(id),
  setup_code_hash text
);
revoke all on private.demo_config from public, anon, authenticated;

-- Change the approval default once. Later admin choices survive schema reruns.
do $$ declare first_install boolean;
begin
  insert into private.demo_config(id) values(true) on conflict do nothing returning true into first_install;
  if coalesce(first_install,false) then
    update public.settings set value='false'::jsonb where key='auto_approve_new_members';
  end if;
end $$;

-- Remove the former six-argument email registration entry point completely.
drop function if exists public.register_member(text,text,text,text,text,text);
create or replace function public.register_member(
  member_name text, member_street text, member_house text,
  member_language text, member_role text, member_phone text,
  member_admin_code text
) returns public.profiles language plpgsql security definer
set search_path=public,private,extensions,pg_temp as $$
declare result public.profiles; admin_value text; street_value uuid; stored_hash text;
begin
  if auth.uid() is null then raise exception 'Sign in before joining'; end if;
  perform pg_advisory_xact_lock(922337200);
  select * into result from public.profiles where id=auth.uid();
  if found then return result; end if;
  if member_name is null or length(trim(member_name)) not between 2 and 80
    or member_street is null or length(trim(member_street)) not between 2 and 100
    or member_house is null or length(trim(member_house)) not between 1 and 30
    or member_language is null or member_language not in ('en','kn','hi')
    or member_role is null or member_role not in ('Resident','Emergency volunteer','Senior resident','Parent or guardian')
    or member_phone is null or member_phone !~ '^[0-9]{10,15}$' then
    raise exception 'Enter a name, street, house, and 10 to 15 digit phone number';
  end if;
  admin_value := 'none';
  select setup_code_hash into stored_hash from private.demo_config where id=true for update;
  if stored_hash is not null and not exists(select 1 from public.profiles where admin_role='community_admin') then
    if member_admin_code is null or member_admin_code !~ '^[0-9a-f]{64}$'
      or encode(digest(member_admin_code,'sha256'),'hex') <> stored_hash then
      raise exception 'Invalid admin setup code';
    end if;
    admin_value := 'community_admin';
    update private.demo_config set setup_code_hash=null where id=true;
  elsif stored_hash is null and not exists(select 1 from public.profiles where admin_role='community_admin') then
    raise exception 'The organizer must configure the admin setup code first';
  end if;
  insert into public.streets(name) values(trim(member_street)) on conflict(name) do nothing;
  select id into street_value from public.streets where name=trim(member_street);
  insert into public.households(street_id,house_number) values(street_value,trim(member_house)) on conflict do nothing;
  insert into public.profiles(id,name,street,house,language,role,admin_role,approved)
    values(auth.uid(),trim(member_name),trim(member_street),trim(member_house),member_language,member_role,admin_value,admin_value='community_admin')
    returning * into result;
  insert into public.private_contacts(owner_id,phone) values(auth.uid(),member_phone);
  insert into public.memberships(member_id,street_id,status)
    values(auth.uid(),street_value,case when result.approved then 'approved' else 'pending' end);
  insert into public.audit_logs(actor_id,action,target_id) values(auth.uid(),'register',auth.uid());
  return result;
end $$;
revoke execute on function public.register_member(text,text,text,text,text,text,text) from public,anon;
grant execute on function public.register_member(text,text,text,text,text,text,text) to authenticated;

-- Clears presentation activity while preserving member accounts and settings.
-- Storage files need separate cleanup in Supabase Storage; their linked records
-- and signed URLs are removed here, and existing signed URLs expire naturally.
create or replace function public.clear_demo_activity() returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if not public.is_community_admin() then raise exception 'Community admin access required'; end if;
  delete from storage.objects where bucket_id in ('alert-media','chat-media','camera-footage');
  delete from public.content_reports;
  delete from public.member_blocks;
  delete from public.child_reports;
  delete from public.escort_requests;
  delete from public.cctv_requests;
  delete from public.cctv_cameras;
  delete from public.call_signals;
  delete from public.call_sessions;
  delete from public.messages;
  delete from public.chat_members;
  delete from public.chats;
  delete from public.sos_locations;
  delete from public.sos_responses;
  delete from public.sos_escalations;
  delete from public.sos_requests;
  delete from public.alert_media;
  delete from public.alerts;
  delete from public.help_requests;
  delete from public.lost_found;
  delete from public.hazards;
  delete from public.water_schedules;
  delete from public.drainage_reports;
  delete from public.notifications;
  delete from public.announcements;
  delete from public.audit_logs;
  insert into public.audit_logs(actor_id,action) values(auth.uid(),'Cleared demo activity');
end $$;
revoke execute on function public.clear_demo_activity() from public,anon;
grant execute on function public.clear_demo_activity() to authenticated;
