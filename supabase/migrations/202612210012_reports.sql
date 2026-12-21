-- Existing guest creation times are unknown. New registrations receive a timestamp.
alter table public.guests add column created_at timestamptz;
alter table public.guests alter column created_at set default now();

create function public.report_data(w uuid, days integer, platform boolean) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare summary jsonb; series jsonb; cutoff timestamptz; bucket text;
begin
 if days is null or days not in (7,30,0) then raise exception 'Invalid report period'; end if;
 cutoff:=case when days=0 then '-infinity'::timestamptz else date_trunc('day',now())-make_interval(days=>days-1) end;
 bucket:=case when days=0 then 'month' else 'day' end;
 if platform then
  select jsonb_build_object('events',count(*),'organisers',count(distinct owner_id),
   'upcoming',count(*) filter(where starts_at>=now()),'past',count(*) filter(where starts_at<now()),
   'guests',(select count(*) from guests g join weddings x on x.id=g.wedding_id where not x.removed))
   into summary from weddings where not removed;
 else
  select jsonb_build_object('events',1,'organisers',0,
   'rooms',(select count(*) from event_rooms where wedding_id=w and active),
   'guests',(select count(*) from guests where wedding_id=w),
   'arrivals',(select count(*) from attendance where wedding_id=w and checked_at is not null),
   'processions',(select count(*) from registrations where wedding_id=w and status<>'cancelled')) into summary;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('date',b::date,'primary',p,'secondary',s) order by b),'[]') into series
 from (
  select date_trunc(bucket,stamp) b,sum(p)::int p,sum(s)::int s from (
   select created_at stamp,1 p,0 s from weddings where platform and not removed and created_at>=cutoff
   union all select g.created_at,case when platform then 0 else 1 end,case when platform then 1 else 0 end
    from guests g join weddings x on x.id=g.wedding_id where not x.removed and (platform or g.wedding_id=w) and g.created_at>=cutoff
   union all select checked_at,0,1 from attendance where not platform and wedding_id=w and checked_at>=cutoff
  ) entries group by 1
 ) buckets;
 return jsonb_build_object('summary',summary,'series',series);
end $$;

create function public.workspace_report(w uuid, days integer default 7) returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
 if not can(w,'wedding') then raise exception 'Permission denied'; end if;
 return report_data(w,days,false);
end $$;
create function public.platform_report(days integer default 7) returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
 if not is_admin() then raise exception 'Permission denied'; end if;
 return report_data(null,days,true);
end $$;
revoke all on function public.report_data(uuid,integer,boolean),public.workspace_report(uuid,integer),public.platform_report(integer) from public,anon,authenticated;
grant execute on function public.workspace_report(uuid,integer),public.platform_report(integer) to authenticated;
