alter table public.weddings add column kind text not null default 'wedding'
 check(kind in ('wedding','event'));

create table public.event_rooms (
 id uuid primary key default gen_random_uuid(),
 wedding_id uuid not null references public.weddings on delete cascade,
 name text not null check(length(trim(name)) between 1 and 120),
 active boolean not null default true,
 token text not null unique default encode(extensions.gen_random_bytes(16),'hex'),
 unique(wedding_id,name)
);
create table public.room_attendance (
 room_id uuid not null references public.event_rooms on delete cascade,
 guest_id uuid not null references public.guests on delete cascade,
 wedding_id uuid not null references public.weddings on delete cascade,
 checked_at timestamptz not null default now(),
 checked_by uuid references public.profiles on delete set null,
 method text not null check(method in ('staff','self')),
 primary key(room_id,guest_id)
);
alter table public.event_rooms enable row level security;
alter table public.room_attendance enable row level security;
revoke all on public.event_rooms,public.room_attendance from anon,authenticated;
-- Room tokens are disclosed only through the permission-checked room list.
grant select on public.room_attendance to authenticated;
create policy room_attendance_read on public.room_attendance for select
 using(can(wedding_id,'attendance') or exists(select 1 from guests g where g.id=guest_id and g.user_id=auth.uid()));

create function public.create_event(d jsonb) returns uuid
language plpgsql security definer set search_path=public as $$
declare w uuid;
begin
 w:=create_wedding(d || jsonb_build_object(
  'opens_at',now(), 'closes_at',(d->>'starts_at')::timestamptz+interval '1 day',
  'procession_at',d->>'starts_at','max_slots',1,'song_approval',false));
 update weddings set kind='event' where id=w;
 perform audit_action(w,'event.created');
 return w;
end $$;

create function public.room_list(w uuid) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare staff boolean:=can(w,'attendance');
begin
 if not (staff or is_guest(w)) then raise exception 'Permission denied'; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object(
  'id',r.id,'name',r.name,'active',r.active,
  'token',case when staff then r.token end,
  'count',case when staff then (select count(*) from room_attendance a where a.room_id=r.id) end
 ) order by r.name),'[]') from event_rooms r where r.wedding_id=w and (staff or r.active));
end $$;

create function public.room_manage(w uuid, room_name text, room_id uuid default null, enabled boolean default true)
returns uuid language plpgsql security definer set search_path=public as $$
declare result uuid;
begin
 if not can(w,'wedding') then raise exception 'Permission denied'; end if;
 if length(trim(coalesce(room_name,''))) not between 1 and 120 then raise exception 'Room name required'; end if;
 if room_id is null then
  insert into event_rooms(wedding_id,name,active) values(w,trim(room_name),enabled) returning id into result;
 else
  update event_rooms set name=trim(room_name),active=enabled where id=room_id and wedding_id=w returning id into result;
  if result is null then raise exception 'Room not found'; end if;
 end if;
 perform audit_action(w,'room.manage',jsonb_build_object('room',result));
 return result;
end $$;

