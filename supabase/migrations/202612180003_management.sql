create function public.join_wedding(c text) returns jsonb language plpgsql security definer set search_path=public as $$
declare x weddings; g uuid; u uuid:=auth.uid(); v_contact text;
begin
 if u is null then raise exception 'Sign in required'; end if;
 perform throttle('join:'||request_key(),20);
 select w.* into x from weddings w join join_codes j on j.wedding_id=w.id where j.code=upper(trim(c)) and not w.removed;
 if not found then raise exception 'Wedding not found'; end if;
 v_contact:=lower(coalesce(auth.jwt()->>'email',''));
 if not is_guest(x.id) then
 update guests set user_id=u where wedding_id=x.id and
 (lower(guests.contact)=v_contact or guests.contact=auth.jwt()->>'phone') and user_id is null returning id into g;
 if g is null and x.access_type='open' then
 insert into guests(wedding_id,user_id,name,status) select x.id,u,coalesce(nullif(name,''),'Guest'),'confirmed' from profiles where id=u;
 elsif g is null then
 insert into access_requests(wedding_id,user_id) values(x.id,u) on conflict(wedding_id,user_id) do update set status=case when access_requests.status='rejected' then 'pending' else access_requests.status end;
 perform notify_user(x.owner_id,x.id,'access_request');
 return jsonb_build_object('id',x.id,'access','pending');
 end if;
 end if;
 return jsonb_build_object('id',x.id,'access','granted');
end $$;
create function public.wedding_view(w uuid,c text default '') returns jsonb language plpgsql stable security definer set search_path=public as $$
declare x weddings; items jsonb;
begin
 select * into x from weddings where id=w and not removed;
 if not found or not (visible(w) or exists(select 1 from join_codes where wedding_id=w and code=upper(trim(c)))) then raise exception 'Wedding unavailable'; end if;
 select coalesce(jsonb_agg(to_jsonb(p) order by position),'[]') into items from programme p
 where wedding_id=w and (visibility='public' or is_guest(w));
 return jsonb_build_object('wedding',to_jsonb(x),'programme',items,'member',is_guest(w));
end $$;
create function public.join_public(w uuid) returns jsonb language plpgsql security definer set search_path=public as $$
declare c text;
begin
 if not exists(select 1 from weddings where id=w and visibility='public' and not removed) then raise exception 'Wedding unavailable'; end if;
 select code into c from join_codes where wedding_id=w;
 return join_wedding(c);
