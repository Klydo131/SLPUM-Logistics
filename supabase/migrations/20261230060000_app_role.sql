-- The app's own login. It reaches the tables of SLPUM and nothing else in the database, so a fault in the app, or a
-- leaked address, cannot touch anything that lives beside them. It has no password here and cannot sign in until the
-- owner of the database gives it one:  alter role slpum_app with login password '…';
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'slpum_app') then create role slpum_app nologin; end if;
end $$;
grant usage on schema slpum to slpum_app;
grant select, insert, update, delete on all tables in schema slpum to slpum_app;
-- What happened is only ever added to.
revoke update, delete on slpum.history, slpum.log from slpum_app;

do $$ declare name text; begin
  for name in select tablename from pg_tables where schemaname = 'slpum' loop
    execute format('create policy app on slpum.%I to slpum_app using (true) with check (true)', name);
  end loop;
end $$;
