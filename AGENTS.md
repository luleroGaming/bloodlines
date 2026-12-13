# Bloodlines repository instructions

## Scope and maintenance

- Treat necessary maintenance as part of the task. Remove code made obsolete by the change and clearly unused code in the affected area. Update related specifications, tests, and generated files as needed. Check neighboring modules for misplaced rules and inconsistent behavior.
- Use the user's approved direction for routine implementation and cleanup. Ask when a consequential design decision is unclear, a change would alter an established contract beyond the request, or the work would expand into a broad rewrite.
- Audit the result against the request, current specification, tests, and related code. If they disagree, identify the discrepancy and resolve it using the confirmed design intent.

## Architecture

- Authored content and balance live in `content/`. The game layer owns gameplay eligibility, state transitions, and queries. Keep a rule in one place when multiple callers need it. Generalize when it removes actual duplication or gives a rule a clear owner.
- The browser owns input, rendering, storage access, and clock wiring. Keep clock mechanics independent of game rules. Save decoding and validation belong at the persistence boundary.
- Game logic lives in `src/game/` and browser code in `src/ui/`, with clock utilities in `src/runtime.ts` and browser assets in `public/`. Use these boundaries to decide where code belongs as the modules evolve.
- Use the [first-life playtest notes](docs/Bloodlines-First-Life-Playtest.md) for current intent and acceptance checks. [Growing Alderford](docs/Bloodlines-Early-Game-Guide.md) describes a proposed founder arc.

## Verification

- Run relevant tests after changes. Check affected phone UI interactions at a phone-width viewport. For first-life balance work, report the scenarios tested and use the guild routes to verify reachability across lives.

## Saves and builds

- Save migrations are outside the current prototype's scope. Check the snapshot version on load. Discard a snapshot with a mismatched version and start a fresh world.
- Make changes in the source files. Use `npm run build` to regenerate the tracked release output in `dist/`. Use `npm run build:dev` for the phone playtest. GitHub Pages publishes `dist-dev/` with a separate save slot and a 100× speed option.

## Publish phone playtests

- When an approved change is ready for phone playtesting, verify the release build, commit the change and any regenerated release files, and push to the default branch. Check that the GitHub Pages deployment for that commit succeeds and share the playtest URL.
- Use a short imperative commit subject that names the change.
