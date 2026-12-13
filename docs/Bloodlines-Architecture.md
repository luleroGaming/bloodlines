# Bloodlines architecture

## Follow an activity

1. [Village](../content/village.ts) assembles the playable definition. [Activity definitions](../content/activities/) own rewards, requirements, available methods and costs. [Progression](../content/progression.ts) owns the shared balance values.
2. [Eligibility](../src/game/eligibility.ts) distinguishes discovery, availability by method and unmet requirements. [Targets](../src/game/targets.ts) defines available training and repeat goals, validates them and estimates time to a level. The footer, start command and save reader share these rules.
3. [Planning](../src/game/planning.ts) evaluates a profile with the current hero and crew, converts costs to monthly rates and asks [the flow solver](../src/game/flows.ts) how to divide time between the main activity and its supports. A quote describes the current rates. A pinned comparison also projects preparation XP and new workers before quoting the project again.
4. [Commands](../src/game/commands.ts) start work, pin projects, change defaults and equip gear. [Simulation](../src/game/simulation.ts) advances to the next event, awards progress, then recalculates rates. [Town](../src/game/town.ts) handles monthly population changes, resident arrivals and guild approval. [Combat](../src/game/combat.ts) resolves turn events and hands recovery to the simulation.
5. [State](../src/game/state.ts) creates the world, handles succession and exposes state queries. [Model](../src/game/model.ts) defines content and snapshot types. [Shared names](../content/names.ts) keep requirement messages, buttons and logs consistent.

## Browser and storage

| File under `src/ui/` | Responsibility |
| --- | --- |
| `main.ts` | Connect input, clocks, navigation and screen refreshes |
| `activity-list.ts` | Render Village, Actions and Explore lists and resource defaults |
| `hud.ts` | Render age, activity, notices and real-time countdowns |
| `panel.ts` | Manage the inspected activity, chosen method, target editor and action buttons |
| `activity-details.ts` | Render estimates, time split, and XP from a game quote |
| `project-preview.ts` | Display the cost of training or recruiting before a project |
| `info.ts` | Render Hero, Logs, Glossary and inheritance |
| `presentation.ts` | Format durations, titles and time shares, and build accessible icons and common controls |
| `storage.ts` | Read and write the correct local storage slot for the build |

Keep DOM, storage and clock wiring outside gameplay. The browser reads state and calls game commands for mutations. [Runtime](../src/runtime.ts) provides an elapsed-time clock for work and a separate fixed-step clock for combat. It has no game rules. Hiding the document pauses the clocks and saves. Loading restores the activity in a paused state.

[Save decoding](../src/save.ts) checks snapshot version, content references and state consistency. The browser starts a new world if decoding fails. Development and release slots retain their original keys, including the `content1` prefix. The legacy `content1.html` entry redirects old bookmarks to the current game.

## Adding an activity

Define the gate and its display information together in content. Visibility controls discovery. A visible activity can still be locked. Use the game queries for the available methods, missing prerequisites, costs and training options. Recheck eligibility when executing a command.

Test the locked, available and completed states. Check what survives a new life and round-trip any new persistent fields through the save reader. When snapshot structure becomes incompatible, bump the version.

## Verification

Run `npm test` for the browser-free TypeScript check, the tracked release build and the tests in `tests/`. Run `npm run test:phone` for the development build and touch interactions in isolated browser contexts. See [local setup](../README.md), [first-life checks](Bloodlines-First-Life-Playtest.md) and [UI guidelines](Bloodlines-UI-Guidelines.md).