end $$;
create function public.manage(w uuid,action text,d jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare ident uuid:=nullif(d->>'id','')::uuid; result uuid; p text; item jsonb; u uuid; n integer;
begin
 p:=case
 when action in ('wedding.update') then 'wedding'
 when action in ('invite','role.remove','role.change','invite.cancel') then 'team'
 when action in ('guest.add','guest.update','guest.remove','request.approve','request.reject') then 'guests'
 when action in ('programme.save','programme.remove') then 'programme'
 when action in ('task.save','task.remove') then 'checklist'
 when action in ('budget.save','budget.remove','payment.add') then 'budget'
 when action in ('pledge.save','pledge.remove') then 'pledges' end;
 if p is null or not can(w,p) then raise exception 'Permission denied'; end if;
 if action='wedding.update' then
 update weddings set visibility=coalesce(d->>'visibility',visibility),access_type=coalesce(d->>'access_type',access_type),
 names=coalesce(nullif(trim(d->>'names'),''),names),song_approval=coalesce((d->>'song_approval')::boolean,song_approval),
 retention_days=coalesce((d->>'retention_days')::integer,retention_days),
 opens_at=coalesce((d->>'opens_at')::timestamptz,opens_at),closes_at=coalesce((d->>'closes_at')::timestamptz,closes_at)
 where id=w;
 elsif action='invite' then
 perform throttle('invite:'||request_key(),30);
 perform require_challenge(d->>'ticket','invite');
 if d->>'role'='couple' or not exists(select 1 from roles where name=d->>'role') or length(trim(coalesce(d->>'contact','')))<3 then raise exception 'Invalid invitation'; end if;
 insert into invitations(wedding_id,contact,role) values(w,lower(trim(d->>'contact')),d->>'role')
 on conflict(wedding_id,contact,role) do update set status='pending' returning id into result;
 select id into u from auth.users where lower(email)=lower(trim(d->>'contact')) or phone=trim(d->>'contact') limit 1;
 perform notify_user(u,w,'role_invitation');
 elsif action='role.remove' then
 delete from memberships where wedding_id=w and user_id=ident and role<>'couple' and (d->>'role' is null or role=d->>'role');
 elsif action='role.change' then
 if not exists(select 1 from roles where name=d->>'role' and name<>'couple') then raise exception 'Invalid role'; end if;
 delete from memberships where wedding_id=w and user_id=ident and role=d->>'old_role' and role<>'couple';
 insert into memberships values(w,ident,d->>'role') on conflict do nothing;
 elsif action='invite.cancel' then delete from invitations where id=ident and wedding_id=w and status='pending';
 elsif action in ('guest.add','guest.update') then
 for item in select value from jsonb_array_elements(coalesce(d->'items',jsonb_build_array(d))) loop
 if length(trim(coalesce(item->>'name',''))) not between 1 and 120 then raise exception 'Guest name required'; end if;
 if action='guest.add' then
 insert into guests(wedding_id,name,contact,status,plus_ones,table_number)
 values(w,trim(item->>'name'),nullif(lower(trim(item->>'contact')),''),coalesce(item->>'status','invited'),coalesce((item->>'plus_ones')::integer,0),item->>'table_number') returning id into result;
 else
 update guests set name=trim(item->>'name'),contact=nullif(lower(trim(item->>'contact')),''),status=coalesce(item->>'status',status),
 plus_ones=coalesce((item->>'plus_ones')::integer,plus_ones),table_number=item->>'table_number' where id=ident and wedding_id=w;
 end if;
 end loop;
 elsif action='guest.remove' then delete from guests where id=ident and wedding_id=w;
 elsif action in ('request.approve','request.reject') then
 select user_id into u from access_requests where id=ident and wedding_id=w for update;
 if u is null then raise exception 'Request not found'; end if;
 update access_requests set status=case when action='request.approve' then 'approved' else 'rejected' end where id=ident;
 if action='request.approve' then
 insert into guests(wedding_id,user_id,name,status) select w,u,coalesce(nullif(name,''),'Guest'),'confirmed' from profiles where id=u
 and not exists(select 1 from guests where wedding_id=w and user_id=u);
 end if;
 perform notify_user(u,w,case when action='request.approve' then 'access_approved' else 'access_rejected' end);
 elsif action='programme.save' then
 if length(trim(coalesce(d->>'title','')))=0 then raise exception 'Title required'; end if;
 if ident is null then insert into programme(wedding_id,title,starts_at,notes,position,visibility)
 values(w,d->>'title',(d->>'starts_at')::timestamptz,coalesce(d->>'notes',''),coalesce((d->>'position')::integer,0),coalesce(d->>'visibility','public')) returning id into result;
 else update programme set title=d->>'title',starts_at=(d->>'starts_at')::timestamptz,notes=coalesce(d->>'notes',''),
 position=coalesce((d->>'position')::integer,0),visibility=coalesce(d->>'visibility','public') where id=ident and wedding_id=w; end if;
 elsif action='programme.remove' then delete from programme where id=ident and wedding_id=w;
 elsif action='task.save' then
 if ident is null then insert into tasks(wedding_id,title,done,due_at) values(w,d->>'title',coalesce((d->>'done')::boolean,false),(d->>'due_at')::timestamptz) returning id into result;
 else update tasks set title=coalesce(d->>'title',title),done=coalesce((d->>'done')::boolean,done),due_at=coalesce((d->>'due_at')::timestamptz,due_at) where id=ident and wedding_id=w; end if;
 elsif action='task.remove' then delete from tasks where id=ident and wedding_id=w;
 elsif action='budget.save' then
 if ident is null then insert into budget(wedding_id,title,planned) values(w,d->>'title',(d->>'planned')::numeric) returning id into result;
 else update budget set title=d->>'title',planned=(d->>'planned')::numeric where id=ident and wedding_id=w; end if;
 elsif action='budget.remove' then delete from budget where id=ident and wedding_id=w;
 elsif action='payment.add' then
 if not exists(select 1 from budget where id=ident and wedding_id=w) then raise exception 'Budget item not found'; end if;
 insert into payments(wedding_id,budget_id,amount) values(w,ident,(d->>'amount')::numeric) returning id into result;
 elsif action='pledge.save' then
 if ident is null then insert into pledges(wedding_id,name,pledged,received) values(w,d->>'name',(d->>'pledged')::numeric,coalesce((d->>'received')::numeric,0)) returning id into result;
 else update pledges set name=d->>'name',pledged=(d->>'pledged')::numeric,received=coalesce((d->>'received')::numeric,0) where id=ident and wedding_id=w; end if;
 elsif action='pledge.remove' then delete from pledges where id=ident and wedding_id=w;
 end if;
 perform audit_action(w,action,jsonb_build_object('id',coalesce(result,ident)));
 return jsonb_build_object('id',coalesce(result,ident));
end $$;
create function public.accept_invite(i uuid) returns void language plpgsql security definer set search_path=public as $$
declare v invitations;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select * into v from invitations where id=i and status='pending' and
 (lower(contact)=lower(auth.jwt()->>'email') or contact=auth.jwt()->>'phone') for update;
 if not found then raise exception 'Invitation unavailable'; end if;
 insert into memberships values(v.wedding_id,auth.uid(),v.role) on conflict do nothing;
 update invitations set status='accepted' where id=i;
 perform audit_action(v.wedding_id,'invite.accepted',jsonb_build_object('id',i));
end $$;
create function public.report_listing(w uuid,reason text) returns void language plpgsql security definer set search_path=public as $$
begin
 perform throttle('report:'||request_key(),10);
 if length(trim(reason)) not between 3 and 500 or not exists(select 1 from weddings where id=w and visibility='public' and not removed) then raise exception 'Invalid report'; end if;
 insert into reports(wedding_id,reporter,reason) values(w,auth.uid(),reason);
end $$;
create function public.moderate_report(i uuid,remove_listing boolean) returns void language plpgsql security definer set search_path=public as $$
declare w uuid;
begin
 if not exists(select 1 from admins where user_id=auth.uid()) then raise exception 'Permission denied'; end if;
 update reports set status=case when remove_listing then 'removed' else 'dismissed' end where id=i returning wedding_id into w;
 if remove_listing then update weddings set removed=true where id=w; end if;
 perform audit_action(w,'listing.moderated',jsonb_build_object('report',i));
end $$;
create function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from admins where user_id=auth.uid())
$$;
drop policy report_read on public.reports;
create policy report_read on public.reports for select using(is_admin());
create function public.update_profile(d jsonb) returns void language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 update profiles set name=coalesce(nullif(trim(d->>'name'),''),name),language=coalesce(d->>'language',language),
 notifications=coalesce(d->'notifications',notifications) where id=auth.uid();
