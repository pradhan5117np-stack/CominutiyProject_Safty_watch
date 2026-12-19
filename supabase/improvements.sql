-- Apply once to an existing project. Also included in setup.sql for new projects.
create or replace function public.member_approval_default() returns trigger language plpgsql security definer set search_path=public as $$
begin
  new.approved := new.admin_role='community_admin' or coalesce((select value::boolean from public.settings where key='auto_approve_new_members'),true);
  return new;
end $$;
drop trigger if exists member_approval_default on public.profiles;
create trigger member_approval_default before insert on public.profiles for each row execute function public.member_approval_default();

create or replace function public.update_member(member_id uuid,new_role text default null,new_approved boolean default null) returns void language plpgsql security definer set search_path=public as $$
declare actor public.profiles; target public.profiles;
begin
  perform pg_advisory_xact_lock(922337201);
  select * into actor from public.profiles where id=auth.uid();
  select * into target from public.profiles where id=update_member.member_id for update;
  if actor.id is null or not actor.approved or actor.admin_role='none' or target.id is null or member_id=auth.uid() then raise exception 'Not authorized'; end if;
  if actor.admin_role<>'community_admin' and (new_role is not null or target.street<>actor.street or target.admin_role<>'none') then raise exception 'Community admin access required'; end if;
  if new_role is not null and new_role not in ('none','street_admin','community_admin') then raise exception 'Invalid role'; end if;
  update public.profiles set admin_role=coalesce(new_role,admin_role), approved=coalesce(new_approved,approved) where id=update_member.member_id;
  update public.memberships set status=case when (select approved from public.profiles where id=update_member.member_id) then 'approved' else 'pending' end where memberships.member_id=update_member.member_id;
  insert into public.audit_logs(actor_id,action,target_id) values(auth.uid(),'Updated membership',member_id);
end $$;
alter table public.alerts add column if not exists image_path text;
alter table public.messages drop constraint if exists messages_kind_check;
alter table public.messages add constraint messages_kind_check check(kind in ('text','location','image'));
alter table public.messages drop constraint if exists messages_image_owner_check;
alter table public.messages add constraint messages_image_owner_check check(kind<>'image' or (split_part(body,'/',1)=sender_id::text and split_part(body,'/',2)=recipient_id::text));
alter table public.alerts drop constraint if exists alert_image_owner_check;
alter table public.alerts add constraint alert_image_owner_check check(image_path is null or split_part(image_path,'/',1)=author_id::text);
drop policy if exists "alert media participant read" on storage.objects;
create policy "alert media participant read" on storage.objects for select to authenticated using(bucket_id='alert-media' and exists(select 1 from public.alerts a where a.image_path=name and (a.status='published' or a.author_id=auth.uid() or public.is_admin())));
drop policy if exists "chat media participant read" on storage.objects;
create policy "chat media participant read" on storage.objects for select to authenticated using(bucket_id='chat-media' and exists(select 1 from public.messages m where m.kind='image' and m.body=name and (m.sender_id=auth.uid() or m.recipient_id=auth.uid())));
revoke update on public.profiles from authenticated;
create or replace function public.membership_status_default() returns trigger language plpgsql security definer set search_path=public as $$
begin
  new.status := case when (select approved from public.profiles where id=new.member_id) then 'approved' else 'pending' end;
  return new;
end $$;
drop trigger if exists membership_status_default on public.memberships;
create trigger membership_status_default before insert on public.memberships for each row execute function public.membership_status_default();

create or replace function public.validate_community_record() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and approved) then raise exception 'Approved membership required'; end if;
  if tg_table_name='water_schedules' then
    if new.ends_at<=new.starts_at then raise exception 'End time must follow start time'; end if;
    if new.source='Official' and not public.is_admin() then raise exception 'Official schedules require admin access'; end if;
  end if;
  return new;
end $$;
do $$ declare tab text; begin foreach tab in array array['lost_found','hazards','water_schedules','drainage_reports','cctv_cameras','cctv_requests','announcements'] loop
  execute format('drop trigger if exists validate_community_record on public.%I',tab);
  execute format('create trigger validate_community_record before insert or update on public.%I for each row execute function public.validate_community_record()',tab);
end loop; end $$;

