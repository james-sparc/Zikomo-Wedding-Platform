revoke select on public.registrations from authenticated;
grant select(id,wedding_id,user_id,name,kind,people,slot,song,song_link,note,song_approved,status,position,consent_at,created_at)
 on public.registrations to authenticated;
alter table public.notifications add column dedupe_key text unique;
alter table public.delivery_jobs add column lease_until timestamptz;
alter table public.delivery_jobs add column delivered_channels text[] not null default '{}';
alter table public.delivery_jobs add column last_error text;
alter table public.weddings add column retention_days integer not null default 90 check(retention_days between 1 and 3650);
alter table public.profiles add column analytics_consent boolean not null default false;
create function public.set_analytics_consent(consent boolean) returns void language sql security definer set search_path=public as $$
 update profiles set analytics_consent=consent where id=auth.uid()
$$;
revoke execute on function public.set_analytics_consent(boolean) from public,anon;
grant execute on function public.set_analytics_consent(boolean) to authenticated;
create function public.health() returns jsonb language sql stable as $$ select jsonb_build_object('status','ok','time',now()) $$;
revoke execute on function public.health() from public;
grant execute on function public.health() to anon,authenticated;
create table public.push_devices (
 user_id uuid not null references public.profiles on delete cascade, token text primary key, updated_at timestamptz not null default now()
);
alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon,authenticated;
create function public.register_push(t text) returns void language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null or t !~ '^(Expo|Exponent)PushToken\\[[A-Za-z0-9_-]+\\]$' then raise exception 'Invalid push token'; end if;
 insert into push_devices(user_id,token) values(auth.uid(),t) on conflict(token) do update set user_id=excluded.user_id,updated_at=now();
end $$;
create function public.remove_push(t text) returns void language sql security definer set search_path=public as $$
 delete from push_devices where user_id=auth.uid() and token=t
$$;
create function public.schedule_reminders() returns void language plpgsql security definer set search_path=public as $$
declare r record; n uuid;
begin
 for r in select a.id,a.user_id,a.wedding_id from registrations a join weddings w on w.id=a.wedding_id
 where a.user_id is not null and a.status='queued' and not w.removed
 and w.procession_at+make_interval(mins=>a.slot*5) between now() and now()+interval '15 minutes'
 loop
 insert into notifications(user_id,wedding_id,template,dedupe_key) values(r.user_id,r.wedding_id,'slot_reminder','slot:'||r.id)
 on conflict(dedupe_key) do nothing returning id into n;
 if n is not null then insert into delivery_jobs(notification_id) values(n); end if;
 end loop;
end $$;
create function public.claim_deliveries() returns jsonb language plpgsql security definer set search_path=public as $$
declare result jsonb;
begin
 with picked as (
 select id from delivery_jobs where delivered_at is null and attempts<10 and next_attempt<=now()
 and (lease_until is null or lease_until<now()) order by next_attempt for update skip locked limit 50
 ), claimed as (
 update delivery_jobs j set lease_until=now()+interval '5 minutes',attempts=attempts+1 from picked
 where j.id=picked.id returning j.*
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',j.id,'attempts',j.attempts,'channels',j.delivered_channels,
 'template',n.template,'language',p.language,'preferences',p.notifications,'email',u.email,'phone',u.phone,
 'tokens',(select coalesce(jsonb_agg(t.token),'[]') from push_devices t where t.user_id=p.id))), '[]') into result
 from claimed j join notifications n on n.id=j.notification_id join profiles p on p.id=n.user_id join auth.users u on u.id=p.id;
 return result;
end $$;
create function public.finish_delivery(i uuid, channels text[], failure text) returns void language sql security definer set search_path=public as $$
 update delivery_jobs set delivered_channels=channels,lease_until=null,last_error=failure,
 delivered_at=case when failure is null then now() end,
 next_attempt=now()+make_interval(secs=>least(3600,30*power(2,least(attempts,7))::integer)) where id=i
$$;
create function public.purge_guest_data() returns void language plpgsql security definer set search_path=public as $$
declare w record;
begin
 for w in select id from weddings where starts_at+make_interval(days=>retention_days)<now() loop
 delete from registrations where wedding_id=w.id;
 delete from guests where wedding_id=w.id;
 delete from access_requests where wedding_id=w.id;
 delete from invitations where wedding_id=w.id;
 end loop;
end $$;
revoke execute on function public.register_push(text),public.remove_push(text),public.schedule_reminders(),
 public.claim_deliveries(),public.finish_delivery(uuid,text[],text),public.purge_guest_data() from public,anon,authenticated;
grant execute on function public.register_push(text),public.remove_push(text) to authenticated;
grant execute on function public.schedule_reminders(),public.claim_deliveries(),public.finish_delivery(uuid,text[],text),
 public.purge_guest_data() to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('wedding-covers','wedding-covers',true,5242880,array['image/jpeg','image/png','image/webp'])
 on conflict(id) do nothing;
