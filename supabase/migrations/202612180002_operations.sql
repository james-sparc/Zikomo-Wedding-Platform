alter table public.weddings add column procession_at timestamptz;
update public.weddings set procession_at=starts_at;
alter table public.weddings alter column procession_at set not null;

create function public.lookup_wedding(c text,ticket text default null) returns jsonb language plpgsql security definer set search_path=public as $$
declare w weddings;
begin
 perform throttle('lookup:'||request_key(),20);
 perform require_challenge(ticket,'lookup');
 select x.* into w from weddings x join join_codes j on j.wedding_id=x.id where j.code=upper(trim(c)) and not x.removed;
 if not found then return null; end if;
 return to_jsonb(w) || jsonb_build_object('owner_id',null);
end $$;
create function public.available_slots(w uuid,c text default '') returns jsonb language plpgsql security definer set search_path=public as $$
declare x weddings;
begin
 select * into x from weddings where id=w and not removed;
 if not found or not (visible(w) or exists(select 1 from join_codes where wedding_id=w and code=upper(trim(c)))) then raise exception 'Wedding unavailable'; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('slot',i,'time',x.procession_at+make_interval(mins=>i*5),
 'available',not exists(select 1 from registrations r where r.wedding_id=w and r.slot=i and r.status<>'cancelled')) order by i),'[]')
 from generate_series(0,x.max_slots-1) i);
end $$;
create function public.create_wedding(d jsonb) returns uuid language plpgsql security definer set search_path=public as $$
declare w uuid;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 perform throttle('create:'||auth.uid(),10);
 if length(trim(coalesce(d->>'venue','')))=0 or length(trim(coalesce(d->>'country','')))=0 or length(trim(coalesce(d->>'region','')))=0 then raise exception 'Venue, country and region required'; end if;
 perform now() at time zone (d->>'timezone');
 if nullif(d->>'cover_path','') is not null and not exists(select 1 from storage.objects where bucket_id='wedding-covers'
 and name=d->>'cover_path' and split_part(name,'/',1)=auth.uid()::text) then raise exception 'Invalid cover image'; end if;
 insert into weddings(owner_id,names,starts_at,venue,country,region,timezone,language,currency,cover_url,visibility,access_type,opens_at,closes_at,max_slots,song_approval,procession_at)
 values(auth.uid(),trim(d->>'names'),(d->>'starts_at')::timestamptz,trim(d->>'venue'),trim(d->>'country'),trim(d->>'region'),d->>'timezone',
 coalesce(d->>'language','en'),coalesce(d->>'currency','MWK'),nullif(d->>'cover_path',''),coalesce(d->>'visibility','private'),
 coalesce(d->>'access_type','open'),(d->>'opens_at')::timestamptz,(d->>'closes_at')::timestamptz,(d->>'max_slots')::integer,
 coalesce((d->>'song_approval')::boolean,true),(d->>'procession_at')::timestamptz) returning id into w;
 insert into join_codes(wedding_id) values(w);
 insert into memberships values(w,auth.uid(),'couple');
 perform audit_action(w,'wedding.created');
 return w;
end $$;
create function public.wedding_code(w uuid, regenerate boolean default false) returns text language plpgsql security definer set search_path=public as $$
declare c text;
begin
 if not can(w,'wedding') and not (not regenerate and can(w,'queue')) then raise exception 'Permission denied'; end if;
 if regenerate then update join_codes set code=upper(encode(extensions.gen_random_bytes(8),'hex')) where wedding_id=w; end if;
 select code into c from join_codes where wedding_id=w;
 return c;