create or replace function public.drainage_to_hazard() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.hazards(author_id,title,body,status) values(new.author_id,'Drainage: '||new.title,new.body,'open');
  return new;
end $$;
drop trigger if exists drainage_to_hazard on public.drainage_reports;
create trigger drainage_to_hazard after insert on public.drainage_reports for each row execute function public.drainage_to_hazard();

create or replace function public.review_footage_request(request_id uuid,decision text) returns void language plpgsql security definer set search_path=public as $$
declare request public.cctv_requests;
begin
  select * into request from public.cctv_requests where id=request_id for update;
  if auth.uid() is null or request.id is null or not exists(select 1 from public.cctv_cameras where id=request.camera_id and owner_id=auth.uid()) then raise exception 'Only the camera owner can review this request'; end if;
  if decision not in ('approved','rejected') or request.status<>'pending' then raise exception 'Invalid request decision'; end if;
  update public.cctv_requests set status=decision,expires_at=case when decision='approved' then now()+interval '24 hours' else null end where id=request_id;
end $$;
revoke update on public.cctv_requests from authenticated;
drop policy if exists "footage request create" on public.cctv_requests;
create policy "footage request create" on public.cctv_requests for insert to authenticated with check(requester_id=auth.uid() and status='pending' and expires_at is null);

create or replace function public.audit_community_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.audit_logs(actor_id,action,target_id) values(auth.uid(),tg_op||' '||tg_table_name,new.id);
  return new;
end $$;
do $$ declare tab text; begin foreach tab in array array['lost_found','hazards','water_schedules','drainage_reports','cctv_cameras','cctv_requests','announcements'] loop
  execute format('drop trigger if exists audit_community_change on public.%I',tab);
  execute format('create trigger audit_community_change after insert or update on public.%I for each row execute function public.audit_community_change()',tab);
  begin execute format('alter publication supabase_realtime add table public.%I',tab); exception when duplicate_object then null; end;
end loop;
begin alter publication supabase_realtime add table public.settings; exception when duplicate_object then null; end;
begin alter publication supabase_realtime add table public.audit_logs; exception when duplicate_object then null; end;
end $$;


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


-- Community care and time-limited private footage delivery.
create table if not exists public.escort_requests (
  id uuid primary key default gen_random_uuid(), author_id uuid not null references public.profiles(id),
  title text not null check(length(trim(title)) between 2 and 120), body text not null check(length(trim(body)) between 2 and 2000),
  street text not null, assigned_id uuid references public.profiles(id),
  status text not null default 'open' check(status in ('open','accepted','completed','cancelled')),
  created_at timestamptz not null default now(), check(assigned_id is null or assigned_id<>author_id)
);
create table if not exists public.child_reports (
  id uuid primary key default gen_random_uuid(), author_id uuid not null references public.profiles(id),
  title text not null check(length(trim(title)) between 2 and 120), body text not null check(length(trim(body)) between 2 and 2000),
  status text not null default 'open' check(status in ('open','resolved')), created_at timestamptz not null default now()
);
alter table public.escort_requests enable row level security;
alter table public.child_reports enable row level security;
drop policy if exists "escort member read" on public.escort_requests;
create policy "escort member read" on public.escort_requests for select to authenticated using(public.is_approved());
drop policy if exists "escort own create" on public.escort_requests;
create policy "escort own create" on public.escort_requests for insert to authenticated with check(public.is_approved() and author_id=auth.uid() and status='open' and assigned_id is null);
drop policy if exists "child restricted read" on public.child_reports;
create policy "child restricted read" on public.child_reports for select to authenticated using(public.is_approved() and (author_id=auth.uid() or public.is_community_admin()));
drop policy if exists "child own create" on public.child_reports;
create policy "child own create" on public.child_reports for insert to authenticated with check(public.is_approved() and author_id=auth.uid() and status='open');
grant select,insert on public.escort_requests,public.child_reports to authenticated;
revoke update,delete on public.escort_requests,public.child_reports from authenticated;
revoke all on public.escort_requests,public.child_reports from anon;
create or replace function public.update_care_request(record_table text,request_id uuid,decision text) returns void
language plpgsql security definer set search_path=public as $$
declare request public.escort_requests; report public.child_reports;
begin
  if not public.is_approved() then raise exception 'Approved membership required'; end if;
  if record_table='escort_requests' then
    select * into request from public.escort_requests where id=request_id for update;
    if request.id is null then raise exception 'Request unavailable'; end if;
    if decision='accepted' and request.status='open' and request.author_id<>auth.uid() then
      update public.escort_requests set status=decision,assigned_id=auth.uid() where id=request_id;
    elsif decision='cancelled' and request.status in ('open','accepted') and request.author_id=auth.uid() then
      update public.escort_requests set status=decision where id=request_id;
    elsif decision='completed' and request.status='accepted' and auth.uid() in (request.author_id,request.assigned_id) then
      update public.escort_requests set status=decision where id=request_id;
    else raise exception 'This request cannot be updated'; end if;
  elsif record_table='child_reports' then
    select * into report from public.child_reports where id=request_id for update;
    if report.id is null or decision is null or decision not in ('open','resolved') or (report.author_id<>auth.uid() and not public.is_community_admin()) then raise exception 'Restricted report'; end if;
    update public.child_reports set status=decision where id=request_id;
  else raise exception 'Invalid request type'; end if;
  insert into public.audit_logs(actor_id,action,target_id) values(auth.uid(),record_table||': '||decision,request_id);
