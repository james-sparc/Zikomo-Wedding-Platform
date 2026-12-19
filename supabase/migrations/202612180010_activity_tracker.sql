-- Workspace activity is retained with the workspace and is visible to its owners.
alter table public.audit add column source text not null default 'action'
 check (source in ('action','record'));
create index audit_workspace_page on public.audit(wedding_id,created_at desc,id desc);
create index audit_platform_page on public.audit(created_at desc,id desc);

-- Record only identifiers and field names. Never copy row contents, QR tokens,
-- contact details, song links, payment amounts or free text into the log.
create function public.track_workspace_record() returns trigger
language plpgsql security definer set search_path=public as $$
declare before_row jsonb:='{}'; after_row jsonb:='{}'; row_data jsonb;
 w uuid; entity uuid; fields text[]; changed text[]; key text; verb text;
begin
 if tg_op<>'INSERT' then before_row:=to_jsonb(old); end if;
 if tg_op<>'DELETE' then after_row:=to_jsonb(new); end if;
 row_data:=case when tg_op='DELETE' then before_row else after_row end;
 w:=case when tg_table_name='weddings' then (row_data->>'id')::uuid
         when tg_table_name='delivery_jobs' then (select wedding_id from notifications where id=(row_data->>'notification_id')::uuid)
         else (row_data->>'wedding_id')::uuid end;
 -- Cascading workspace deletion must not recreate a dangling audit row.
 if w is null or not exists(select 1 from weddings where id=w) then return null; end if;
 fields:=case tg_table_name
 when 'weddings' then array['names','starts_at','venue','country','region','timezone','visibility','access_type','kind','paused','song_approval','removed','opens_at','closes_at','retention_days','currency']
 when 'guests' then array['name','contact','status','user_id','plus_ones','table_number']
 when 'registrations' then array['name','kind','people','slot','song','song_link','note','song_approved','status','position']
 when 'attendance' then array['checked_at','checked_by']
 when 'room_attendance' then array['checked_at','method']
 when 'event_rooms' then array['name','active']
 when 'memberships' then array['role']
 when 'invitations' then array['role','status','contact']
 when 'access_requests' then array['status']
 when 'programme' then array['title','starts_at','notes','position','visibility']
 when 'tasks' then array['title','done','due_at']
 when 'budget' then array['title','planned']
 when 'payments' then array['amount','paid_at']
 when 'pledges' then array['name','pledged','received']
 when 'notifications' then array['read_at']
 when 'delivery_jobs' then array['attempts','next_attempt','delivered_at']
 when 'reports' then array['status'] end;
 if tg_op='UPDATE' then
  select array_agg(f order by f) into changed from unnest(fields) f
   where before_row->f is distinct from after_row->f;
  if changed is null then return null; end if;
 else changed:=null; end if;
 key:=coalesce(row_data->>'id',row_data->>'guest_id',row_data->>'user_id');
 if key is not null then entity:=key::uuid; end if;
 verb:=case tg_op when 'INSERT' then 'created' when 'UPDATE' then 'updated' else 'deleted' end;
 insert into audit(wedding_id,actor,action,details,source) values(w,auth.uid(),
  tg_table_name||'.'||verb,jsonb_strip_nulls(jsonb_build_object('id',entity,'fields',changed,
   'room',case when tg_table_name='room_attendance' then row_data->>'room_id' end)), 'record');
 return null;
end $$;

do $$ declare t text; begin
 foreach t in array array['weddings','guests','registrations','attendance','room_attendance',
  'event_rooms','memberships','invitations','access_requests','programme','tasks','budget','payments','pledges','reports',
  'notifications','delivery_jobs'] loop
  execute format('create trigger workspace_activity after insert or update or delete on public.%I for each row execute function public.track_workspace_record()',t);
 end loop;
end $$;
revoke all on function public.track_workspace_record() from public,anon,authenticated;

-- Keyset pagination keeps equal timestamps stable and avoids skipping new events.
create function public.workspace_activity(w uuid, source_filter text default null,
 action_search text default null, before_time timestamptz default null, before_id uuid default null)
returns table(id uuid, actor uuid, action text, details jsonb, source text, created_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if not can(w,'wedding') then raise exception 'Permission denied'; end if;
 if source_filter is not null and source_filter not in ('action','record') then raise exception 'Invalid source'; end if;
 if (before_time is null)<>(before_id is null) then raise exception 'Invalid cursor'; end if;
 return query select a.id,a.actor,a.action,a.details,a.source,a.created_at from audit a
 where a.wedding_id=w and (source_filter is null or a.source=source_filter)
 and (action_search is null or position(lower(left(action_search,100)) in lower(a.action))>0)
 and (before_time is null or (a.created_at,a.id)<(before_time,before_id))
 order by a.created_at desc,a.id desc limit 50;
end $$;
revoke all on function public.workspace_activity(uuid,text,text,timestamptz,uuid) from public,anon;
grant execute on function public.workspace_activity(uuid,text,text,timestamptz,uuid) to authenticated;

-- Platform administrators can inspect activity metadata across workspaces.
-- Actor IDs and record details stay in the workspace owner view.
create function public.platform_activity(source_filter text default null,
 action_search text default null, before_time timestamptz default null, before_id uuid default null)
returns table(id uuid, wedding_id uuid, action text, source text, created_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if not is_admin() then raise exception 'Permission denied'; end if;
 if source_filter is not null and source_filter not in ('action','record') then raise exception 'Invalid source'; end if;
 if (before_time is null)<>(before_id is null) then raise exception 'Invalid cursor'; end if;
 return query select a.id,a.wedding_id,a.action,a.source,a.created_at from audit a
 where (source_filter is null or a.source=source_filter)
 and (action_search is null or position(lower(left(action_search,100)) in lower(a.action))>0)
 and (before_time is null or (a.created_at,a.id)<(before_time,before_id))
 order by a.created_at desc,a.id desc limit 50;
end $$;
revoke all on function public.platform_activity(text,text,timestamptz,uuid) from public,anon;
grant execute on function public.platform_activity(text,text,timestamptz,uuid) to authenticated;

-- Match the existing guest retention window. Remove audit identifiers after
-- the purge, including records generated by the purge itself.
create or replace function public.purge_guest_data() returns void
language plpgsql security definer set search_path=public as $$
declare w record;
begin
 for w in select id from weddings where starts_at+make_interval(days=>retention_days)<now() loop
  delete from registrations where wedding_id=w.id;
  delete from guests where wedding_id=w.id;
  delete from access_requests where wedding_id=w.id;
  delete from invitations where wedding_id=w.id;
  delete from audit where wedding_id=w.id;
 end loop;
end $$;
