-- Neighborhood Safety Watch: run this entire file once in Supabase SQL Editor.
-- Demo authentication uses predictable credentials derived from phone numbers.
-- Replace it with real SMS authentication before using real personal data.
create extension if not exists pgcrypto;

create table if not exists public.streets (id uuid primary key default gen_random_uuid(), name text not null unique, created_at timestamptz not null default now());
create table if not exists public.households (id uuid primary key default gen_random_uuid(), street_id uuid not null references public.streets(id), house_number text not null, created_at timestamptz not null default now(), unique(street_id,house_number));
create table if not exists public.profiles (id uuid primary key references auth.users(id) on delete cascade, name text not null check(length(trim(name)) between 2 and 80), street text not null check(length(trim(street)) between 2 and 100), house text not null check(length(trim(house)) between 1 and 30), language text not null default 'en' check(language in ('en','kn','hi')), role text not null default 'Resident' check(role in ('Resident','Emergency volunteer','Senior resident','Parent or guardian')), admin_role text not null default 'none' check(admin_role in ('none','street_admin','community_admin')), approved boolean not null default true, created_at timestamptz not null default now());
create table if not exists public.private_contacts (owner_id uuid primary key references public.profiles(id) on delete cascade, phone text not null, created_at timestamptz not null default now());
create table if not exists public.memberships (id uuid primary key default gen_random_uuid(), member_id uuid not null references public.profiles(id) on delete cascade, street_id uuid references public.streets(id), status text not null default 'approved', created_at timestamptz not null default now(), unique(member_id,street_id));
create table if not exists public.alerts (id uuid primary key default gen_random_uuid(), author_id uuid not null references public.profiles(id), category text not null check(category in ('Security','Suspicious activity','Theft','Medical emergency','Fire','Flood','Lost child','Water or drainage')), title text not null check(length(trim(title)) between 2 and 120), description text not null check(length(trim(description)) between 2 and 2000), severity text not null check(severity in ('Normal','Medium','High','Critical')), status text not null default 'pending' check(status in ('pending','published','resolved')), created_at timestamptz not null default now());
create table if not exists public.alert_media (id uuid primary key default gen_random_uuid(), alert_id uuid not null references public.alerts(id) on delete cascade, owner_id uuid not null references public.profiles(id), storage_path text not null, created_at timestamptz not null default now());
create table if not exists public.sos_requests (id uuid primary key default gen_random_uuid(), sender_id uuid not null references public.profiles(id), street text not null, status text not null default 'active' check(status in ('active','acknowledged','help_arranged','in_progress','resolved','cancelled')), location_enabled boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.sos_responses (id uuid primary key default gen_random_uuid(), sos_id uuid not null references public.sos_requests(id) on delete cascade, responder_id uuid not null references public.profiles(id), status text not null, created_at timestamptz not null default now());
create table if not exists public.sos_locations (sos_id uuid primary key references public.sos_requests(id) on delete cascade, sender_id uuid not null references public.profiles(id), lat double precision not null check(lat between -90 and 90), lng double precision not null check(lng between -180 and 180), updated_at timestamptz not null default now());
create table if not exists public.sos_escalations (id uuid primary key default gen_random_uuid(), sos_id uuid not null references public.sos_requests(id) on delete cascade, stage integer not null check(stage between 1 and 3), created_at timestamptz not null default now(), unique(sos_id,stage));
create table if not exists public.chats (id uuid primary key default gen_random_uuid(), created_by uuid not null references public.profiles(id), created_at timestamptz not null default now());
create table if not exists public.chat_members (chat_id uuid not null references public.chats(id) on delete cascade, member_id uuid not null references public.profiles(id), created_at timestamptz not null default now(), primary key(chat_id,member_id));
create table if not exists public.messages (id uuid primary key default gen_random_uuid(), chat_id text not null, sender_id uuid not null references public.profiles(id), recipient_id uuid not null references public.profiles(id), body text not null check(length(trim(body)) between 1 and 4000), kind text not null default 'text' check(kind in ('text','location')), created_at timestamptz not null default now(), read_at timestamptz);
create table if not exists public.call_sessions (id uuid primary key default gen_random_uuid(), caller_id uuid not null references public.profiles(id), callee_id uuid not null references public.profiles(id), status text not null default 'ringing', started_at timestamptz not null default now(), ended_at timestamptz);
create table if not exists public.help_requests (id uuid primary key default gen_random_uuid(), author_id uuid not null references public.profiles(id), title text not null check(length(trim(title)) between 2 and 120), body text not null check(length(trim(body)) between 2 and 2000), status text not null default 'open' check(status in ('open','closed')), created_at timestamptz not null default now());
create table if not exists public.lost_found (id uuid primary key default gen_random_uuid(), author_id uuid not null references public.profiles(id), title text not null, body text not null, status text not null default 'open', created_at timestamptz not null default now());
create table if not exists public.hazards (id uuid primary key default gen_random_uuid(), author_id uuid not null references public.profiles(id), title text not null, body text not null, lat double precision, lng double precision, status text not null default 'open', created_at timestamptz not null default now());
create table if not exists public.water_schedules (id uuid primary key default gen_random_uuid(), author_id uuid references public.profiles(id), street text not null, starts_at timestamptz not null, ends_at timestamptz not null, source text not null check(source in ('Official','Community-reported','Estimated')), created_at timestamptz not null default now());
create table if not exists public.drainage_reports (id uuid primary key default gen_random_uuid(), author_id uuid not null references public.profiles(id), title text not null, body text not null, status text not null default 'open', created_at timestamptz not null default now());
create table if not exists public.cctv_cameras (id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id), street text not null, description text not null, created_at timestamptz not null default now());
create table if not exists public.cctv_requests (id uuid primary key default gen_random_uuid(), camera_id uuid not null references public.cctv_cameras(id), requester_id uuid not null references public.profiles(id), reason text not null, status text not null default 'pending', expires_at timestamptz, created_at timestamptz not null default now());
create table if not exists public.notifications (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id), title text not null, body text not null, read_at timestamptz, created_at timestamptz not null default now());
create table if not exists public.announcements (id uuid primary key default gen_random_uuid(), author_id uuid not null references public.profiles(id), title text not null, body text not null, created_at timestamptz not null default now());
create table if not exists public.audit_logs (id uuid primary key default gen_random_uuid(), actor_id uuid references public.profiles(id), action text not null, target_id uuid, details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now());
create table if not exists public.guides (id uuid primary key default gen_random_uuid(), category text not null unique, english text not null, kannada text not null, hindi text not null, approved boolean not null default true, created_at timestamptz not null default now());
create table if not exists public.settings (key text primary key, value jsonb not null, created_at timestamptz not null default now());