end $$;
create function public.register_slot(w uuid,c text,d jsonb, rid uuid default null, token text default null, cancel boolean default false,ticket text default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare x weddings; r registrations; secret text; result uuid; s integer; linked uuid;
begin
 perform throttle('register:'||request_key(),30);
 if rid is null then perform require_challenge(ticket,'register'); end if;
 select * into x from weddings where id=w and not removed for update;
 if not found or not (x.visibility='public' or is_guest(w) or exists(select 1 from join_codes where wedding_id=w and code=upper(trim(c)))) then raise exception 'Wedding unavailable'; end if;
 if now()<x.opens_at or now()>x.closes_at then raise exception 'Registration is closed'; end if;
 if x.access_type='invite' and not (is_guest(w) or exists(select 1 from guests where wedding_id=w and
 (lower(contact)=lower(auth.jwt()->>'email') or contact=auth.jwt()->>'phone'))) then raise exception 'Invitation required'; end if;
 if rid is not null then
 select * into r from registrations where id=rid and wedding_id=w for update;
 if not found or not coalesce((auth.uid() is not null and r.user_id=auth.uid()) or
 (token is not null and r.edit_hash=encode(extensions.digest(token,'sha256'),'hex')),false) then raise exception 'Invalid registration access'; end if;
 if r.status not in ('queued','skipped') then raise exception 'Registration cannot be edited'; end if;
 if cancel then
 update registrations set status='cancelled' where id=rid;
 update weddings set revision=revision+1 where id=w;
 insert into queue_events(id,wedding_id,revision,action) select gen_random_uuid(),w,revision,'cancelled' from weddings where id=w;
 perform audit_action(w,'registration.cancelled'); return jsonb_build_object('id',rid);
 end if;
 end if;
 s:=(d->>'slot')::integer;
 if s is null or s<0 or s>=x.max_slots then raise exception 'Invalid slot'; end if;
 if length(trim(coalesce(d->>'name',''))) not between 1 and 80 or length(coalesce(d->>'song',''))>120 or length(coalesce(d->>'note',''))>240 or length(coalesce(d->>'song_link',''))>300 or not coalesce((d->>'consent')::boolean,false) then raise exception 'Invalid registration or consent'; end if;
 if coalesce(d->>'song_link','')<>'' and (d->>'song_link') !~ '^https?://' then raise exception 'Invalid song link'; end if;
 if exists(select 1 from registrations where wedding_id=w and slot=s and status<>'cancelled' and (rid is null or id<>rid)) then raise exception 'Slot already reserved'; end if;
 if rid is null then
 secret:=encode(extensions.gen_random_bytes(32),'hex');
 insert into registrations(wedding_id,user_id,edit_hash,name,kind,people,slot,song,song_link,note,song_approved,position)
 values(w,auth.uid(),encode(extensions.digest(secret,'sha256'),'hex'),trim(d->>'name'),d->>'kind',(d->>'people')::integer,s,
 coalesce(d->>'song',''),coalesce(d->>'song_link',''),coalesce(d->>'note',''),not x.song_approval,
 (select coalesce(max(position),-1)+1 from registrations where wedding_id=w)) returning id into result;
 update weddings set revision=revision+1 where id=w;
 insert into queue_events(id,wedding_id,revision,action) select gen_random_uuid(),w,revision,'registration' from weddings where id=w;
 perform notify_user(x.owner_id,w,'new_registration');
 for linked in select distinct user_id from memberships where wedding_id=w and role='mc' loop perform notify_user(linked,w,'new_registration'); end loop;
 else
 result:=rid;
 update registrations set name=trim(d->>'name'),kind=d->>'kind',people=(d->>'people')::integer,slot=s,song=coalesce(d->>'song',''),
 song_link=coalesce(d->>'song_link',''),note=coalesce(d->>'note',''),song_approved=not x.song_approval where id=rid;
 update weddings set revision=revision+1 where id=w;
 insert into queue_events(id,wedding_id,revision,action) select gen_random_uuid(),w,revision,'edited' from weddings where id=w;
 end if;
 return jsonb_build_object('id',result,'token',secret);
end $$;
create function public.queue_action(w uuid, event_id uuid, action text, d jsonb) returns bigint language plpgsql security definer set search_path=public as $$
declare rev bigint; target uuid; first_id uuid; other_id uuid; pos integer; other_pos integer; x weddings;
begin
 if not can(w,'queue') then raise exception 'Permission denied'; end if;
 select * into x from weddings where id=w for update;
 if exists(select 1 from queue_events where id=event_id and wedding_id=w) then return x.revision; end if;
 target:=nullif(d->>'id','')::uuid;
 select id into first_id from registrations where wedding_id=w and status in ('calling','queued') order by case when status='calling' then 0 else 1 end,position,id limit 1;
 if action='pause' then update weddings set paused=not paused where id=w;
 elsif action in ('done','skip','call') then
 if first_id is null then raise exception 'Queue is empty'; end if;
 if target is not null and target<>first_id then raise exception 'Queue changed on another device; review the current entry'; end if;
 if action='done' then update registrations set status='done' where id=first_id;
 elsif action='skip' then update registrations set status='skipped' where id=first_id;
 else
 if x.paused then raise exception 'Queue is paused'; end if;
 update registrations set status='calling' where id=first_id;
 end if;
 elsif action='approve' or action='song' then
 if not exists(select 1 from registrations where id=target and wedding_id=w) then raise exception 'Entry not found'; end if;
 if action='song' and (length(coalesce(d->>'song',''))>120 or (coalesce(d->>'song_link','')<>'' and d->>'song_link' !~ '^https?://')) then raise exception 'Invalid song'; end if;
 update registrations set song_approved=true,song=coalesce(d->>'song',song),song_link=coalesce(d->>'song_link',song_link) where id=target and wedding_id=w;
 elsif action='move' then
 select position into pos from registrations where id=target and wedding_id=w and status='queued';
 if not found then raise exception 'Entry not found'; end if;
 if d->>'direction'='up' then
 select id,position into other_id,other_pos from registrations where wedding_id=w and status='queued' and position<pos order by position desc limit 1;
 else select id,position into other_id,other_pos from registrations where wedding_id=w and status='queued' and position>pos order by position limit 1; end if;
 if other_id is not null then update registrations set position=case when id=target then other_pos else pos end where id in (target,other_id); end if;
 elsif action='restore' then
 update registrations set status='queued',position=(select coalesce(max(position),-1)+1 from registrations where wedding_id=w)
 where id=target and wedding_id=w and status='skipped';
 elsif action='walkin' then
 if length(trim(coalesce(d->>'name',''))) not between 1 and 80 then raise exception 'Name required'; end if;
 select min(i) into pos from generate_series(0,x.max_slots-1) i where not exists(select 1 from registrations r where r.wedding_id=w and r.slot=i and r.status<>'cancelled');
 if pos is null then raise exception 'No slots available'; end if;
 insert into registrations(id,wedding_id,edit_hash,name,kind,people,slot,song,song_approved,position)
 values(event_id,w,encode(extensions.gen_random_bytes(32),'hex'),trim(d->>'name'),'individual',1,pos,coalesce(d->>'song',''),true,
 (select coalesce(max(position),-1)+1 from registrations where wedding_id=w));
 else raise exception 'Unknown queue action'; end if;
 update weddings set revision=revision+1 where id=w returning revision into rev;
 insert into queue_events values(event_id,w,rev,action,now());
 perform audit_action(w,'queue.'||action,jsonb_strip_nulls(jsonb_build_object('id',target,'direction',d->>'direction')));
 select id into other_id from registrations where wedding_id=w and status='queued' order by position limit 1;
 if action in ('done','skip','call') then
 for target in select user_id from registrations where id=other_id and user_id is not null loop perform notify_user(target,w,'you_are_next'); end loop;
 end if;
 return rev;
end $$;
create function public.check_in(w uuid,g uuid, present boolean, stamp timestamptz, event_id uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not can(w,'attendance') then raise exception 'Permission denied'; end if;
 if not exists(select 1 from guests where id=g and wedding_id=w) then raise exception 'Guest not found'; end if;
 if exists(select 1 from queue_events where id=event_id) then return; end if;
 insert into attendance values(g,w,case when present then stamp end,auth.uid(),stamp)
 on conflict(guest_id) do update set checked_at=excluded.checked_at,checked_by=excluded.checked_by,updated_at=excluded.updated_at
 where attendance.updated_at<=excluded.updated_at;
 update guests set status=case when present then 'attended' else 'confirmed' end where id=g
 and exists(select 1 from attendance where guest_id=g and updated_at=stamp);
 insert into queue_events values(event_id,w,0,'attendance',now());
 perform audit_action(w,'attendance',jsonb_build_object('guest',g,'present',present));
end $$;
