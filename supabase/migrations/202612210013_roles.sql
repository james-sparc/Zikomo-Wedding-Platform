-- Event positions are scoped to an event. Platform administrators are managed separately.
insert into public.roles(name) values ('planner'),('speaker'),('sponsor'),('host'),('bride'),('groom'),('attendee');
insert into public.role_permissions(role,permission)
select r,p from (values
 ('planner','team'),('planner','programme'),('planner','guests'),('planner','attendance'),('planner','checklist'),
 ('planner','budget'),('planner','pledges'),('planner','queue'),
 ('host','queue'),('host','attendance')
) as v(r,p);

create or replace function public.can(w uuid,p text) returns boolean
language sql stable security definer set search_path=public as $$
 select auth.uid() is not null and (
  exists(select 1 from admins where user_id=auth.uid()) or
  exists(select 1 from weddings where id=w and owner_id=auth.uid()) or
  exists(select 1 from memberships m join role_permissions rp on rp.role=m.role
   where m.wedding_id=w and m.user_id=auth.uid() and rp.permission=p))
$$;
create or replace function public.is_guest(w uuid) returns boolean
language sql stable security definer set search_path=public as $$
 select auth.uid() is not null and (
  exists(select 1 from admins where user_id=auth.uid()) or
  exists(select 1 from guests where wedding_id=w and user_id=auth.uid()) or
  exists(select 1 from memberships where wedding_id=w and user_id=auth.uid()) or
  exists(select 1 from weddings where id=w and owner_id=auth.uid()))
$$;

-- Delegated team managers can only grant permissions they already hold.
create function public.can_assign_role(w uuid,r text) returns boolean
language sql stable security definer set search_path=public as $$
 select r is not null and r<>'couple' and exists(select 1 from roles where name=r)
  and can(w,'team') and not exists(
   select 1 from role_permissions where role=r and not can(w,permission))
$$;
alter function public.manage(uuid,text,jsonb) rename to manage_legacy;
revoke all on function public.manage_legacy(uuid,text,jsonb) from public,anon,authenticated;
create function public.manage(w uuid,action text,d jsonb) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
 if action in ('invite','role.change') and not can_assign_role(w,d->>'role') then
  raise exception 'Permission denied for this role';
 end if;
 if action='role.remove' and exists(select 1 from memberships m where m.wedding_id=w
  and m.user_id=nullif(d->>'id','')::uuid and m.role<>'couple'
  and (d->>'role' is null or m.role=d->>'role') and not can_assign_role(w,m.role)) then
  raise exception 'Permission denied for this role';
 end if;
 if action='role.change' and not can_assign_role(w,d->>'old_role') then raise exception 'Permission denied for this role'; end if;
 if action='role.change' and (d->>'old_role'='couple' or not exists(
  select 1 from memberships where wedding_id=w and user_id=nullif(d->>'id','')::uuid and role=d->>'old_role')) then
  raise exception 'Role not found';
 end if;
 return manage_legacy(w,action,d);
end $$;
revoke all on function public.can_assign_role(uuid,text),public.manage(uuid,text,jsonb) from public,anon;
grant execute on function public.can_assign_role(uuid,text),public.manage(uuid,text,jsonb) to authenticated;

alter table public.tasks add column assigned_to uuid references public.profiles(id) on delete set null;
create index tasks_assignee on public.tasks(assigned_to,wedding_id);
create function public.is_event_team(w uuid) returns boolean
language sql stable security definer set search_path=public as $$
 select auth.uid() is not null and (exists(select 1 from memberships where wedding_id=w and user_id=auth.uid())
  or exists(select 1 from weddings where id=w and owner_id=auth.uid()))
$$;
revoke all on function public.is_event_team(uuid) from public,anon;
grant execute on function public.is_event_team(uuid) to authenticated;
create policy task_assignee_read on public.tasks for select using(assigned_to=auth.uid() and is_event_team(wedding_id));
create function public.event_people(w uuid) returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
 if not can(w,'checklist') then raise exception 'Permission denied'; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name) order by p.name),'[]')
  from profiles p where p.id in (select user_id from memberships where wedding_id=w
   union select owner_id from weddings where id=w));
