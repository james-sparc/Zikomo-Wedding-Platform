create extension if not exists pgcrypto with schema extensions;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 name text not null default '', language text not null default 'en' check(language in ('en','ny','sw','fr')),
 notifications jsonb not null default '{"email":true,"push":true,"sms":false}',
 consent_at timestamptz, created_at timestamptz not null default now()
);
create table public.weddings (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id),
 names text not null check(length(names) between 1 and 120), starts_at timestamptz not null,
 venue text not null, country text not null, region text not null, timezone text not null,
 language text not null default 'en', currency text not null default 'MWK' check(currency ~ '^[A-Z]{3}$'), cover_url text,
 visibility text not null default 'private' check(visibility in ('public','private')),
 access_type text not null default 'open' check(access_type in ('open','invite')),
 opens_at timestamptz not null, closes_at timestamptz not null,
 max_slots integer not null check(max_slots between 1 and 500), song_approval boolean not null default true,
 paused boolean not null default false, revision bigint not null default 0, removed boolean not null default false,
 created_at timestamptz not null default now(), check(closes_at > opens_at)
);
create table public.join_codes (
 wedding_id uuid primary key references public.weddings on delete cascade,
 code text not null unique default upper(encode(extensions.gen_random_bytes(8),'hex'))
);
create table public.roles (name text primary key);
insert into public.roles values ('couple'),('mc'),('protocol'),('chair'),('treasurer'),('usher'),('vendor');
create table public.role_permissions (role text references public.roles, permission text, primary key(role,permission));
insert into public.role_permissions
select r.name,p.permission from public.roles r cross join (values
 ('wedding'),('team'),('programme'),('guests'),('attendance'),('queue'),('checklist'),('budget'),('pledges')) p(permission)
