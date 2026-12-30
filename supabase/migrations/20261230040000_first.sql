-- SLPUM Logistics on any PostgreSQL 15 or newer. Nothing here belongs to one host.
-- The tables live in their own schema. Supabase serves only the public schema to browsers, so these are out of its reach,
-- and row level security without any policy closes them a second time. Only the app's own server reads them.
create schema slpum;
revoke all on schema slpum from public;

create table slpum.orgs (
  id integer generated always as identity primary key,
  name text not null, level text not null check (level in ('union', 'mission', 'conference', 'church')),
  parent_id integer references slpum.orgs, closed boolean not null default false
);
create unique index orgs_name on slpum.orgs (lower(name));
create index orgs_parent on slpum.orgs (parent_id);

create table slpum.users (
  id integer generated always as identity primary key,
  username text not null, name text not null, role text not null check (role in ('gatherer', 'shepherd', 'admin', 'high')),
  org_id integer not null references slpum.orgs, password text,
  state text not null default 'invited' check (state in ('invited', 'active', 'suspended', 'removed'))
);
create unique index users_username on slpum.users (lower(username));
create index users_org on slpum.users (org_id);

-- Sessions and sign-in links. Only a digest is kept, so a copy of this table signs nobody in.
create table slpum.keys (
  digest text primary key, kind text not null check (kind in ('session', 'invite')),
  user_id integer not null references slpum.users, expires timestamptz not null
);
create index keys_user on slpum.keys (user_id);
create table slpum.tries (key text primary key, count integer not null, until timestamptz not null);

create table slpum.forms (
  id integer generated always as identity primary key, org_id integer not null references slpum.orgs,
  title text not null, about text not null, level text not null check (level in ('church', 'mission')), fields jsonb not null
);
create index forms_org on slpum.forms (org_id);
create table slpum.rounds (
  id integer generated always as identity primary key, form_id integer not null references slpum.forms,
  period text not null, due date not null, closed boolean not null default false, unique (form_id, period)
);
create table slpum.reports (
  id integer generated always as identity primary key, round_id integer not null references slpum.rounds, org_id integer not null references slpum.orgs,
  status text not null check (status in ('draft', 'returned', 'submitted', 'validated', 'approved')), version integer not null,
  vals jsonb not null, note text not null, author_id integer not null references slpum.users, at timestamptz not null, unique (round_id, org_id)
);
create index reports_org on slpum.reports (org_id);
create index reports_author on slpum.reports (author_id);
create table slpum.history (
  id integer generated always as identity primary key, report_id integer not null references slpum.reports, at timestamptz not null,
  user_id integer not null references slpum.users, step text not null, vals jsonb not null, why text not null
);
create index history_report on slpum.history (report_id);
create index history_user on slpum.history (user_id);

-- snapshot is text and not jsonb: the public copy is sealed by its exact letters.
create table slpum.decks (
  id integer generated always as identity primary key, org_id integer not null references slpum.orgs, round_id integer not null references slpum.rounds,
  title text not null, fields jsonb not null, places boolean not null, token text unique, snapshot text, published timestamptz
);
create index decks_org on slpum.decks (org_id);
create index decks_round on slpum.decks (round_id);

-- Check two lists: approved figures beside a list from somewhere else, and what people decided about the differences.
create table slpum.checks (
  id integer generated always as identity primary key, org_id integer not null references slpum.orgs, round_id integer not null references slpum.rounds,
  key text not null, title text not null, items jsonb not null, allow integer not null check (allow >= 0), user_id integer not null references slpum.users, at timestamptz not null
);
create index checks_round on slpum.checks (round_id);
create index checks_org on slpum.checks (org_id);
create index checks_user on slpum.checks (user_id);
create table slpum.decisions (
  id integer generated always as identity primary key, check_id integer not null references slpum.checks on delete cascade, item text not null,
  first bigint, second bigint, choice text not null check (choice in ('accept', 'dispute', 'ask')), why text not null,
  user_id integer not null references slpum.users, at timestamptz not null
);
create index decisions_check on slpum.decisions (check_id);
create index decisions_user on slpum.decisions (user_id);

-- about_id: the account a line is about. It is a link, so erasing the account erases the name here too.
create table slpum.log (
  id integer generated always as identity primary key, at timestamptz not null, user_id integer references slpum.users,
  org_id integer not null references slpum.orgs, about_id integer references slpum.users, what text not null
);
create index log_org on slpum.log (org_id);
create index log_user on slpum.log (user_id);
create index log_about on slpum.log (about_id);

create function slpum.kept() returns trigger language plpgsql set search_path = '' as $$
begin raise exception '% is never changed or deleted', tg_table_name; end $$;
create trigger kept before update or delete or truncate on slpum.history for each statement execute function slpum.kept();
create trigger kept before update or delete or truncate on slpum.log for each statement execute function slpum.kept();

alter table slpum.orgs enable row level security;
alter table slpum.users enable row level security;
alter table slpum.keys enable row level security;
alter table slpum.tries enable row level security;
alter table slpum.forms enable row level security;
alter table slpum.rounds enable row level security;
alter table slpum.reports enable row level security;
alter table slpum.history enable row level security;
alter table slpum.decks enable row level security;
alter table slpum.checks enable row level security;
alter table slpum.decisions enable row level security;
alter table slpum.log enable row level security;
