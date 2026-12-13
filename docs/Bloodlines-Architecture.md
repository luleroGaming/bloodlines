# Bloodlines architecture

## Where a change belongs

- `content/village.ts` defines activities, requirements, rewards and encounters. `content/progression.ts` holds shared progression and balance values.
- `src/game/model.ts` defines content and snapshot types. `state.ts` owns the life cycle and shared state queries.
- `game/eligibility.ts` checks requirements, discovery and unlocks. `planning.ts` estimates activity costs, progress and project comparisons. `flows.ts` solves material supply.
- `game/commands.ts` handles choices, defaults, pins and equipment. `simulation.ts` advances work and completes activities. `town.ts` handles migration and guild access. `combat.ts` resolves encounters.
- `src/save.ts` validates snapshots against the version and current content. The browser handles storage and starts a fresh world when decoding fails.
- `src/runtime.ts` measures elapsed time and fixed steps. Its callbacks tell the clocks when to stop.
- `src/ui/main.ts` connects navigation, storage, clocks and input. `panel.ts` renders activity details, `info.ts` renders read-only views and `presentation.ts` provides shared DOM and formatting helpers.

The UI reads state and calls game commands for mutations. Keep DOM elements, event handlers, formatting and storage access in the browser layer. Shared names used in requirement messages, logs and buttons live in `content/names.ts`. The game and content must compile without browser APIs under `tsconfig.game.json`.

## Adding an activity

Define the gate and its display information together in content. Visibility controls discovery. A visible activity can still be locked. Use the game queries for the available methods, missing prerequisites, costs and training options. Recheck eligibility when executing a command.

Test the locked, available and completed states. Check what survives a new life and round-trip any new persistent fields through the save reader. When snapshot structure becomes incompatible, bump the version.

## Verification

Run `npm test` to check the browser boundary, rebuild the tracked release and run the simulation and clock tests. Run `npm run build:dev` and `npm run preview -- --dev` for the accelerated phone build. The builds use separate storage keys. Check the [first-life scenarios](Bloodlines-First-Life-Playtest.md) and [UI guidelines](Bloodlines-UI-Guidelines.md) when changing progression or controls.
