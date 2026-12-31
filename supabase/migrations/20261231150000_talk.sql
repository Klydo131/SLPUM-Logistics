-- Questions and answers beside a report, a move of goods or a shared page. Talk is not a record: it is erased after a year.
create table slpum.talk (
  id integer generated always as identity primary key, topic text not null, user_id integer not null references slpum.users, org_id integer not null references slpum.orgs,
  body text not null, taken text check (taken in ('writer', 'admin')), at timestamptz not null, until timestamptz not null
);
create index talk_topic on slpum.talk (topic, id);
create index talk_user on slpum.talk (user_id, at);
create index talk_org on slpum.talk (org_id);
create index talk_until on slpum.talk (until);
create table slpum.talk_seen (
  topic text not null, user_id integer not null references slpum.users, seen integer not null, primary key (user_id, topic)
);

alter table slpum.talk enable row level security;
alter table slpum.talk_seen enable row level security;
grant select, insert, update, delete on slpum.talk to slpum_app;
grant select, insert, update on slpum.talk_seen to slpum_app;
create policy app on slpum.talk to slpum_app using (true) with check (true);
create policy app on slpum.talk_seen to slpum_app using (true) with check (true);
