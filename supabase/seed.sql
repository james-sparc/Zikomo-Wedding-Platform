-- Local development only. These accounts and passwords must never be loaded into production.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values
 ('00000000-0000-0000-0000-000000000000','10000000-0000-4000-8000-000000000001','authenticated','authenticated','couple@zikomo.test',extensions.crypt('LocalDemo123!',extensions.gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"name":"Wedding owner"}',now(),now()),
 ('00000000-0000-0000-0000-000000000000','10000000-0000-4000-8000-000000000002','authenticated','authenticated','mc@zikomo.test',extensions.crypt('LocalDemo123!',extensions.gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"name":"Procession MC"}',now())
on conflict(id) do nothing;
insert into public.weddings(id,owner_id,names,starts_at,venue,country,region,timezone,language,currency,visibility,access_type,opens_at,closes_at,procession_at,max_slots,song_approval)
values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Tiwonge & Chikondi',now()+interval '30 days','Lakeview Garden','Malawi','Central','Africa/Blantyre','en','MWK','public','open',now()-interval '1 day',now()+interval '30 days',now()+interval '30 days 2 hours',30,true),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','Amina & Juma',now()+interval '45 days','Coastal Hall','Tanzania','Dar es Salaam','Africa/Dar_es_Salaam','sw','TZS','public','open',now()-interval '1 day',now()+interval '45 days',now()+interval '45 days 2 hours',40,false),
 ('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','Maya & Tobi',now()+interval '60 days','Garden Hall','Zambia','Lusaka','Africa/Lusaka','en','ZMW','private','invite',now()-interval '1 day',now()+interval '60 days',now()+interval '60 days 2 hours',20,true)
on conflict(id) do nothing;
insert into public.join_codes(wedding_id) select id from public.weddings
 where id in ('20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000003') on conflict do nothing;
insert into public.memberships(wedding_id,user_id,role) select id,owner_id,'couple' from public.weddings
 where id in ('20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000003') on conflict do nothing;
insert into public.memberships values('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','mc') on conflict do nothing;
insert into public.programme(wedding_id,title,starts_at,position,visibility)
 select id,'Wedding ceremony',starts_at,0,'public' from public.weddings
 where id in ('20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000003');
insert into public.guests(wedding_id,name,status,table_number) values
 ('20000000-0000-4000-8000-000000000001','Chisomo Banda','confirmed','4'),
 ('20000000-0000-4000-8000-000000000001','Mphatso Phiri','invited','2');
