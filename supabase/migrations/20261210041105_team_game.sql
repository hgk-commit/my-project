-- 팀장/팀원 체험: games and players live in a schema the Data API does not
-- expose. Browsers never touch the tables; they call the public tg_* functions
-- below, which check the host key or player token they are given.

create schema if not exists team_game;
revoke all on schema team_game from public, anon, authenticated;

create table team_game.games (
  id uuid primary key default gen_random_uuid(),
  host_key text not null unique,
  join_code text not null check (join_code ~ '^[0-9]{6}$'),
  workshop_name text not null check (char_length(workshop_name) between 1 and 60),
  scenario_id text not null,
  created_at timestamptz not null default now(),
  revealed_at timestamptz
);

-- A join code is unique among games that still accept participants.
create unique index games_open_join_code_key on team_game.games (join_code) where revealed_at is null;
create index games_join_code_idx on team_game.games (join_code, created_at desc);

create table team_game.players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references team_game.games (id) on delete cascade,
  token text not null unique,
  nickname text not null check (char_length(nickname) between 1 and 10),
  role text check (role in ('lead', 'member')),
  run jsonb check (run is null or pg_column_size(run) < 16384),
  answered smallint not null default 0 check (answered between 0 and 10),
  gauge_a smallint not null default 50 check (gauge_a between 0 and 100),
  gauge_b smallint not null default 50 check (gauge_b between 0 and 100),
  joined_at timestamptz not null default now(),
  finished_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (game_id, nickname)
);

create index players_game_id_idx on team_game.players (game_id);

-- Defense in depth: no policies, so even a mistaken grant exposes no rows.
alter table team_game.games enable row level security;
alter table team_game.players enable row level security;

/* ───────────── internal helpers (not callable by clients) ───────────── */

create function team_game.random_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
$$;

create function team_game.ranking(p_game_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(row_to_json(r) order by r.role, r.rank), '[]'::jsonb)
  from (
    select
      p.nickname,
      p.role,
      p.gauge_a as a,
      p.gauge_b as b,
      p.gauge_a + p.gauge_b - abs(p.gauge_a - p.gauge_b) as score,
      p.answered,
      row_number() over (
        partition by p.role
        order by p.gauge_a + p.gauge_b - abs(p.gauge_a - p.gauge_b) desc,
                 p.answered desc,
                 p.finished_at asc nulls last,
                 p.joined_at asc
      ) as rank
    from team_game.players p
    where p.game_id = p_game_id and p.role is not null
  ) r;
$$;

create function team_game.counts(p_game_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'joined', count(*),
    'lead', count(*) filter (where role = 'lead'),
    'member', count(*) filter (where role = 'member'),
    'finished', count(*) filter (where answered >= 10)
  )
  from team_game.players
  where game_id = p_game_id;
$$;

-- Tell listening screens to refetch. The payload carries no game data.
create function team_game.notify(p_topic text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform realtime.send(jsonb_build_object('at', now()), 'changed', p_topic, false);
exception when others then
  -- Realtime is a speed-up; screens also poll, so never fail the write.
  null;
end;
$$;

create function team_game.on_player_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform team_game.notify('team-game:' || new.game_id::text || ':host');
  return null;
end;
$$;

create function team_game.on_game_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform team_game.notify('team-game:' || new.id::text);
  perform team_game.notify('team-game:' || new.id::text || ':host');
  return null;
end;
$$;

create trigger players_notify after insert or update on team_game.players
  for each row execute function team_game.on_player_change();

create trigger games_notify after update of revealed_at on team_game.games
  for each row execute function team_game.on_game_change();

create function team_game.host_view(p_game team_game.games)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'game', jsonb_build_object(
      'id', p_game.id,
      'joinCode', p_game.join_code,
      'workshopName', p_game.workshop_name,
      'scenarioId', p_game.scenario_id,
      'revealedAt', p_game.revealed_at
    ),
    'counts', team_game.counts(p_game.id),
    'nicknames', (
      select coalesce(jsonb_agg(nickname order by joined_at), '[]'::jsonb)
      from team_game.players where game_id = p_game.id
    ),
    'ranking', case when p_game.revealed_at is null then null else team_game.ranking(p_game.id) end
  );
