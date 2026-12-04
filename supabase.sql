-- Trivia Night: run this once in Supabase → SQL Editor → New query → Run
create table if not exists public.trivia_docs (
  game_id    text        not null,
  col        text        not null,   -- config | submissions | players | captions | votes
  id         text        not null,
  data       jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (game_id, col, id)
);

-- Full old-row data on delete, so realtime can tell which game a delete belongs to
alter table public.trivia_docs replica identity full;

-- Casual party game: anyone with the app (anon key) can read/write. Delete the data after the event.
alter table public.trivia_docs enable row level security;
drop policy if exists "trivia open access" on public.trivia_docs;
create policy "trivia open access" on public.trivia_docs for all to anon, authenticated using (true) with check (true);

-- Realtime updates for live play
do $$ begin
  alter publication supabase_realtime add table public.trivia_docs;
exception when duplicate_object then null; end $$;
