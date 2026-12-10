# Bloodlines — First prototype specification

## Outcome

Make a playable browser prototype, usable on a phone, that takes a founder from Ashbrook to a guild hall in Dunmere. The road is interrupted by a broken bridge and a wolf at the worksite. A character can leave a partly repaired bridge or discoveries for a successor. The player can found the guild in as many lives as they need.

## Opening and travel

| Place | What the player can do |
| --- | --- |
| Ashbrook | Train, work at the mill, buy an axe, craft a spear, or sharpen the watchkeeper’s tools. |
| Greywood | Survey the timber stand, follow the wolf tracks, or travel between Ashbrook and the crossing. |
| River Crossing | Explore the abandoned ferry landing, drive off the wolf, repair the bridge, or cross into Dunmere once it opens. |
| Dunmere | Train Stewardship, Woodworking, Arms, and Athletics. Repair municipal equipment, file the bridge report, earn wages, reserve a hall, and found the guild. |

An ordinary trip along the timber track starts at three months. Each Athletics level reduces it by one month to a minimum of one. Crossing the open bridge starts at two months in either direction and also benefits from Athletics.

## Time, preparation, and activities

A new life has 60 in-game months. The Stats popover shows game speed beside time left. One month takes two real seconds and passes only while an activity is running. Travel and actions share a single activity area. Pause preserves time already spent within the current session. Reload restores completed months and pauses the activity.

Every completed action awards XP in the skill that affects its duration until that skill reaches its cap. This includes travel and a wolf encounter that ends in retreat. Woodworking covers making and repairing, Arms covers fighting, Athletics covers travel, Fieldcraft covers scouting and surveying, and Stewardship covers transactions and the charter. Training starts at two XP per month, increasing by one for every two levels already earned when the session begins, up to five when higher caps become available. Each level takes eight XP. All skills cap at level 3 in this prototype. Training can stop at a selected level or continue until it reaches the cap.

Mill work pays eight coins, enough to buy an axe. An ash spear requires gathering two timber. Both tools belong to the current character. Sharpening is a small woodworking job with a modest reward. The ferry landing has a persistent discovery about the families who once kept the crossing open. Visiting it is optional. The UI highlights activities that change the persistent world, and completed actions are hidden by default. Settings can show them again.

## Timber, bridge, and combat

Surveying the timber stand is a five-month activity. It unlocks a supply of one timber per month, doubled while the current character has an axe. Timber is represented by its supply rate. Actions that use timber show the available rate alongside gathering and crafting times. Each project gathers its own materials, then begins crafting. Gathering three timber takes three months at the base rate or one and a half months with the axe. Crafting starts when gathering ends, and the game applies completion on the next monthly tick. The survey and its supply reset at birth before the guild is founded. How the guild could preserve access to resource nodes is open.

| Bridge stage | Timber to gather | Base crafting months |
| --- | ---: | ---: |
| Clear the approach | 3 | 8 |
| Rebuild the supports | 8 | 18 |
| Lay the deck | 6 | 14 |

Rebuilding the supports requires Woodworking 2 and laying the deck requires Woodworking 1. Each Woodworking level reduces the crafting phase of a bridge stage by two months, to a minimum of one. The gathering phase depends on timber supply. The activity panel labels the current phase and shows its progress. Completed stages persist. Canceling or ending a life discards an unfinished project and its gathering progress.

One wolf blocks work on the bridge. The encounter shows health on both sides, with one exchange per elapsed month. Bringing a spear, training to Arms level 1, or following the tracks can each turn a retreat into a victory. A character who retreats can prepare and try again. A successful encounter clears the worksite for later lives.

## Handoff and founding

At the deadline, resolve work finishing that month before ending the life. The player can also choose to end a life early. The summary shows completed stages, lasting discoveries, and whether the wolf was driven away. The player can start the successor in Ashbrook or in Dunmere after visiting it. A successor starts with fresh personal skills, time, money, and standing. The axe, spear, and wolf-tracking knowledge belong to the life that acquired them.

Dunmere requires Stewardship 2, two standing, and 30 coins to reserve a hall. Players can study guild charters in Dunmere. Repairing municipal equipment earns the standing and all 30 coins. Filing the bridge report earns the standing and 20 coins, so the player can make up the difference with a paid work shift. Reserving the hall and registering the charter ends this prototype. The hall and guild outcome can be seen on reload.

## Playtest and acceptance checks

1. Reach the water from Ashbrook and find out why work is blocked. Try an unprepared encounter, then retry with a spear, Arms training, or the wolf's tracks.
2. Run out of time after finishing some bridge work. Begin another life and confirm that finished stages and the cleared approach survive, while the timber survey, personal skills, tools, and wolf-tracking knowledge reset. Visit Dunmere and choose it as the next birthplace.
3. Finish the bridge and found the guild using repairs. Repeat using the report and paid work. Reload an active task and the completed ending.
4. Try training to a target, continuous training, canceling during gathering and crafting, and completing a stage in the final month. Verify that doubling the timber supply halves gathering time and leaves crafting time unchanged.
5. On a phone, ask a first-time player what they can do next, what the current activity is producing, and what they would leave for a successor.

Auto uses Desktop above 760 pixels and Mobile on narrower screens. The header shows save status beside the Stats and Settings buttons. The Settings cog opens the layout selector, the completed-actions toggle, and the controls for ending a life or resetting the world. Desktop displays details and consistently sized controls inline. Mobile fits short action names into equal-width buttons and uses skill names for training. Selecting an action opens a fixed-height footer with scrollable details and a separate row for controls. Both layouts have separate Actions, Skills, and Achievements tabs. Switching tabs leaves the current activity running. On mobile, the header, running activity, and tabs stay in place while the selected view scrolls. Achievements shows completed milestones and the next incomplete milestone with a hint.

The playable slice uses typed definitions in `content/world.ts`. A place declares its action groups, and routes connect places. An activity declares a supported mechanic, its skill and timing, and any requirements, materials, or effects. Resource sources, project stages, encounter parameters, and milestone hints are authored in the same file. Adding an action or place that uses existing mechanics should require content edits only.

`src/rules.ts` defines the vocabulary for requirements, effects, and other game concepts. `src/game.ts` evaluates those rules against a supplied world definition, and `src/playtest.ts` binds the demo world. `src/runtime.ts` handles real elapsed time and invokes one simulation step at a time. `src/views.ts` projects the game into display data, and `src/ui.ts` handles browser events and rendering.

`src/save.ts` reads and writes snapshots. The prototype loads valid saves from the current version. An unsupported version or invalid save opens a fresh world with a notice. Migration support can be revisited once players rely on their saves. Run `npm run build` to regenerate the browser files in `dist/`.

Run `npm run build:dev` and serve `dist-dev/` over HTTP for local testing. Its Settings menu offers **100× game speed**, which advances one game month every 0.02 real seconds while enabled. The dev build saves its progress separately. GitHub Pages publishes the release files from `dist/`.
