-- Scenarios now come from content/scenarios/*.md, so a new one must not need a
-- database change. The database only checks the id's shape; the app checks
-- that the scenario exists before it opens a game.
create or replace function public.tg_create_game(p_workshop_name text, p_scenario_id text)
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
