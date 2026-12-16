# First-life phone playtest

[Play](https://lulerogaming.github.io/bloodlines/) · [First run without strategy hints](Playthrough.md) · [Measured progression](../temp/analysis/progression/README.md)

Start a fresh world in a separate browser profile. Leave 100× off for the first life. Note the first permanent gain you wanted, when it arrived and the moment you first wanted to skip time.

## Founder pacing

The hero starts at 16 with an estimated 40 years of work. Lifespan varies. Any permanent bonus counts as a project, including discoveries and permanent encounter rewards. One substantial building should take some preparation and feel attainable. Two should reward planning. A shorter life can interrupt either plan.

| Fresh world | Check |
| --- | --- |
| Start Home I immediately | At the estimated lifespan, the founder dies with partial work. A long-lived hero may finish. |
| Lift four times with +1 level, then build Home I | The estimate falls. Most founders should finish before death. |
| Lift four times, do four Dexterity drills, then Workshop I and Home I | Check whether preparation makes the second build possible. Record both finish times. |
| Scout Spring and Old orchard | Quick discoveries reveal work. The benefits require a follow-up build. |
| Scout Clearing, then Deep woods | A substantial expedition grants successors 70% more base wood yield. |
| Repeat across lives | Record new choices and their first uses separately. Check when a new household first changes your plan. |

The browser-free [guild tests](../tests/guild-routes.test.mjs) also isolate preparation with fixed 40-month intervals and an exact lifespan. The [founder study](../scripts/balance/founders.mjs) uses the phone's +1 controls and varied lifespans.

## Decisions and consequences

- **Compare a plan.** Add Home I and Workshop I. Inspect Lift and both Helper methods in Prep, then compare the whole Training phase in Plan. Scout Spring directly and return through Plan. Check that the queue survives reload and succession.
- **Recruit.** Payment and persuasion keep separate partial progress. Check the fee, required Charisma, time and XP. Pay and persuade the same worker in separate worlds. Both yield the same raw labor. The job funding a payment can also train the hero. All crew help on every construction project this life, including the guild. They still need supplies. Each can join once per life.
- **Change support.** In Prep, tap a star. Its accessible label names the resource and the filled star marks the default. Check that the quote changes while paused and no work starts. With a Market and Herbalist but no local herbs, Clinic I should point to Buy herbs. Change the default and try again.
- **Fight.** Spar can cause injury or knockout without death or XP. Check Flee after a long exchange. Lethal defeat ends the life. Winning against the boar enables hunting after recovery. Longer fights and injuries reduce its value. Healing must finish even when an inn depends on income temporarily unavailable during recovery.
- **Die and inherit.** Next life keeps completed projects, discoveries, residents, incoming progress, mastery and the ordered plan. Half the remaining accumulated work on each unfinished building touched this life carries over. Untouched progress stays intact. Unfinished sites, workers, gear and hero XP reset. Confirm that these outcomes are understandable from the death screen.

## Screen checks

Use the [UI guidelines](Bloodlines-UI-Guidelines.md) and compare before and after screenshots.

1. Check 320×568, 360×740 and short landscape. The header, progress strip and tabs stay visible. Scroll the list with details open. If the panel replaces it, tapping the current tab restores the list. Keep the whole panel reachable without internal scrolling.
2. Add a building or craft from details. Plan opens with Start next in the footer. Open **Work breakdown** for time shares, attributes, and XP. Direct +1 training leaves details open.
3. Tap +1 twice without reopening Lift. Check the duration for each next level. After 36 months of practice, open the target editor. Check the one-line comparison. With a plan, recruiting compares against the plan. With an empty plan, it offers a building selector.
4. Check the countdown at 1×, paused and 100×. Continuous work has no countdown. A notice temporarily replaces the running title. An idle completion stays visible. Check overdue lifespan, shortfall and changing number widths.
5. Check Village Farm I and Village Housing I for +1 food and +1 housing. Plateau Farm I grants +10 food. Woodshed should name Home II. Check the guild's missing population in details.
6. Finishing Home I removes its order and leaves the next order ready to start. A repeat target stays in the queue until its last level completes. If the first order is blocked, Start next shows the blocker and the player can reorder or remove it.
7. At death, center “You're DEAD!” and Next life. List each finished project once at its final Roman level. Show all inheritance below the button, then the life log. The successor starts with an empty log.

## Plan and dev settings

In Plan, check **Start now** against **Train first**. Look for an earlier finish or farther progress at expected death, and notice when training delays the first project. **Train** reassesses after each level until the phase is done. **Start next** remains manual. Watch the footer and queue while the clock ticks and while navigating between tabs. Reload restores the current drill paused.

Open Settings and dismiss it by tapping outside or pressing Escape. In the dev build, toggle **Unlock all QoL** and check that a fresh drill gains a custom target. Turn it off again to restore the mastery requirements. The toggle preserves earned mastery and ordinary prerequisites.

## Persistence and verification

Switch away while training. Return to paused work. Reload, resume and finish the level. Repeat with partial construction and an active encounter. Check separate dev and release slots. An incompatible snapshot starts a fresh world.

Run `npm test` and `npm run test:phone`. For pacing changes run `npm run balance` and review the [route comparison](../temp/analysis/progression/README.md).