$$;

create function team_game.player_view(p_player team_game.players)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'player', jsonb_build_object(
      'id', p_player.id,
      'nickname', p_player.nickname,
      'role', p_player.role,
      'run', p_player.run,
      'answered', p_player.answered,
      'a', p_player.gauge_a,
      'b', p_player.gauge_b
    ),
    'game', jsonb_build_object(
      'id', g.id,
      'workshopName', g.workshop_name,
      'scenarioId', g.scenario_id,
      'revealedAt', g.revealed_at
    ),
    'counts', team_game.counts(g.id),
    'result', case
      when g.revealed_at is null or p_player.role is null then null
      else (
        select jsonb_build_object(
          'rank', r.value -> 'rank',
          'roleTotal', (select count(*) from jsonb_array_elements(team_game.ranking(g.id)) x where x.value ->> 'role' = p_player.role)
        )
        from jsonb_array_elements(team_game.ranking(g.id)) r
        where r.value ->> 'nickname' = p_player.nickname
      )
    end
  )
  from team_game.games g
  where g.id = p_player.game_id;
$$;

/* ───────────── public API (called with the publishable key) ───────────── */

create function public.tg_create_game(p_workshop_name text, p_scenario_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_workshop_name, ''));
  v_game team_game.games;
  v_code text;
begin
  if char_length(v_name) not between 1 and 60 then
    raise exception 'workshop_name_invalid';
  end if;
  if p_scenario_id is distinct from 'quarter-close' then
    raise exception 'scenario_unknown';
  end if;

  for attempt in 1..50 loop
    v_code := lpad(floor(random() * 1000000)::int::text, 6, '0');
    begin
      insert into team_game.games (host_key, join_code, workshop_name, scenario_id)
      values (team_game.random_token(), v_code, v_name, p_scenario_id)
      returning * into v_game;
      exit;
    exception when unique_violation then
      -- join code already used by an open game; draw again
    end;
  end loop;

  if v_game.id is null then
    raise exception 'join_code_exhausted';
  end if;

  return jsonb_build_object('gameId', v_game.id, 'hostKey', v_game.host_key, 'joinCode', v_game.join_code);
end;
$$;

