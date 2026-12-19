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