end $$;
revoke execute on function public.update_care_request(text,uuid,text) from public,anon;
grant execute on function public.update_care_request(text,uuid,text) to authenticated;
do $$ declare tab text; begin foreach tab in array array['escort_requests','child_reports'] loop
  begin execute format('alter publication supabase_realtime add table public.%I',tab); exception when duplicate_object then null; end;
end loop; end $$;

alter table public.cctv_requests add column if not exists footage_path text;
alter table public.cctv_requests drop constraint if exists footage_request_path;
alter table public.cctv_requests add constraint footage_request_path check(footage_path is null or split_part(footage_path,'/',2)=id::text);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('camera-footage','camera-footage',false,26214400,array['video/mp4','video/webm']) on conflict(id) do nothing;
drop policy if exists "footage owner upload" on storage.objects;
create policy "footage owner upload" on storage.objects for insert to authenticated with check(
  bucket_id='camera-footage' and public.is_approved() and split_part(name,'/',1)=auth.uid()::text and
  exists(select 1 from public.cctv_requests r join public.cctv_cameras c on c.id=r.camera_id
    where r.id::text=split_part(name,'/',2) and c.owner_id=auth.uid() and r.status='approved' and r.expires_at>now())
);
drop policy if exists "footage approved read" on storage.objects;
create policy "footage approved read" on storage.objects for select to authenticated using(
  bucket_id='camera-footage' and public.is_approved() and exists(
    select 1 from public.cctv_requests r join public.cctv_cameras c on c.id=r.camera_id
    where r.footage_path=name and r.status='approved' and r.expires_at>now() and (r.requester_id=auth.uid() or c.owner_id=auth.uid())
  )
);
drop policy if exists "footage owner cleanup" on storage.objects;
create policy "footage owner cleanup" on storage.objects for delete to authenticated using(bucket_id='camera-footage' and split_part(name,'/',1)=auth.uid()::text);
create or replace function public.attach_footage(request_id uuid,file_path text) returns void
language plpgsql security definer set search_path=public as $$
declare request public.cctv_requests;
begin
  select * into request from public.cctv_requests where id=request_id for update;
  if not public.is_approved() or request.id is null or request.status<>'approved' or request.expires_at<=now()
    or not exists(select 1 from public.cctv_cameras where id=request.camera_id and owner_id=auth.uid())
    or split_part(file_path,'/',1)<>auth.uid()::text or split_part(file_path,'/',2)<>request_id::text
    or not exists(select 1 from storage.objects where bucket_id='camera-footage' and name=file_path) then raise exception 'Active owner approval required'; end if;
  update public.cctv_requests set footage_path=file_path where id=request_id;
  insert into public.audit_logs(actor_id,action,target_id) values(auth.uid(),'Shared approved footage',request_id);
end $$;
revoke execute on function public.attach_footage(uuid,text) from public,anon;
grant execute on function public.attach_footage(uuid,text) to authenticated;