where r.name='couple'
or (r.name='mc' and p.permission in ('queue','attendance'))
or (r.name='protocol' and p.permission in ('queue','attendance','checklist'))
or (r.name='chair' and p.permission in ('team','checklist','budget','pledges'))
or (r.name='treasurer' and p.permission in ('budget','pledges'))
or (r.name='usher' and p.permission='attendance')
or (r.name='vendor' and p.permission='checklist');
create table public.memberships (
 wedding_id uuid references public.weddings on delete cascade, user_id uuid references public.profiles on delete cascade,
 role text references public.roles, primary key(wedding_id,user_id,role)
);
create table public.invitations (
 id uuid primary key default gen_random_uuid(), wedding_id uuid not null references public.weddings on delete cascade,
 contact text not null, role text not null references public.roles, status text not null default 'pending',
 unique(wedding_id,contact,role)
);
create table public.programme (
 id uuid primary key default gen_random_uuid(), wedding_id uuid not null references public.weddings on delete cascade,
 title text not null, starts_at timestamptz not null, notes text not null default '', position integer not null,
 visibility text not null check(visibility in ('public','guest'))
);
create table public.guests (
 id uuid primary key default gen_random_uuid(), wedding_id uuid not null references public.weddings on delete cascade,
 user_id uuid references public.profiles on delete set null, name text not null, contact text,
 status text not null default 'invited' check(status in ('invited','confirmed','declined','attended')),
 plus_ones integer not null default 0 check(plus_ones between 0 and 20), table_number text,
 qr_token uuid not null unique default gen_random_uuid()
);
create unique index guests_contact on public.guests(wedding_id,lower(contact)) where contact is not null;
create table public.access_requests (
 id uuid primary key default gen_random_uuid(), wedding_id uuid not null references public.weddings on delete cascade,
 user_id uuid not null references public.profiles on delete cascade, status text not null default 'pending',
 unique(wedding_id,user_id)
);
create table public.attendance (
 guest_id uuid primary key references public.guests on delete cascade, wedding_id uuid not null references public.weddings on delete cascade,
 checked_at timestamptz, checked_by uuid references public.profiles on delete set null, updated_at timestamptz not null
);
create table public.registrations (
 id uuid primary key default gen_random_uuid(), wedding_id uuid not null references public.weddings on delete cascade,
 user_id uuid references public.profiles on delete set null, edit_hash text not null,
 name text not null, kind text not null check(kind in ('individual','group')), people integer not null check(people between 1 and 20),
 slot integer not null, song text not null default '', song_link text not null default '', note text not null default '',
 song_approved boolean not null default false, status text not null default 'queued' check(status in ('queued','calling','done','skipped','cancelled')),
 position integer not null, consent_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create unique index active_slot on public.registrations(wedding_id,slot) where status <> 'cancelled';
create table public.tasks (
 id uuid primary key default gen_random_uuid(), wedding_id uuid not null references public.weddings on delete cascade,
 title text not null, done boolean not null default false, due_at timestamptz
);
create table public.budget (
 id uuid primary key default gen_random_uuid(), wedding_id uuid not null references public.weddings on delete cascade,
 title text not null, planned numeric(14,2) not null check(planned>=0)
);
create table public.payments (
 id uuid primary key default gen_random_uuid(), wedding_id uuid not null references public.weddings on delete cascade,
 budget_id uuid not null references public.budget on delete cascade, amount numeric(14,2) not null check(amount>0),
 paid_at timestamptz not null default now()
);
create table public.pledges (
 id uuid primary key default gen_random_uuid(), wedding_id uuid not null references public.weddings on delete cascade,
 name text not null, pledged numeric(14,2) not null check(pledged>=0), received numeric(14,2) not null default 0 check(received>=0)
);
create table public.reports (
 id uuid primary key default gen_random_uuid(), wedding_id uuid not null references public.weddings on delete cascade,
 reporter uuid references public.profiles on delete set null, reason text not null, status text not null default 'pending'
);
create table public.admins (user_id uuid primary key references public.profiles on delete cascade);
create table public.notifications (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles on delete cascade,
 wedding_id uuid references public.weddings on delete cascade, template text not null, read_at timestamptz,
 created_at timestamptz not null default now()
);
create table public.delivery_jobs (
 id uuid primary key default gen_random_uuid(), notification_id uuid not null references public.notifications on delete cascade,
 attempts integer not null default 0, next_attempt timestamptz not null default now(), delivered_at timestamptz
);
create table public.audit (
 id uuid primary key default gen_random_uuid(), wedding_id uuid references public.weddings on delete cascade,
 actor uuid, action text not null, details jsonb not null default '{}', created_at timestamptz not null default now()
);
create table public.queue_events (
 id uuid primary key, wedding_id uuid not null references public.weddings on delete cascade,
 revision bigint not null, action text not null, created_at timestamptz not null default now()
);
create table public.rate_limits (key text primary key, window_start timestamptz not null, hits integer not null);
create index on public.memberships(user_id);
create index on public.registrations(wedding_id,position);
create index on public.guests(wedding_id);
create index on public.programme(wedding_id,position);

create function public.new_profile() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into profiles(id,name,consent_at) values(new.id,coalesce(new.raw_user_meta_data->>'name',''),now());
 return new;
end $$;
create trigger create_profile after insert on auth.users for each row execute function public.new_profile();

create function public.can(w uuid, p text) returns boolean language sql stable security definer set search_path=public as $$
 select auth.uid() is not null and (exists(select 1 from weddings where id=w and owner_id=auth.uid())
 or exists(select 1 from memberships m join role_permissions rp on rp.role=m.role
 where m.wedding_id=w and m.user_id=auth.uid() and rp.permission=p))
$$;
create function public.is_guest(w uuid) returns boolean language sql stable security definer set search_path=public as $$
 select auth.uid() is not null and (exists(select 1 from guests where wedding_id=w and user_id=auth.uid())
 or exists(select 1 from memberships where wedding_id=w and user_id=auth.uid())
 or exists(select 1 from weddings where id=w and owner_id=auth.uid()))
$$;
create function public.visible(w uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from weddings where id=w and not removed and (visibility='public' or is_guest(w)))
$$;
create function public.throttle(k text, lim integer) returns void language plpgsql security definer set search_path=public as $$
declare n integer;
begin
 insert into rate_limits values(k,now(),1) on conflict(key) do update
 set hits=case when rate_limits.window_start < now()-interval '1 minute' then 1 else rate_limits.hits+1 end,
 window_start=case when rate_limits.window_start < now()-interval '1 minute' then now() else rate_limits.window_start end
 returning hits into n;
 if n>lim then raise exception 'Too many requests; try again later'; end if;
end $$;
create function public.request_key() returns text language sql stable as $$
 select coalesce(auth.uid()::text, md5(coalesce(current_setting('request.headers',true)::json->>'x-forwarded-for','unknown')))
$$;
create function public.audit_action(w uuid,a text,d jsonb default '{}') returns void language sql security definer set search_path=public as $$
 insert into audit(wedding_id,actor,action,details) values(w,auth.uid(),a,d)
$$;
create function public.notify_user(u uuid,w uuid,t text) returns void language plpgsql security definer set search_path=public as $$
declare n uuid;
begin
 if u is null then return; end if;
 insert into notifications(user_id,wedding_id,template) values(u,w,t) returning id into n;
 insert into delivery_jobs(notification_id) values(n);
end $$;

-- All application tables deny access unless a policy explicitly permits it.
do $$ declare t text; begin
 foreach t in array array['profiles','weddings','join_codes','roles','role_permissions','memberships','invitations','programme','guests','access_requests','attendance','registrations','tasks','budget','payments','pledges','reports','admins','notifications','delivery_jobs','audit','queue_events','rate_limits'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 end loop;
end $$;
grant select on profiles,weddings,roles,role_permissions,memberships,invitations,programme,guests,access_requests,attendance,registrations,tasks,budget,payments,pledges,reports,notifications,audit,queue_events to authenticated;
grant select on weddings,programme to anon;
create policy profile_self on profiles for select using(id=auth.uid());
create policy wedding_read on weddings for select using(visible(id));
create policy role_read on roles for select using(auth.uid() is not null);
create policy permission_read on role_permissions for select using(auth.uid() is not null);
create policy member_read on memberships for select using(user_id=auth.uid() or can(wedding_id,'team'));
create policy invite_read on invitations for select using(can(wedding_id,'team') or lower(contact)=lower(auth.jwt()->>'email') or contact=auth.jwt()->>'phone');
create policy programme_read on programme for select using(visible(wedding_id) and (visibility='public' or is_guest(wedding_id)));
create policy guest_read on guests for select using(user_id=auth.uid() or can(wedding_id,'guests') or can(wedding_id,'attendance'));
create policy request_read on access_requests for select using(user_id=auth.uid() or can(wedding_id,'guests'));
create policy attendance_read on attendance for select using(can(wedding_id,'attendance'));
create policy registration_read on registrations for select using(user_id=auth.uid() or can(wedding_id,'queue'));
create policy task_read on tasks for select using(can(wedding_id,'checklist'));
create policy budget_read on budget for select using(can(wedding_id,'budget'));
create policy payment_read on payments for select using(can(wedding_id,'budget'));
create policy pledge_read on pledges for select using(can(wedding_id,'pledges'));
create policy report_read on reports for select using(exists(select 1 from admins where user_id=auth.uid()));
create policy notification_read on notifications for select using(user_id=auth.uid());
create policy audit_read on audit for select using(can(wedding_id,'wedding'));
create policy event_read on queue_events for select using(can(wedding_id,'queue') or can(wedding_id,'attendance'));
