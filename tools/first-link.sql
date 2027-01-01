-- The first High Admin link, without a terminal. Paste this into Supabase's SQL Editor and run it once.
-- Put your app's address in the last line. Open the link it shows within 7 days. Do not send the link to anyone.
with secret as materialized (select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as token),
-- The first account that is a High Admin and has not chosen a password yet.
person as (select id from slpum.users where role = 'high' and state = 'invited' order by id limit 1),
gone as (delete from slpum.keys where kind = 'invite' and user_id in (select id from person)),
made as (insert into slpum.keys (digest, kind, user_id, expires)
  select encode(sha256(convert_to(token, 'UTF8')), 'hex'), 'invite', person.id, now() + interval '7 days' from secret, person returning 1)
select 'https://YOUR-ADDRESS/join/' || token as open_this_link from secret, made;
