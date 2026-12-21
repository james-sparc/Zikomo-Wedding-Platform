alter table public.weddings add column event_type text;
update public.weddings set event_type=case when kind='wedding' then 'wedding' else 'other' end;
alter table public.weddings alter column event_type set default 'wedding';
alter table public.weddings alter column event_type set not null;
alter table public.weddings add constraint weddings_event_type_check check (event_type in
 ('wedding','conference','meeting','workshop','birthday','festival','corporate','community','religious','other'));

create or replace function public.create_event(d jsonb) returns uuid
language plpgsql security definer set search_path=public as $$
declare w uuid; category text:=lower(coalesce(nullif(trim(d->>'event_type'),''),'other'));
begin
 if category not in ('wedding','conference','meeting','workshop','birthday','festival','corporate','community','religious','other') then
  raise exception 'Invalid event type';
 end if;
 w:=create_wedding(d || jsonb_build_object(
  'opens_at',now(), 'closes_at',(d->>'starts_at')::timestamptz+interval '1 day',
  'procession_at',d->>'starts_at','max_slots',case when category='wedding' then 30 else 1 end,
  'song_approval',category='wedding'));
 update weddings set kind=case when category='wedding' then 'wedding' else 'event' end,event_type=category where id=w;
 if category='wedding' then
  perform audit_action(w,'wedding.type_selected');
 else
  -- The shared creation routine emits a wedding action before the kind is set.
  update audit set action='event.created' where wedding_id=w and source='action' and action='wedding.created';
 end if;
 return w;
end $$;
-- Preserve the existing authenticated-only API grant.
revoke all on function public.create_event(jsonb) from public,anon;
grant execute on function public.create_event(jsonb) to authenticated;