end $$;
create function public.read_notification(i uuid) returns void language sql security definer set search_path=public as $$
 update notifications set read_at=now() where id=i and user_id=auth.uid()
$$;
create function public.account_export() returns jsonb language plpgsql security definer set search_path=public as $$
declare u uuid:=auth.uid(); result jsonb;
begin
 if u is null then raise exception 'Sign in required'; end if;
 select jsonb_build_object('profile',(select to_jsonb(p) from profiles p where id=u),
 'roles',(select coalesce(jsonb_agg(to_jsonb(m)),'[]') from memberships m where user_id=u),
 'registrations',(select coalesce(jsonb_agg(to_jsonb(r)-'edit_hash'),'[]') from registrations r where user_id=u),
 'guests',(select coalesce(jsonb_agg(to_jsonb(g)-'qr_token'),'[]') from guests g where user_id=u),
 'notifications',(select coalesce(jsonb_agg(to_jsonb(n)),'[]') from notifications n where user_id=u)) into result;
 return result;
end $$;
create function public.delete_account() returns void language plpgsql security definer set search_path=public as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception 'Sign in required'; end if;
 delete from weddings where owner_id=u;
 delete from registrations where user_id=u;
 delete from guests where user_id=u;
 delete from auth.users where id=u;
end $$;

-- Revoke default PUBLIC execution on all application functions, then expose only the API.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.can(uuid,text),public.is_guest(uuid),public.visible(uuid),public.is_admin() to anon,authenticated;
grant execute on function public.lookup_wedding(text,text),public.available_slots(uuid,text),public.wedding_view(uuid,text),
 public.register_slot(uuid,text,jsonb,uuid,text,boolean,text),public.report_listing(uuid,text) to anon,authenticated;
grant execute on function public.create_wedding(jsonb),public.wedding_code(uuid,boolean),public.queue_action(uuid,uuid,text,jsonb),
 public.check_in(uuid,uuid,boolean,timestamptz,uuid),public.join_wedding(text),public.manage(uuid,text,jsonb),
 public.accept_invite(uuid),public.moderate_report(uuid,boolean),public.update_profile(jsonb),public.read_notification(uuid),
 public.account_export(),public.delete_account(),public.join_public(uuid) to authenticated;
alter publication supabase_realtime add table public.queue_events,public.notifications,public.weddings;
