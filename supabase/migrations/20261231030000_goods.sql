-- Goods on the way from one place to another, counted at both ends.
-- items: { "food_packs": { "planned": 20, "sent": 20, "received": 19 } }. The names stand in the request that the move began from.
create table slpum.moves (
  id integer generated always as identity primary key, round_id integer not null references slpum.rounds,
  from_id integer not null references slpum.orgs, to_id integer not null references slpum.orgs check (to_id <> from_id),
  state text not null check (state in ('planned', 'sent', 'received', 'differs', 'settled', 'cancelled')), version integer not null,
  items jsonb not null, note text not null, at timestamptz not null
);
create index moves_round on slpum.moves (round_id);
create index moves_from on slpum.moves (from_id);
create index moves_to on slpum.moves (to_id);

create table slpum.move_steps (
  id integer generated always as identity primary key, move_id integer not null references slpum.moves, at timestamptz not null,
  user_id integer not null references slpum.users, step text not null, items jsonb not null, why text not null
);
create index move_steps_move on slpum.move_steps (move_id);
create index move_steps_user on slpum.move_steps (user_id);
create trigger kept before update or delete or truncate on slpum.move_steps for each statement execute function slpum.kept();

alter table slpum.moves enable row level security;
alter table slpum.move_steps enable row level security;
grant select, insert, update on slpum.moves to slpum_app;
grant select, insert on slpum.move_steps to slpum_app;
create policy app on slpum.moves to slpum_app using (true) with check (true);
create policy app on slpum.move_steps to slpum_app using (true) with check (true);
