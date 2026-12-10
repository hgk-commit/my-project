---
name: write-scenario
description: Write or revise a "팀장/팀원 체험" game scenario as a Markdown file in content/scenarios/ and check it with `bun run scenarios` until it passes. Use when the user asks to add, create, draft, or change a workshop scenario (a new workplace setting, situations, choices, follow-ups), even when they only name a topic such as "공장 자동화 시나리오 추가".
---

# Write a scenario

A scenario is one Markdown file, `content/scenarios/<id>.md`. The app reads
nothing else, and the database needs no change.

1. Read `content/scenarios/README.md` in full. It is the format, the game
   rules the checker enforces, and the writing guidance. Skim a few
   situations of `content/scenarios/quarter-close.md` for tone and score
   balance.
2. Settle the topic, the id (lowercase, digits, hyphens), and who the people
   are from the user's request; ask only when the setting itself is unclear.
   Keep a small recurring cast per role so follow-ups can bring people back.
3. Write both roles: 15 base situations and 6 follow-ups each, five choices
   per situation. Make the five choices differ in kind (performance-first,
   people-first, balanced, absurd, dodge) and give every big gain a cost on
   the other gauge. Link 4–6 base situations to follow-ups that recall the
   earlier choice.
4. Run `bun run scenarios`. Fix every reported `file:line` problem and run it
   again until it reports the scenario with no problems; this also refreshes
   `lib/game/scenarios/generated.json`. Then run
   `bunx vitest run lib/game/scenarios` so the content tests pass.
5. Read the file once more as a player would: lines that fit on a phone,
   no free right answer, jokes that punch at situations rather than people.
6. Report the file path, the role counts the command printed, and anything the
   user should play-test (for example, a role that feels too easy).
