-- Apply once to an existing project. Also included in setup.sql for new projects.
create or replace function public.member_approval_default() returns trigger language plpgsql security definer set search_path=public as $$
begin
  new.approved := true;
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
  if new_approved is false then raise exception 'Member approval is not required'; end if;
  if actor.admin_role<>'community_admin' and (new_role is not null or target.street<>actor.street or target.admin_role<>'none') then raise exception 'Community admin access required'; end if;
  if new_role is not null and new_role not in ('none','street_admin','community_admin') then raise exception 'Invalid role'; end if;
  update public.profiles set admin_role=coalesce(new_role,admin_role), approved=true where id=update_member.member_id;
  update public.memberships set status='approved' where memberships.member_id=update_member.member_id;
  insert into public.audit_logs(actor_id,action,target_id) values(auth.uid(),'Updated membership',member_id);
end $$;
update public.profiles set approved=true where approved=false;
update public.memberships set status='approved';
insert into public.settings(key,value) values('auto_approve_new_members','true'::jsonb)
on conflict(key) do update set value='true'::jsonb;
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
