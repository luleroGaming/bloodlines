# First run to the guild

Play one life at normal speed before reading the comparisons below. If you already have a game in progress, use a separate browser profile for a fresh run. Reset clears that browser's current world.

## What to notice

Keep a short note only when a choice changes your plan or you catch yourself waiting. The point is to find the first stretch that feels repetitive.

| Moment | Question |
| --- | --- |
| First life | What was the first permanent gain you wanted? What changed your mind about how to get it? |
| First successor | What did you expect to keep? Did the actual inheritance change your opening moves? |
| First hire | What did the worker make possible? Did you choose the person, the price or the method of hiring? |
| Population grows | When did you last act because another household arrived? Count decisions separately from notifications. |
| First serious encounter | Before committing, did you understand what you could gain, what you risked and how to prepare? |
| Each new region | Which task felt new? Which did you speed through immediately? |
| Guild | Which earlier choice still mattered? What did you wish you could have done while waiting? |

For long stretches, use Settings → 100×. Mark where you switched it on. The speed control accelerates game months. Combat has a separate clock.

## After the playtest

Compare your notes with the [roadmap](Roadmap.md). Flag any hire that felt interchangeable, any defeat that left you unsure what to try next, and any wait where you wanted an optional activity or found yourself repeating an obvious choice.

<details>
<summary>After your run · compare against the current simulation</summary>

These controlled examples isolate the effect of preparation. Each trial starts a fresh village with default support jobs and a founder who rolls exactly the estimated 480 working months. The times include preparation. Actual lifespans vary.

| Before starting Home I | Result |
| --- | --- |
| No preparation | Unfinished at month 480 |
| Persuade Helper | Unfinished at month 480 |
| Pay Helper | Finished at about month 439 |
| Pay Laborer | Finished at about month 395 |
| Lift to STR 6 | Finished at about month 404 |

Paying the Helper took about 23 months. Manual labor earned the fee and raised Strength to 2. Persuasion took about 30 months and raised Charisma instead. The crew contribution was identical. Check whether the player can discover that distinction from the estimates and XP.

The project estimate assumes current rates. Skill gains during work can bring completion forward and reverse a shortfall warning.

Compare your first long wait and the first change of plan with the [simulated milestones](../temp/analysis/progression/README.md). Try filtering [the timeline](https://lulerogaming.github.io/bloodlines/temp/analysis/progression/) by first actions and then by new options.

The two automated test routes verify that the guild is reachable. They use deterministic luck and scripted preparation, including deliberate waits for a new life. Their life counts are poor targets for human pacing.

</details>

## What to review afterward

1. Read the [first-life acceptance checks](Bloodlines-First-Life-Playtest.md) and mark where the experience differed.
2. Read [recruitment](../content/activities/recruitment.ts) for worker costs and [work](../content/activities/work.ts) for the jobs that pay them. Follow a hire through [production quotes](../src/game/production.ts) and `projectComparison` in [planning](../src/game/planning.ts).
3. Compare [resident requirements](../content/village.ts) with the [monthly population update](../src/game/town.ts). For combat, start with the [encounter tests](../tests/combat.test.mjs).
4. Read the [guild routes](../tests/guild-routes.test.mjs) last. They reveal the milestone order.