create index if not exists alerts_created_idx on public.alerts(created_at desc);
create index if not exists sos_street_status_idx on public.sos_requests(street,status);
create index if not exists messages_chat_created_idx on public.messages(chat_id,created_at desc);
create index if not exists messages_recipient_read_idx on public.messages(recipient_id,read_at);
create index if not exists notifications_user_created_idx on public.notifications(user_id,created_at desc);
create index if not exists help_created_idx on public.help_requests(created_at desc);

create or replace function public.is_admin(member uuid default auth.uid()) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.profiles where id=member and admin_role in ('street_admin','community_admin')) $$;
create or replace function public.is_community_admin(member uuid default auth.uid()) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.profiles where id=member and admin_role='community_admin') $$;
create or replace function public.can_see_sos(request_id uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.sos_requests s join public.profiles p on p.id=auth.uid() where s.id=request_id and (s.sender_id=p.id or s.street=p.street or p.role='Emergency volunteer' or p.admin_role<>'none')) $$;
create or replace function public.can_see_sos_location(request_id uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.sos_requests s join public.profiles p on p.id=auth.uid() where s.id=request_id and (s.sender_id=p.id or p.role='Emergency volunteer' or p.admin_role<>'none' or exists(select 1 from public.sos_responses r where r.sos_id=s.id and r.responder_id=p.id and r.status<>'seen'))) $$;
create or replace function public.is_chat_member(target_chat uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.chat_members where chat_id=target_chat and member_id=auth.uid()) $$;
create or replace function public.register_member(member_name text,member_street text,member_house text,member_language text,member_role text,member_phone text) returns public.profiles language plpgsql security definer set search_path=public as $$ declare result public.profiles; admin_value text; street_id uuid; begin if auth.uid() is null then raise exception 'Sign in first'; end if; perform pg_advisory_xact_lock(922337200); if exists(select 1 from public.profiles where id=auth.uid()) then select * into result from public.profiles where id=auth.uid(); return result; end if; if length(trim(member_name)) not between 2 and 80 or length(trim(member_street)) not between 2 and 100 or length(trim(member_house)) not between 1 and 30 or member_language not in ('en','kn','hi') or member_role not in ('Resident','Emergency volunteer','Senior resident','Parent or guardian') or member_phone !~ '^[0-9]{10,15}$' then raise exception 'Invalid registration'; end if; admin_value := case when not exists(select 1 from public.profiles) then 'community_admin' else 'none' end; insert into public.streets(name) values(trim(member_street)) on conflict(name) do nothing; select id into street_id from public.streets where name=trim(member_street); insert into public.households(street_id,house_number) values(street_id,trim(member_house)) on conflict do nothing; insert into public.profiles(id,name,street,house,language,role,admin_role,approved) values(auth.uid(),trim(member_name),trim(member_street),trim(member_house),member_language,member_role,admin_value,true) returning * into result; insert into public.private_contacts(owner_id,phone) values(auth.uid(),member_phone); insert into public.memberships(member_id,street_id) values(auth.uid(),street_id); insert into public.audit_logs(actor_id,action,target_id) values(auth.uid(),'register',auth.uid()); return result; end $$;
create or replace function public.update_sos_status(request_id uuid,new_status text) returns void language plpgsql security definer set search_path=public as $$ declare sender uuid; current_status text; begin select sender_id,status into sender,current_status from public.sos_requests where id=request_id for update; if sender is null or not public.can_see_sos(request_id) then raise exception 'Not authorized'; end if; if current_status in ('resolved','cancelled') or new_status not in ('acknowledged','help_arranged','in_progress','resolved','cancelled') then raise exception 'Invalid status'; end if; if new_status='cancelled' and sender<>auth.uid() then raise exception 'Only sender may cancel'; end if; update public.sos_requests set status=new_status,updated_at=now() where id=request_id; if new_status in ('resolved','cancelled') then delete from public.sos_locations where sos_id=request_id; end if; insert into public.audit_logs(actor_id,action,target_id,details) values(auth.uid(),'sos_status',request_id,jsonb_build_object('status',new_status)); end $$;
create or replace function public.escalate_sos(request_id uuid) returns integer language plpgsql security definer set search_path=public as $$ declare stage_value integer; begin if not public.can_see_sos(request_id) then raise exception 'Not authorized'; end if; select coalesce(max(stage),0)+1 into stage_value from public.sos_escalations where sos_id=request_id; if stage_value>3 or not exists(select 1 from public.sos_requests where id=request_id and status='active') then return 0; end if; insert into public.sos_escalations(sos_id,stage) values(request_id,stage_value) on conflict do nothing; return stage_value; end $$;
create or replace function public.normalize_alert() returns trigger language plpgsql as $$ begin new.severity := case when new.category in ('Medical emergency','Fire','Lost child') then 'Critical' when new.category in ('Theft','Flood') then 'High' when new.category in ('Security','Suspicious activity') then 'Medium' else 'Normal' end; new.status := case when new.severity='Critical' then 'published' else 'pending' end; return new; end $$;
drop trigger if exists normalize_alert_before_insert on public.alerts;
create trigger normalize_alert_before_insert before insert on public.alerts for each row execute function public.normalize_alert();