create function public.room_info(room_token text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare r event_rooms;
begin
 perform throttle('room-info:'||request_key(),60);
 select * into r from event_rooms where token=lower(trim(room_token)) and active;
 if not found or not exists(select 1 from weddings where id=r.wedding_id and not removed) then
  raise exception 'Room unavailable';
 end if;
 return jsonb_build_object('room',r.name,'wedding_id',r.wedding_id,
  'event',(select names from weddings where id=r.wedding_id));
end $$;

-- Internal helper. Only the checked entry points below may call it.
create function public.record_room_entry(r event_rooms,g guests,method_name text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare inserted integer; ts timestamptz:=now();
begin
 if not r.active or g.wedding_id<>r.wedding_id then raise exception 'Invalid room or guest'; end if;
 insert into room_attendance(room_id,guest_id,wedding_id,checked_at,checked_by,method)
 values(r.id,g.id,r.wedding_id,ts,auth.uid(),method_name)
 on conflict(room_id,guest_id) do nothing;
 get diagnostics inserted=row_count;
 if inserted>0 then
  insert into attendance(guest_id,wedding_id,checked_at,checked_by,updated_at)
  values(g.id,r.wedding_id,ts,auth.uid(),ts)
  on conflict(guest_id) do update set checked_at=excluded.checked_at,checked_by=excluded.checked_by,
  updated_at=excluded.updated_at where attendance.checked_at is null;
  update guests set status='attended' where id=g.id;
  insert into queue_events values(gen_random_uuid(),r.wedding_id,0,'attendance',now());
  perform audit_action(r.wedding_id,'room.check_in',jsonb_build_object('room',r.id,'guest',g.id,'method',method_name));
 end if;
 return jsonb_build_object('name',g.name,'room',r.name,'already_present',inserted=0);
end $$;

create function public.room_staff_check_in(w uuid, room_id uuid, guest_token uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
declare r event_rooms; g guests;
begin
 if not can(w,'attendance') then raise exception 'Permission denied'; end if;
 select * into r from event_rooms where id=room_id and wedding_id=w and active;
 select * into g from guests where qr_token=guest_token and wedding_id=w;
 if r.id is null or g.id is null then raise exception 'Invalid room or guest QR'; end if;
 return record_room_entry(r,g,'staff');
end $$;

create function public.room_self_check_in(room_token text, guest_token uuid default null) returns jsonb
language plpgsql security definer set search_path=public as $$
declare r event_rooms; g guests;
begin
 perform throttle('room-self:'||request_key(),60);
 select * into r from event_rooms where token=lower(trim(room_token)) and active;
 if r.id is null or not exists(select 1 from weddings where id=r.wedding_id and not removed) then
  raise exception 'Room unavailable';
 end if;
 if guest_token is not null then
  select * into g from guests where wedding_id=r.wedding_id and qr_token=guest_token
   and (user_id is null or user_id=auth.uid());
 elsif auth.uid() is not null then
  select * into g from guests where wedding_id=r.wedding_id and user_id=auth.uid() limit 1;
 end if;
 if g.id is null then raise exception 'Register for this event first'; end if;
 return record_room_entry(r,g,'self');
end $$;

create function public.register_event_guest(c text, guest_name text, ticket text default null) returns jsonb
language plpgsql security definer set search_path=public as $$
declare w weddings; g guests;
begin
 perform throttle('event-register:'||request_key(),30);
 perform require_challenge(ticket,'register');
 select x.* into w from weddings x join join_codes j on j.wedding_id=x.id
 where (j.code=upper(trim(c)) or (x.visibility='public' and x.id::text=lower(trim(c))))
 and x.kind='event' and not x.removed and x.access_type='open';
 if w.id is null then raise exception 'Event unavailable'; end if;
 if length(trim(coalesce(guest_name,''))) not between 1 and 120 then raise exception 'Guest name required'; end if;
 insert into guests(wedding_id,name,status) values(w.id,trim(guest_name),'confirmed') returning * into g;
 return jsonb_build_object('guest_token',g.qr_token,'wedding_id',w.id,'name',g.name);
end $$;

revoke all on function public.record_room_entry(public.event_rooms,public.guests,text) from public,anon,authenticated;
revoke all on function public.create_event(jsonb),public.room_list(uuid),public.room_manage(uuid,text,uuid,boolean),
 public.room_info(text),public.room_staff_check_in(uuid,uuid,uuid),public.room_self_check_in(text,uuid),
 public.register_event_guest(text,text,text) from public;
grant execute on function public.create_event(jsonb),public.room_list(uuid),public.room_manage(uuid,text,uuid,boolean),
 public.room_staff_check_in(uuid,uuid,uuid) to authenticated;
grant execute on function public.room_info(text),public.room_self_check_in(text,uuid),
 public.register_event_guest(text,text,text) to anon,authenticated;
