-- The second step when signing in. "second" is locked with the person's own password, so a copy of this table makes no codes.
-- second_used is the last half minute whose code was used, so that no code works twice.
alter table slpum.users add column second text, add column second_used bigint not null default 0;
-- A device that a person chose to remember skips the second step for 30 days, and never the password.
alter table slpum.keys drop constraint keys_kind_check, add constraint keys_kind_check check (kind in ('session', 'invite', 'device'));
