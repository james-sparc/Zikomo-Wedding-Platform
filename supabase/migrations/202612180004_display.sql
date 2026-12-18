create function public.projector(c text) returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('names',w.names,'paused',w.paused,'current',
 (select r.name from registrations r where r.wedding_id=w.id and r.status in ('calling','queued')
 order by case when r.status='calling' then 0 else 1 end,r.position,r.id limit 1))
 from weddings w join join_codes j on j.wedding_id=w.id where j.code=upper(trim(c)) and not w.removed
$$;
grant execute on function public.projector(text) to anon,authenticated;
revoke execute on function public.projector(text) from public;
create function public.song_duplicate(w uuid,c text,s text) returns boolean language sql stable security definer set search_path=public as $$
 select length(trim(s))>0 and (visible(w) or exists(select 1 from join_codes where wedding_id=w and code=upper(trim(c))))
 and exists(select 1 from registrations where wedding_id=w and lower(trim(song))=lower(trim(s)) and status<>'cancelled')
$$;
revoke execute on function public.song_duplicate(uuid,text,text) from public;
grant execute on function public.song_duplicate(uuid,text,text) to anon,authenticated;