create function public.tg_host_view(p_host_key text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_game team_game.games;
begin
  select * into v_game from team_game.games where host_key = p_host_key;
  if v_game.id is null then
    raise exception 'game_not_found';
  end if;
  return team_game.host_view(v_game);
end;
$$;

create function public.tg_reveal(p_host_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game team_game.games;
begin
  update team_game.games
     set revealed_at = coalesce(revealed_at, now())
   where host_key = p_host_key
  returning * into v_game;
  if v_game.id is null then
    raise exception 'game_not_found';
  end if;
  return team_game.host_view(v_game);
end;
$$;

create function public.tg_find_game(p_join_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('gameId', g.id, 'revealed', g.revealed_at is not null)
  from team_game.games g
  where g.join_code = btrim(p_join_code)
  order by g.revealed_at is null desc, g.created_at desc
  limit 1;
$$;

create function public.tg_join(p_join_code text, p_nickname text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nickname text := btrim(coalesce(p_nickname, ''));
  v_game team_game.games;
  v_player team_game.players;
begin
  if char_length(v_nickname) not between 1 and 10 then
    raise exception 'nickname_invalid';
  end if;

  select * into v_game
    from team_game.games
   where join_code = btrim(p_join_code) and revealed_at is null
   for update;
  if v_game.id is null then
    if exists (select 1 from team_game.games where join_code = btrim(p_join_code)) then
      raise exception 'game_closed';
    end if;
    raise exception 'game_not_found';
  end if;

  begin
    insert into team_game.players (game_id, token, nickname)
    values (v_game.id, team_game.random_token(), v_nickname)
    returning * into v_player;
  exception when unique_violation then
    raise exception 'nickname_taken';
  end;

  return jsonb_build_object('gameId', v_game.id, 'token', v_player.token);
end;
$$;

create function public.tg_player_view(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_player team_game.players;
begin
  select * into v_player from team_game.players where token = p_token;
  if v_player.id is null then
    raise exception 'player_not_found';
  end if;
  return team_game.player_view(v_player);
end;
$$;

create function public.tg_start_role(p_token text, p_role text, p_run jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player team_game.players;
begin
  if p_role not in ('lead', 'member') then
    raise exception 'role_invalid';
  end if;

  update team_game.players p
     set role = p_role, run = p_run, updated_at = now()
    from team_game.games g
   where p.token = p_token and g.id = p.game_id and p.role is null and g.revealed_at is null;

  -- A role already chosen stays; the caller continues the stored run.
  select * into v_player from team_game.players where token = p_token;
  if v_player.id is null then
    raise exception 'player_not_found';
  end if;
  return team_game.player_view(v_player);
end;
$$;

create function public.tg_save_run(p_token text, p_run jsonb, p_answered int, p_a int, p_b int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player team_game.players;
  v_revealed timestamptz;
begin
  select * into v_player from team_game.players where token = p_token for update;
  if v_player.id is null then
    raise exception 'player_not_found';
  end if;

  -- share lock: a reveal running at the same moment waits for this save, or this save sees it
  select revealed_at into v_revealed from team_game.games where id = v_player.game_id for share;
  if v_revealed is not null then
    raise exception 'game_revealed';
  end if;
  if v_player.role is null then
    raise exception 'role_missing';
  end if;

  -- Never move a run backwards (a stale tab saving an older state).
  if p_answered >= v_player.answered then
    update team_game.players
       set run = p_run,
           answered = p_answered,
           gauge_a = p_a,
           gauge_b = p_b,
           finished_at = case when p_answered >= 10 then coalesce(finished_at, now()) else finished_at end,
           updated_at = now()
     where id = v_player.id;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

create function public.tg_results(p_game_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'game', jsonb_build_object(
      'id', g.id,
      'workshopName', g.workshop_name,
      'scenarioId', g.scenario_id,
      'revealedAt', g.revealed_at
    ),
    'ranking', team_game.ranking(g.id)
  )
  from team_game.games g
  where g.id = p_game_id and g.revealed_at is not null;
$$;

-- Only the tg_* API is callable from the browser, and only as anon: the game has
-- no sign-in, so each function checks the host key or player token it receives.
-- (The advisor flags these SECURITY DEFINER functions; that exposure is the design.)
revoke all on all functions in schema team_game from public, anon, authenticated;
revoke all on function public.tg_create_game(text, text) from public;
revoke all on function public.tg_host_view(text) from public;
revoke all on function public.tg_reveal(text) from public;
revoke all on function public.tg_find_game(text) from public;
revoke all on function public.tg_join(text, text) from public;
revoke all on function public.tg_player_view(text) from public;
revoke all on function public.tg_start_role(text, text, jsonb) from public;
revoke all on function public.tg_save_run(text, jsonb, int, int, int) from public;
revoke all on function public.tg_results(uuid) from public;

grant execute on function public.tg_create_game(text, text) to anon;
grant execute on function public.tg_host_view(text) to anon;
grant execute on function public.tg_reveal(text) to anon;
grant execute on function public.tg_find_game(text) to anon;
grant execute on function public.tg_join(text, text) to anon;
grant execute on function public.tg_player_view(text) to anon;
grant execute on function public.tg_start_role(text, text, jsonb) to anon;
grant execute on function public.tg_save_run(text, jsonb, int, int, int) to anon;
grant execute on function public.tg_results(uuid) to anon;
