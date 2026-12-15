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

- **Compare a plan.** Select Home I, reload, inspect Lift and compare both Helper methods. The combined duration includes preparation and remaining work. The bold signed change compares it with starting now. A level gained while building can beat a current-rate quote. Scout Spring directly, then use the selected Home I row to return to the build. Selection survives succession and clears on completion.
- **Recruit.** Payment and persuasion keep separate partial progress. Check the fee, required Charisma, time and XP. Pay and persuade the same worker in separate worlds. Both yield the same raw labor. The job funding a payment can also train the hero. All crew help on every construction project this life, including the guild. They still need supplies. Each can join once per life.
- **Change support.** In Actions, tap a star. Its accessible label names the resource and the filled star marks the default. Check that the quote changes while paused and no work starts. With a Market and Herbalist but no local herbs, Clinic I should point to Buy herbs. Change the default and try again.
- **Fight.** Spar can cause injury or knockout without death or XP. Check Flee after a long exchange. Lethal defeat ends the life. Winning against the boar enables hunting after recovery. Longer fights and injuries reduce its value. Healing must finish even when an inn depends on income temporarily unavailable during recovery.
- **Die and inherit.** Next life keeps completed projects, discoveries, residents, incoming progress, mastery and the selected project. Half the remaining accumulated work on each unfinished building touched this life carries over. Untouched progress stays intact. Unfinished sites, workers, gear and hero XP reset. Confirm that these outcomes are understandable from the death screen.

## Screen checks

Use the [UI guidelines](Bloodlines-UI-Guidelines.md) and compare before and after screenshots.

1. Check 320×568, 360×740 and short landscape. The header, progress strip and tabs stay visible. Scroll the list with details open. If the panel replaces it, tapping the current tab restores the list. Keep the whole panel reachable without internal scrolling.
2. Select a building or craft from its details and check that the panel closes, leaving the project controls below the clock. Open **Work breakdown** for time shares, attributes, and XP. Direct training stays open after +1. Changing tabs closes details and preserves the selected project and ongoing work.
3. Tap +1 twice without reopening Lift. Check the duration for each next level. After 36 months of practice, open the target editor. Check the one-line comparison. With a pinned project, recruiting should use that project. Without one it offers a selector.
4. Check the countdown at 1×, paused and 100×. Continuous work has no countdown. A notice temporarily replaces the running title. An idle completion stays visible. Check overdue lifespan, shortfall and changing number widths.
5. Check Village Farm I and Village Housing I for +1 food and +1 housing. Plateau Farm I grants +10 food. Woodshed should name Home II. Check the guild's missing population in details.
6. Finishing Home I clears the selected row and makes Home II available in Village. A selected repeat target keeps the row through the intermediate levels. Logs show Home I when it finishes. At the stage cap or after a one-off completion, close the unavailable activity.
7. At death, center “You're DEAD!” and Next life. List each finished project once at its final Roman level. Show all inheritance below the button, then the life log. The successor starts with an empty log.

## Selected project and dev settings

Select Home I or an available craft. Use **Train** below the progress bar, then **Go** in the same row when ready. With **Loop training** off, Train runs one +1. With it on, Train rechecks after each level and stops when no drill improves the forecast. Actions highlights the recommended drill. The forecast includes skill gains during work and assumes current town and support choices. Check that choosing Workshop I during a build leaves the current work running until you press Go. Open the selected title to review its details or clear the selection. Reload restores the current drill paused.

Open Settings and dismiss it by tapping outside or pressing Escape. In the dev build, toggle **Unlock all QoL** and check that a fresh drill gains a custom target. Turn it off again to restore the mastery requirements. The toggle preserves earned mastery and ordinary prerequisites.

## Persistence and verification

Switch away while training. Return to paused work. Reload, resume and finish the level. Repeat with partial construction and an active encounter. Check separate dev and release slots. An incompatible snapshot starts a fresh world.

Run `npm test` and `npm run test:phone`. For pacing changes run `npm run balance` and review the [route comparison](../temp/analysis/progression/README.md).