do $$ declare table_name text; begin foreach table_name in array array['streets','households','profiles','private_contacts','memberships','alerts','alert_media','sos_requests','sos_responses','sos_locations','sos_escalations','chats','chat_members','messages','call_sessions','help_requests','lost_found','hazards','water_schedules','drainage_reports','cctv_cameras','cctv_requests','notifications','announcements','audit_logs','guides','settings'] loop execute format('alter table public.%I enable row level security',table_name); end loop; end $$;

create policy "streets read" on public.streets for select to authenticated using(true);
create policy "households read" on public.households for select to authenticated using(true);
create policy "profiles read" on public.profiles for select to authenticated using(true);
create policy "profiles admin update" on public.profiles for update to authenticated using(public.is_admin()) with check(public.is_admin());
create policy "contacts owner" on public.private_contacts for select to authenticated using(owner_id=auth.uid());
create policy "memberships read" on public.memberships for select to authenticated using(member_id=auth.uid() or public.is_admin());
create policy "alerts read" on public.alerts for select to authenticated using(status='published' or author_id=auth.uid() or public.is_admin());
create policy "alerts create" on public.alerts for insert to authenticated with check(author_id=auth.uid());
create policy "alerts admin update" on public.alerts for update to authenticated using(public.is_admin()) with check(public.is_admin());
create policy "alert media read" on public.alert_media for select to authenticated using(exists(select 1 from public.alerts a where a.id=alert_id and (a.status='published' or a.author_id=auth.uid() or public.is_admin())));
create policy "alert media create" on public.alert_media for insert to authenticated with check(owner_id=auth.uid());
create policy "sos read" on public.sos_requests for select to authenticated using(public.can_see_sos(id));
create policy "sos create" on public.sos_requests for insert to authenticated with check(sender_id=auth.uid() and street=(select p.street from public.profiles p where p.id=auth.uid()));
create policy "responses read" on public.sos_responses for select to authenticated using(public.can_see_sos(sos_id));
create policy "responses create" on public.sos_responses for insert to authenticated with check(responder_id=auth.uid() and public.can_see_sos(sos_id));
create policy "locations read" on public.sos_locations for select to authenticated using(public.can_see_sos_location(sos_id));
create policy "locations create" on public.sos_locations for insert to authenticated with check(sender_id=auth.uid() and exists(select 1 from public.sos_requests s where s.id=sos_id and s.sender_id=auth.uid() and s.location_enabled and s.status not in ('resolved','cancelled')));
create policy "locations update" on public.sos_locations for update to authenticated using(sender_id=auth.uid()) with check(sender_id=auth.uid());
create policy "escalations read" on public.sos_escalations for select to authenticated using(public.can_see_sos(sos_id));
create policy "chats read" on public.chats for select to authenticated using(public.is_chat_member(id));
create policy "chats create" on public.chats for insert to authenticated with check(created_by=auth.uid());
create policy "chat members read" on public.chat_members for select to authenticated using(public.is_chat_member(chat_id));
create policy "chat members create" on public.chat_members for insert to authenticated with check(member_id=auth.uid());
create policy "messages read" on public.messages for select to authenticated using(sender_id=auth.uid() or recipient_id=auth.uid());
create policy "messages create" on public.messages for insert to authenticated with check(sender_id=auth.uid() and recipient_id<>auth.uid() and chat_id=(least(sender_id::text,recipient_id::text)||':'||greatest(sender_id::text,recipient_id::text)));
create policy "messages receipt" on public.messages for update to authenticated using(recipient_id=auth.uid()) with check(recipient_id=auth.uid());
revoke update on public.messages from authenticated;
grant update(read_at) on public.messages to authenticated;
create policy "calls read" on public.call_sessions for select to authenticated using(caller_id=auth.uid() or callee_id=auth.uid());
create policy "calls create" on public.call_sessions for insert to authenticated with check(caller_id=auth.uid());
create policy "calls update" on public.call_sessions for update to authenticated using(caller_id=auth.uid() or callee_id=auth.uid()) with check(caller_id=auth.uid() or callee_id=auth.uid());
create policy "help read" on public.help_requests for select to authenticated using(true);
create policy "help create" on public.help_requests for insert to authenticated with check(author_id=auth.uid());
create policy "help update" on public.help_requests for update to authenticated using(author_id=auth.uid() or public.is_admin()) with check(author_id=auth.uid() or public.is_admin());
create policy "lost found read" on public.lost_found for select to authenticated using(true);
create policy "lost found create" on public.lost_found for insert to authenticated with check(author_id=auth.uid());
create policy "lost found update" on public.lost_found for update to authenticated using(author_id=auth.uid() or public.is_admin()) with check(author_id=auth.uid() or public.is_admin());
create policy "hazards read" on public.hazards for select to authenticated using(true);
create policy "hazards create" on public.hazards for insert to authenticated with check(author_id=auth.uid());
create policy "hazards update" on public.hazards for update to authenticated using(author_id=auth.uid() or public.is_admin()) with check(author_id=auth.uid() or public.is_admin());
create policy "water read" on public.water_schedules for select to authenticated using(true);
create policy "water create" on public.water_schedules for insert to authenticated with check(author_id=auth.uid());
create policy "water update" on public.water_schedules for update to authenticated using(author_id=auth.uid() or public.is_admin()) with check(author_id=auth.uid() or public.is_admin());
create policy "drainage read" on public.drainage_reports for select to authenticated using(true);
create policy "drainage create" on public.drainage_reports for insert to authenticated with check(author_id=auth.uid());
create policy "drainage update" on public.drainage_reports for update to authenticated using(author_id=auth.uid() or public.is_admin()) with check(author_id=auth.uid() or public.is_admin());
create policy "cameras read" on public.cctv_cameras for select to authenticated using(true);
create policy "cameras create" on public.cctv_cameras for insert to authenticated with check(owner_id=auth.uid());
create policy "cameras update" on public.cctv_cameras for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy "footage request read" on public.cctv_requests for select to authenticated using(requester_id=auth.uid() or exists(select 1 from public.cctv_cameras c where c.id=camera_id and c.owner_id=auth.uid()) or public.is_admin());
create policy "footage request create" on public.cctv_requests for insert to authenticated with check(requester_id=auth.uid());
create policy "footage request owner update" on public.cctv_requests for update to authenticated using(exists(select 1 from public.cctv_cameras c where c.id=camera_id and c.owner_id=auth.uid())) with check(exists(select 1 from public.cctv_cameras c where c.id=camera_id and c.owner_id=auth.uid()));
create policy "notifications read" on public.notifications for select to authenticated using(user_id=auth.uid());
create policy "notifications create" on public.notifications for insert to authenticated with check(auth.uid() is not null);
create policy "notifications owner update" on public.notifications for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "announcements read" on public.announcements for select to authenticated using(true);
create policy "announcements admin create" on public.announcements for insert to authenticated with check(author_id=auth.uid() and public.is_admin());
create policy "audit admin read" on public.audit_logs for select to authenticated using(public.is_admin());
create policy "guides read" on public.guides for select to authenticated using(approved=true);
create policy "guides admin write" on public.guides for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy "settings read" on public.settings for select to authenticated using(true);
create policy "settings admin write" on public.settings for all to authenticated using(public.is_community_admin()) with check(public.is_community_admin());