end $$;
create function public.assign_task(w uuid,task_id uuid,person uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not can(w,'checklist') then raise exception 'Permission denied'; end if;
 if person is not null and not exists(select 1 from memberships where wedding_id=w and user_id=person
  union all select 1 from weddings where id=w and owner_id=person) then raise exception 'Person must be on the event team'; end if;
 update tasks set assigned_to=person where id=task_id and wedding_id=w;
 if not found then raise exception 'Task not found'; end if;
 perform audit_action(w,'task.assigned',jsonb_build_object('task',task_id));
end $$;
create function public.set_my_task_done(w uuid,task_id uuid,completed boolean) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not is_event_team(w) then raise exception 'Permission denied'; end if;
 update tasks set done=completed where id=task_id and wedding_id=w and assigned_to=auth.uid();
 if not found then raise exception 'Task unavailable'; end if;
 perform audit_action(w,'task.completed',jsonb_build_object('task',task_id));
end $$;
revoke all on function public.event_people(uuid),public.assign_task(uuid,uuid,uuid),public.set_my_task_done(uuid,uuid,boolean) from public,anon;
grant execute on function public.event_people(uuid),public.assign_task(uuid,uuid,uuid),public.set_my_task_done(uuid,uuid,boolean) to authenticated;

create table public.platform_admin_audit (
 id uuid primary key default gen_random_uuid(), actor uuid references public.profiles on delete set null,
 action text not null, target uuid not null, created_at timestamptz not null default now()
);
alter table public.platform_admin_audit enable row level security;
revoke all on public.platform_admin_audit from anon,authenticated;
create function public.admin_directory(offset_n integer default 0,limit_n integer default 50) returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
 if not is_admin() then raise exception 'Permission denied'; end if;
 if offset_n<0 or limit_n not between 1 and 100 then raise exception 'Invalid page'; end if;
 return jsonb_build_object(
  'people',(select coalesce(jsonb_agg(to_jsonb(p)),'[]') from (
   select x.id,x.name,u.email,exists(select 1 from admins a where a.user_id=x.id) as admin
   from profiles x join auth.users u on u.id=x.id order by x.id limit limit_n offset offset_n) p),
  'events',(select coalesce(jsonb_agg(to_jsonb(e)),'[]') from (
   select id,names,kind,starts_at,removed,owner_id from weddings order by id limit limit_n offset offset_n) e),
  'people_total',(select count(*) from profiles),'events_total',(select count(*) from weddings));
end $$;
create function public.admin_set_user(target_id uuid,enabled boolean) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not is_admin() then raise exception 'Permission denied'; end if;
 if target_id=auth.uid() and not enabled then raise exception 'Cannot remove your own administrator access'; end if;
 if not exists(select 1 from profiles where id=target_id) then raise exception 'User not found'; end if;
 if enabled then insert into admins values(target_id) on conflict do nothing;
 else delete from admins where user_id=target_id; end if;
 insert into platform_admin_audit(actor,action,target) values(auth.uid(),case when enabled then 'admin.granted' else 'admin.revoked' end,target_id);
end $$;
create function public.admin_set_event(target_id uuid,removed_state boolean) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not is_admin() then raise exception 'Permission denied'; end if;
 update weddings set removed=removed_state where id=target_id;
 if not found then raise exception 'Event not found'; end if;
 insert into platform_admin_audit(actor,action,target) values(auth.uid(),case when removed_state then 'event.removed' else 'event.restored' end,target_id);
end $$;
revoke all on function public.admin_directory(integer,integer),public.admin_set_user(uuid,boolean),public.admin_set_event(uuid,boolean) from public,anon;
grant execute on function public.admin_directory(integer,integer),public.admin_set_user(uuid,boolean),public.admin_set_event(uuid,boolean) to authenticated;

-- Signed-in attendees retain their event and entry code in their account.
create or replace function public.register_event_guest(c text,guest_name text,ticket text default null) returns jsonb
language plpgsql security definer set search_path=public as $$
declare w weddings; g guests; u uuid:=auth.uid();
begin
 perform throttle('event-register:'||request_key(),30);
 perform require_challenge(ticket,'register');
 select x.* into w from weddings x join join_codes j on j.wedding_id=x.id
 where (j.code=upper(trim(c)) or (x.visibility='public' and x.id::text=lower(trim(c))))
 and x.kind='event' and not x.removed and x.access_type='open';
 if w.id is null then raise exception 'Event unavailable'; end if;
 if length(trim(coalesce(guest_name,''))) not between 1 and 120 then raise exception 'Guest name required'; end if;
 if u is not null then
  perform pg_advisory_xact_lock(hashtext(w.id::text),hashtext(u::text));
  select * into g from guests where wedding_id=w.id and user_id=u order by created_at desc nulls last limit 1;
 end if;
 if g.id is null then
  insert into guests(wedding_id,user_id,name,status) values(w.id,u,trim(guest_name),'confirmed') returning * into g;
 end if;
 return jsonb_build_object('guest_token',g.qr_token,'wedding_id',w.id,'name',g.name);
end $$;