alter table public.call_sessions add column if not exists created_at timestamptz not null default now();
revoke insert,update,delete on public.call_sessions from authenticated;
create or replace function public.record_call(call_id uuid,caller uuid,callee uuid,call_status text) returns void
language plpgsql security definer set search_path=public as $$
declare existing public.call_sessions;
begin
  if not public.is_approved() or caller=callee or auth.uid() not in (caller,callee)
    or call_status is null or call_status not in ('ringing','connected','ended','declined','busy','missed','failed') then raise exception 'Invalid call update'; end if;
  select * into existing from public.call_sessions where id=call_id for update;
  if existing.id is null then
    if auth.uid()<>caller or call_status<>'ringing' or public.members_blocked(caller,callee)
      or not exists(select 1 from public.profiles where id=callee and approved) then raise exception 'Call unavailable'; end if;
    insert into public.call_sessions(id,caller_id,callee_id,status) values(call_id,caller,callee,call_status);
  else
    if existing.caller_id<>caller or existing.callee_id<>callee then raise exception 'Call participants do not match'; end if;
    if existing.ended_at is not null then return; end if;
    update public.call_sessions set status=call_status,ended_at=case when call_status in ('ringing','connected') then null else now() end where id=call_id;
  end if;
end $$;
revoke execute on function public.record_call(uuid,uuid,uuid,text) from public,anon;
grant execute on function public.record_call(uuid,uuid,uuid,text) to authenticated;

create or replace function public.perform_sos_escalation(request_id uuid) returns integer
language plpgsql security definer set search_path=public as $$
declare request public.sos_requests; seconds integer; due integer; current_stage integer; inserted uuid; total integer:=0;
begin
  select * into request from public.sos_requests where id=request_id for update;
  if request.id is null or request.status<>'active' then return 0; end if;
  select coalesce((value::text)::integer,60) into seconds from public.settings where key='sos_escalation_seconds';
  seconds:=greatest(30,least(600,coalesce(seconds,60)));
  due:=least(3,floor(extract(epoch from (now()-request.created_at))/seconds)::integer);
  if due<1 then return 0; end if;
  for current_stage in 1..due loop
    inserted:=null;
    insert into public.sos_escalations(sos_id,stage) values(request_id,current_stage) on conflict do nothing returning id into inserted;
    if inserted is not null then
      insert into public.notifications(user_id,title,body)
        select id,'SOS needs a response',request.street||': no response yet. Escalation '||current_stage||'.'
        from public.profiles where approved and case current_stage
          when 1 then role='Emergency volunteer'
          when 2 then admin_role='street_admin' and street=request.street
          else admin_role='community_admin' end;
      total:=total+1;
    end if;
  end loop;
  return total;
end $$;
revoke execute on function public.perform_sos_escalation(uuid) from public,anon,authenticated;
create or replace function public.escalate_sos(request_id uuid) returns integer
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_approved() or not public.can_see_sos(request_id) or not exists(
    select 1 from public.profiles p join public.sos_requests s on s.id=request_id where p.id=auth.uid()
      and (s.sender_id=p.id or p.role='Emergency volunteer' or p.admin_role<>'none')
  ) then raise exception 'Not authorized'; end if;
  return public.perform_sos_escalation(request_id);
end $$;
revoke execute on function public.escalate_sos(uuid) from public,anon;
grant execute on function public.escalate_sos(uuid) to authenticated;
create or replace function public.run_due_sos_escalations() returns void
language plpgsql security definer set search_path=public as $$
declare request record;
begin
  for request in select id from public.sos_requests where status='active' loop
    perform public.perform_sos_escalation(request.id);
  end loop;
end $$;
revoke execute on function public.run_due_sos_escalations() from public,anon,authenticated;
do $$ begin
  begin alter publication supabase_realtime add table public.sos_escalations; exception when duplicate_object then null; end;
  if exists(select 1 from pg_extension where extname='pg_cron') then
    begin
      perform cron.schedule('safety-watch-escalation','* * * * *','select public.run_due_sos_escalations()');
    exception when insufficient_privilege then raise notice 'Cron unavailable; the app uses its authorized client fallback';
    end;
  end if;
end $$;
