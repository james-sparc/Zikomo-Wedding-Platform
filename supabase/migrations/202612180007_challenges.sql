create table public.security_settings (
 singleton boolean primary key default true check(singleton), challenges_enabled boolean not null default false
);
insert into public.security_settings values(true,false);
create table public.challenge_tickets (
 hash text primary key, purpose text not null check(purpose in ('lookup','register','invite')), expires_at timestamptz not null
);
alter table public.security_settings enable row level security;
alter table public.challenge_tickets enable row level security;
revoke all on public.security_settings,public.challenge_tickets from anon,authenticated;
create function public.require_challenge(ticket text,p text) returns void language plpgsql security definer set search_path=public as $$
begin
 if not (select challenges_enabled from security_settings where singleton) then return; end if;
 if ticket is null then raise exception 'Human verification required'; end if;
 delete from challenge_tickets where hash=encode(extensions.digest(ticket,'sha256'),'hex') and purpose=p and expires_at>now();
 if not found then raise exception 'Human verification expired'; end if;
end $$;
create function public.issue_challenge(p text,client_key text) returns text language plpgsql security definer set search_path=public as $$
declare token text;
begin
 perform throttle('challenge:'||client_key,60);
 if p not in ('lookup','register','invite') then raise exception 'Invalid purpose'; end if;
 token:=encode(extensions.gen_random_bytes(32),'hex');
 insert into challenge_tickets values(encode(extensions.digest(token,'sha256'),'hex'),p,now()+interval '5 minutes');
 delete from challenge_tickets where expires_at<now();
 return token;
end $$;
revoke execute on function public.require_challenge(text,text),public.issue_challenge(text,text) from public,anon,authenticated;
grant execute on function public.issue_challenge(text,text) to service_role;
