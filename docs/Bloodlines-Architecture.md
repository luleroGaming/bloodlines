# Bloodlines architecture

Bloodlines separates the authored world, the rules that simulate it, and the clock that drives the simulation. The browser connects those pieces to rendering, input, and storage. This lets a content edit use the same rules in both layouts and lets the rules run against a small test world without a browser.

## Code map

| Layer | Files | Responsibility |
| --- | --- | --- |
| Game data | [world.ts](../content/world.ts) | Defines places, routes, skills, activities, resources, projects, encounters, milestones, and balance. It supplies the IDs and text specific to Bloodlines. |
| Game rules | [rules.ts](../src/rules.ts), [game.ts](../src/game.ts) | Defines the typed vocabulary and evaluates it. Owns the state, action eligibility, durations, monthly progress, completion effects, life resets, and validation of saved state. |
| Composition | [playtest.ts](../src/playtest.ts) | Passes the Bloodlines world definition to `createGame` and exposes the types for this particular world. |
| Runtime | [runtime.ts](../src/runtime.ts) | Converts real elapsed time into game-month steps. Owns pause, resume, speed, and the fractional month used to draw progress. Its caller supplies the step function. |
| Browser | [views.ts](../src/views.ts), [ui.ts](../src/ui.ts), [public/](../public/) | Projects state into action groups, milestones, and encounter details. Renders them in Desktop and Mobile, handles input, and supplies browser timestamps to the runtime. |
| Storage | [save.ts](../src/save.ts) | Reads and writes JSON in browser storage. The rules decide whether a decoded snapshot is valid. |

`world.ts` imports the rule vocabulary as TypeScript types. `game.ts` receives the actual world definition through `createGame`. The type parameters tie references such as an action's skill or prerequisite to the keys in the supplied content. The runtime depends on a duration and a callback, so it can also run with a test clock or a different game speed.

## Where a change belongs

- **Add a place, activity, or milestone.** Edit the world data. For example, declare a workshop activity with a place, skill, duration, and optional requirements, material, and effects. The place's action groups determine where it appears, and both layouts use the same action and offer.
- **Add a new mechanic.** Extend the shared vocabulary and interpreter in `rules.ts` and `game.ts`. For example, a recipe that consumes several inputs would need a rule for how their gathering times combine. The current material requirement describes one resource per work phase.
- **Change real-time pacing.** Put the clock behavior in `runtime.ts`. Put the base month duration in the world data. Game rules still advance one in-game month at a time, even when the clock can process several months in a single browser update.
- **Change how information is displayed.** Put domain-to-display queries in `views.ts`, and layout, controls, and DOM work in the browser layer. Use the same rule queries for availability, completion, and hints so UI and gameplay agree.

## An action through the layers

The bridge action in `world.ts` declares a staged project, its skill, and its prerequisites. `game.ts` uses that definition to quote the current stage, including gathering and crafting time, and checks whether the action can start. `views.ts` supplies the current stage's title and description. Once the player starts the action, the runtime calls the monthly step as time elapses. The rules award XP and record the completed stage, and the browser saves and redraws the resulting state.

## Saves and builds

A save stores the world and current life in a versioned snapshot. Valid snapshots from the current version resume with any active action paused. An unsupported or invalid snapshot starts a fresh world. Historical migrations are optional during the prototype. Revisit that policy when players rely on their saves.

`npm run build` generates `dist/`, which GitHub Pages publishes. `npm run build:dev` generates `dist-dev/` with the 100× speed option and a separate save slot. Both builds use the same game data and rule implementation.

When checking a boundary change, try adding a small action or location through content alone. For rule or runtime changes, compare both founding routes and check that pause, resume, and reloading an active job still work.
