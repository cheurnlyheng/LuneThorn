-- Only the Pages function can access these versioned records.
-- Storage keys isolate user libraries, links, private source metadata and catalog revisions.
create table public.lunethorn_records (
  id text primary key,
  rev bigint not null check (rev > 0),
  value jsonb not null
);
alter table public.lunethorn_records enable row level security;
revoke all on public.lunethorn_records from public, anon, authenticated;
grant select, insert, update, delete on public.lunethorn_records to service_role;
