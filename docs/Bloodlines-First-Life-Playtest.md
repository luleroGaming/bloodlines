# First-life phone playtest

A new hero starts at 16. The first life can end with discoveries and unfinished work. A completed project level should feel earned, and completing two should take effective preparation. Training and exploration should make a visible difference to the work estimate. Later lives can use completed upgrades and discoveries. The guild must remain reachable across lives.

For a first run without strategy hints, use the [playthrough checklist](Playthrough.md).

Project details show the benefit, remaining time, progress and the largest uses of time first. Locked projects can appear when their prerequisites are available to pursue. The guild stays visible. Construction uses the hero and any recruited workers. Defaults determine how supporting resources are obtained. The HUD shows estimated life remaining. Activity details show XP earned with the current supports and which attributes directly improve speed or production.

## Workers

Recruit from the Village by paying a one-time gold fee or by spending time persuading the worker once the hero meets their Charisma requirement. Town prerequisites determine who can be recruited. Partial progress toward paying and persuading is tracked separately. The recruitment preview compares starting a chosen project now with recruiting first and then building it, using current skill and support rates. Each worker can join once per life. The entire crew helps on each construction project the hero takes on, including the guild. Each worker adds a fixed amount of labor set by their quality. Hero attributes and tools scale the hero’s own output. Construction still needs its usual materials and supports.

The crew is lost when the hero dies. The next hero can recruit the same workers again if the requirements still hold. Early helpers should contribute modestly. A skilled crew should take considerable gold or Charisma. Recruitment costs and contributions are first-pass balance values.

Try hiring the same worker by each method in comparable fresh worlds. Track the XP gained from earning gold as well as the time to pay. Check that the recruit helps a second project and that the successor starts without the crew.

## Founder pacing

The Explore tab lists places by name. Each detail panel leads with what the discovery unlocks and distinguishes immediate rewards from benefits that require construction or victory in combat.

Count any activity that grants a permanent bonus as a project. In Explore, scouting the spring, orchard and clearing can be quick because it reveals further work. The clearing opens the Deep woods expedition. Completing it takes most of an ordinary founder’s life and grants all successors 70% more base wood yield.

With the estimated 480 months and default supports, starting a village building immediately should leave partial progress. The automated scenarios train Strength for 40 months before Home I. For two upgrades, they train Strength and Dexterity for 40 months each, then build Workshop I before Home I. On a phone, use repeated +1 level actions or stop partway through a level. A shorter life can interrupt either plan.

## Combat

Combat alternates automatic attacks. Defeat in a lethal encounter ends the life. Surviving injuries requires recovery, and sparring can end in a knockout. Sparring lets you try combat without risking the hero’s life. It grants no progression reward. A boar victory qualifies that hero to hunt for gold. Slower victories and injuries reduce its value as a job.

## Phone checks

Check the [UI guidelines](Bloodlines-UI-Guidelines.md). Compare all five badges on Hero and Glossary with those in activity details.

Upgrade buttons, details and pinned comparisons show the next level in Roman numerals. After Home I finishes, check that the open footer shows Home II and Info → Logs lists Home I. Check Village Farm I and Village Housing I. Their hints show +1 food and +1 housing. Plateau Farm I shows +10 food.

Close the inspected activity’s footer when it leaves the activity list, including at the current stage cap. Finishing another activity leaves the inspected one open.

Under Actions, tap a star beside a work or rest activity to set the default for its resource. A filled star marks the current choice. The footer star names the resource in its accessible label. Check that changing a default updates estimates without starting that activity or resuming a paused clock.

At death, center “You're DEAD!” and Next life. List each project completed this life once at its final level. Inheriting Home I and finishing two upgrades shows Home III. One-time discoveries use their names. List inherited settlement stats, total builds, discoveries, residents, retained work, pinned project and mastery below the button, then the life log. The successor keeps permanent gains and starts a fresh summary.

The HUD shows time past the lifespan estimate once it is exceeded. The project warning shows how far the projected finish falls beyond that estimate. Village starts with capacity figures. Open Info → Logs for this life’s events, newest first, then permanent builds, places, residents and mastery. Check both lists at death. A successor starts with an empty log and inherits the permanent gains.

The activity strip doubles as the status area. Completion messages stay visible while idle. During activity, notices briefly replace the title while progress and controls remain available. Check that the tabs stay put when a level finishes.

Scroll the activity list with the footer open at 320×568 and 360×740. Check that the progress bar and tabs stay visible. When fewer than two rows fit, details replace the game list. Keep the header, progress bar and tabs visible. Starting work keeps details open. When details replace the list, tapping the current tab restores it. Verify the real-time estimate alongside the progress bar at 1×, paused and 100×. It uses the current rate for the remaining work or XP. Continuous activities have no countdown. The pinned row shows preparation and project icons together before their combined duration.

Use short English labels. The activity panel grows to fit all details without internal scrolling. Check the footer in portrait and side panel on short landscape screens. Scroll to the last activity and change selection within the tab. Switch tabs and check that the panel closes without stopping work or clearing the pin. The guild population requirement belongs in guild details. Check the +1 level estimate beside the time split. Start training, watch the estimate decrease, then check it updates for the next level. Tap +1 again in the same footer. The target icon toggles a level field below the title row. Closing the footer leaves the activity running.

At 320px, check that changing months, age and clock speed leaves HUD labels and tabs in place. Check population and capacity in Village and elapsed time in Settings. Start, Target, Pin and Close share the title row. From the first session, +1 level trains to the next level and stops. A custom target unlocks after 36 months of practice. A pinned comparison fits on one line with the project name, total duration including preparation and signed difference from starting now. Negative means faster.

Pin Home I in its details, reload and compare the two recruitment methods and Strength training. Check the next level before target training unlocks and change the target after 36 months of practice. The comparison uses current rates and remaining work, includes preparation time and shows the net gain or loss. It does not predict further level gains during construction. Replace the pin with Spring, check Endurance training, then finish the exploration. A pin persists across lives and clears when the pinned site or building level is complete. Without a pin, recruitment retains the project selector.

## Persistence and verification

Switch away from the page while training. Returning should show paused work. Reload, resume and finish the level. Repeat with a pinned project, partial construction and an active encounter. The development slot is separate from the release slot. A version mismatch starts a fresh world.

Run `npm test` for deterministic scenarios, including both [guild routes](../tests/guild-routes.test.mjs). Run `npm run test:phone` for automated browser checks. Use an isolated browser profile for manual fresh-world comparisons.
