create function public.registration_receipt(w uuid,r uuid,t text) returns jsonb language plpgsql security definer set search_path=public as $$
declare result registrations;
begin
 perform throttle('receipt:'||request_key(),30);
 select * into result from registrations where id=r and wedding_id=w;
 if not found or not coalesce((auth.uid() is not null and result.user_id=auth.uid()) or
 (t is not null and result.edit_hash=encode(extensions.digest(t,'sha256'),'hex')),false) then
 raise exception 'Invalid registration access'; end if;
 return to_jsonb(result)-'edit_hash';
end $$;
revoke execute on function public.registration_receipt(uuid,uuid,text) from public;
grant execute on function public.registration_receipt(uuid,uuid,text) to anon,authenticated;
create table public.feature_flags (
 name text primary key, enabled boolean not null default false
);
insert into public.feature_flags(name) values ('seating'),('vendors'),('timeline'),('rsvp'),('photos'),('song_playback'),('mobile_money'),('analytics'),('paid_plans');
alter table public.feature_flags enable row level security;
revoke all on public.feature_flags from anon,authenticated;
grant select on public.feature_flags to anon,authenticated;
create policy flags_read on public.feature_flags for select using(true);
