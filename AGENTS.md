# Bloodlines repository instructions

## Confirm edits and audit the result

- Before changing any file, restate the requested change and wait for the user's confirmation. Read-only inspection can proceed while you establish the scope.
- After making changes, audit the result against the request, relevant documentation, and related files. Make clear consistency fixes that fit the confirmed scope. Ask first when it is unclear whether a change belongs in scope or which file should own it.

## File responsibilities

- `content/village.ts` owns authored content and balance. `src/village/model.ts` defines the vocabulary. `src/village/game.ts` owns game rules and state transitions. `src/village/flows.ts` allocates time across activities and supports.
- `src/runtime.ts` owns clocks. `src/village/ui.ts` and `public/` own browser input and rendering. `src/village/save.ts` reads and validates saves.
- Consult [the first-life playtest notes](docs/Bloodlines-First-Life-Playtest.md) for current gameplay and acceptance checks.

## Saves and builds

- Save migrations are outside the current prototype's scope. Check the snapshot version on load. Discard a snapshot with a mismatched version and start a fresh world.
- Make changes in the source files. Use `npm run build` to regenerate the tracked release output in `dist/`. Use `npm run build:dev` for the phone playtest. GitHub Pages publishes `dist-dev/` with a separate save slot and a 100× speed option.

## Publish phone playtests

- When an approved change is ready for phone playtesting, verify the release build, commit the change and any regenerated release files, and push to the default branch. Check that the GitHub Pages deployment for that commit succeeds and share the playtest URL.
- Keep commit subjects as short as possible while still naming the specific change. Use imperative wording.
