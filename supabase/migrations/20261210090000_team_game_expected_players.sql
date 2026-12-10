-- The host may say how many people are expected, so the big screen can show
-- "12 / 20명" and tell when everyone is done. It is only a target: joining is
-- never blocked by it, and it can be changed or cleared until the reveal.

alter table team_game.games
  add column expected_players smallint check (expected_players between 1 and 500);

-- tg_create_game gains an optional third argument. Dropping the two-argument
-- version keeps a single function, so callers that pass two named arguments
-- (the app before this change) still resolve to it through the default.
drop function public.tg_create_game(text, text);

create function public.tg_create_game(p_workshop_name text, p_scenario_id text, p_expected_players int default null)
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
  if p_scenario_id is null or char_length(p_scenario_id) > 40 or p_scenario_id !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'scenario_unknown';
  end if;
  if p_expected_players is not null and p_expected_players not between 1 and 500 then
    raise exception 'expected_players_invalid';
  end if;

  for attempt in 1..50 loop
    v_code := lpad(floor(random() * 1000000)::int::text, 6, '0');
    begin
      insert into team_game.games (host_key, join_code, workshop_name, scenario_id, expected_players)
      values (team_game.random_token(), v_code, v_name, p_scenario_id, p_expected_players)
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

create or replace function team_game.host_view(p_game team_game.games)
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
      'revealedAt', p_game.revealed_at,
      'expectedPlayers', p_game.expected_players
    ),
    'counts', team_game.counts(p_game.id),
    'nicknames', (
      select coalesce(jsonb_agg(nickname order by joined_at), '[]'::jsonb)
      from team_game.players where game_id = p_game.id
    ),
    'ranking', case when p_game.revealed_at is null then null else team_game.ranking(p_game.id) end
  );
$$;

-- null clears the target.
create function public.tg_set_expected_players(p_host_key text, p_expected_players int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game team_game.games;
begin
  if p_expected_players is not null and p_expected_players not between 1 and 500 then
    raise exception 'expected_players_invalid';
  end if;
  update team_game.games
     set expected_players = p_expected_players
   where host_key = p_host_key
  returning * into v_game;
  if v_game.id is null then
    raise exception 'game_not_found';
  end if;
  perform team_game.notify('team-game:' || v_game.id::text || ':host');
  return team_game.host_view(v_game);
end;
$$;

revoke all on function team_game.host_view(team_game.games) from public, anon, authenticated;
revoke all on function public.tg_create_game(text, text, int) from public, anon, authenticated;
revoke all on function public.tg_set_expected_players(text, int) from public, anon, authenticated;
grant execute on function public.tg_create_game(text, text, int) to anon;
grant execute on function public.tg_set_expected_players(text, int) to anon;
