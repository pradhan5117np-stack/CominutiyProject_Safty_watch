-- Phone OTP is currently provided by the app's demo AuthProvider. Existing
-- anonymous members can link their own private phone contact to a recoverable
-- synthetic Auth account from the device where their session still exists.
do $$
begin
  if to_regclass('private.demo_config') is not null then
    execute 'drop table private.demo_config';
  end if;
end;
$$;

drop function if exists public.register_member(text,text,text,text,text,text,text);
drop function if exists public.register_member(text,text,text,text,text,text);

create function public.register_member(
  member_name text,
  member_street text,
  member_house text,
  member_language text,
  member_role text,
  member_phone text
) returns public.profiles
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  result public.profiles;
  admin_value text;
  street_value uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in before joining';
  end if;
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
  if exists(
    select 1 from public.private_contacts
    where phone=member_phone and owner_id<>auth.uid()
  ) then
    raise exception 'This phone number is already linked to another member account';
  end if;

  admin_value := case
    when not exists(select 1 from public.profiles where admin_role='community_admin')
      then 'community_admin'
    else 'none'
  end;
  insert into public.streets(name) values(trim(member_street))
    on conflict(name) do nothing;
  select id into street_value from public.streets where name=trim(member_street);
  insert into public.households(street_id,house_number)
    values(street_value,trim(member_house)) on conflict do nothing;
  insert into public.profiles(
    id,name,street,house,language,role,admin_role,approved
  ) values(
    auth.uid(),trim(member_name),trim(member_street),trim(member_house),
    member_language,member_role,admin_value,true
  ) returning * into result;
  insert into public.private_contacts(owner_id,phone)
    values(auth.uid(),member_phone)
    on conflict(owner_id) do update set phone=excluded.phone;
  insert into public.memberships(member_id,street_id,status)
    values(auth.uid(),street_value,'approved');
  insert into public.audit_logs(actor_id,action,target_id)
    values(auth.uid(),'register',auth.uid());
  return result;
end;
$$;

revoke execute on function public.register_member(text,text,text,text,text,text)
  from public,anon;
grant execute on function public.register_member(text,text,text,text,text,text)
  to authenticated;

update public.profiles set approved=true where approved=false;
update public.memberships set status='approved' where status<>'approved';
insert into public.settings(key,value)
values('auto_approve_new_members','true'::jsonb)
on conflict(key) do update set value='true'::jsonb;
