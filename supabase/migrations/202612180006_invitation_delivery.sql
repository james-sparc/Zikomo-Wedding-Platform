create table public.invitation_deliveries (
 invitation_id uuid primary key references public.invitations on delete cascade,
 attempts integer not null default 0, next_attempt timestamptz not null default now(),
 lease_until timestamptz, delivered_at timestamptz, last_error text
);
alter table public.invitation_deliveries enable row level security;
revoke all on public.invitation_deliveries from anon,authenticated;
create function public.queue_invitation_delivery() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.status='pending' and not exists(select 1 from auth.users where lower(email)=lower(new.contact) or phone=new.contact) then
 insert into invitation_deliveries(invitation_id) values(new.id) on conflict do nothing;
 end if;
 return new;
end $$;
create trigger invitation_delivery after insert or update on public.invitations
 for each row execute function public.queue_invitation_delivery();
create function public.claim_invitations() returns jsonb language plpgsql security definer set search_path=public as $$
declare result jsonb;
begin
 with picked as (
 select invitation_id from invitation_deliveries where delivered_at is null and attempts<10 and next_attempt<=now()
 and (lease_until is null or lease_until<now()) order by next_attempt for update skip locked limit 50
 ), claimed as (
 update invitation_deliveries d set attempts=attempts+1,lease_until=now()+interval '5 minutes'
 from picked where d.invitation_id=picked.invitation_id returning d.*
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',c.invitation_id,'contact',i.contact,'language',w.language)),
 '[]') into result from claimed c join invitations i on i.id=c.invitation_id join weddings w on w.id=i.wedding_id
 where i.status='pending';
 return result;
end $$;
create function public.finish_invitation(i uuid,failure text) returns void language sql security definer set search_path=public as $$
 update invitation_deliveries set lease_until=null,last_error=failure,delivered_at=case when failure is null then now() end,
 next_attempt=now()+make_interval(secs=>least(3600,30*power(2,least(attempts,7))::integer)) where invitation_id=i
$$;
revoke execute on function public.queue_invitation_delivery(),public.claim_invitations(),public.finish_invitation(uuid,text) from public,anon,authenticated;
grant execute on function public.claim_invitations(),public.finish_invitation(uuid,text) to service_role;
