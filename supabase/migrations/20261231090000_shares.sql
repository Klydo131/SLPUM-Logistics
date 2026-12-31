-- Pages that a person makes and sends to other places. Unlike a report, nobody approved them, and the words are erased after a year.
create table slpum.shares (
  id integer generated always as identity primary key, org_id integer not null references slpum.orgs, user_id integer not null references slpum.users,
  title text not null, parts jsonb not null, taken boolean not null default false, at timestamptz not null
);
create index shares_org on slpum.shares (org_id);
create index shares_user on slpum.shares (user_id, at);
create table slpum.share_to (
  share_id integer not null references slpum.shares on delete cascade, org_id integer not null references slpum.orgs, primary key (share_id, org_id)
);
create index share_to_org on slpum.share_to (org_id);
create table slpum.share_seen (
  share_id integer not null references slpum.shares on delete cascade, user_id integer not null references slpum.users, at timestamptz not null, primary key (share_id, user_id)
);
create index share_seen_user on slpum.share_seen (user_id);

alter table slpum.shares enable row level security;
alter table slpum.share_to enable row level security;
alter table slpum.share_seen enable row level security;
grant select, insert, update, delete on slpum.shares to slpum_app;
grant select, insert on slpum.share_to, slpum.share_seen to slpum_app;
create policy app on slpum.shares to slpum_app using (true) with check (true);
create policy app on slpum.share_to to slpum_app using (true) with check (true);
create policy app on slpum.share_seen to slpum_app using (true) with check (true);