insert into public.streets(name) values('Street A'),('Street B') on conflict do nothing;
insert into public.settings(key,value) values('auto_approve_new_members','true'::jsonb),('sos_escalation_seconds','60'::jsonb) on conflict do nothing;
insert into public.guides(category,english,kannada,hindi) values
('Fire','Move away from the fire. Call emergency services if anyone is at risk.','ಬೆಂಕಿಯಿಂದ ದೂರ ಸರಿಯಿರಿ. ಯಾರಿಗಾದರೂ ಅಪಾಯವಿದ್ದರೆ ತುರ್ತು ಸೇವೆಗೆ ಕರೆ ಮಾಡಿ.','आग से दूर जाएँ। खतरा होने पर आपातकालीन सेवा को कॉल करें।'),
('Medical emergency','Call 112 if urgent. Share your location with responders.','ತುರ್ತು ಪರಿಸ್ಥಿತಿಯಲ್ಲಿ 112 ಗೆ ಕರೆ ಮಾಡಿ. ಸ್ಥಳವನ್ನು ಹಂಚಿಕೊಳ್ಳಿ.','आपात स्थिति में 112 पर कॉल करें। अपना स्थान साझा करें।'),
('Security','Keep a safe distance and report only what you can confirm.','ಸುರಕ್ಷಿತ ಅಂತರ ಕಾಪಾಡಿ ಮತ್ತು ದೃಢಪಟ್ಟ ಮಾಹಿತಿಯನ್ನಷ್ಟೇ ಹಂಚಿಕೊಳ್ಳಿ.','सुरक्षित दूरी रखें और केवल पुष्टि की गई जानकारी साझा करें।') on conflict do nothing;

do $$ declare table_name text; begin foreach table_name in array array['profiles','alerts','sos_requests','sos_responses','sos_locations','messages','notifications','help_requests','call_sessions'] loop begin execute format('alter publication supabase_realtime add table public.%I',table_name); exception when duplicate_object then null; end; end loop; end $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('alert-media','alert-media',false,10485760,array['image/jpeg','image/png','image/webp']),('chat-media','chat-media',false,10485760,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
create policy "alert media upload" on storage.objects for insert to authenticated with check(bucket_id='alert-media' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "alert media own read" on storage.objects for select to authenticated using(bucket_id='alert-media' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "chat media upload" on storage.objects for insert to authenticated with check(bucket_id='chat-media' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "chat media own read" on storage.objects for select to authenticated using(bucket_id='chat-media' and (storage.foldername(name))[1]=auth.uid()::text);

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
