# Bloodlines

[Play the development build](https://lulerogaming.github.io/bloodlines/). Train a hero, explore, and grow a village across generations until the town can found a guild.

## Local play

Use Node.js 24 and run `npm ci` once. The preview server listens on [localhost port 8002](http://127.0.0.1:8002/). Run one preview at a time or set `BLOODLINES_PORT` to another port.

| Build | Build command | Preview command |
| --- | --- | --- |
| Release with tests | `npm test` | `npm run preview` |
| Development with optional 100× speed | `npm run build:dev` | `npm run preview -- --dev` |

Rebuild after editing source. The preview serves generated files. Commit the release output in `dist/`. GitHub Pages builds `dist-dev/` from the default branch after tests pass.

Saves live in browser storage. Each origin has separate release and development slots. Switching devices or opening a local preview won't transfer an existing save. Opening an incompatible snapshot starts a fresh world.

## Phone checks

Run `npm run test:phone` to build the dev game and test touch controls in isolated browser contexts. It starts a temporary server on a free port and does not use your playtest save. The checks use installed Edge on Windows and Chrome elsewhere. Set `BLOODLINES_BROWSER` to `msedge` or `chrome` to choose another installed browser. The Pages workflow runs the browser-free tests. Check a physical phone for the on-screen keyboard, browser chrome and text scaling.

## Temporary previews

[Open the phone mockups and analysis](https://lulerogaming.github.io/bloodlines/temp/). See [preview organization](temp/README.md) for running and clearing experiments.

### Balance review

[Open the interactive timeline](https://lulerogaming.github.io/bloodlines/temp/analysis/progression/) or read [the progression audit](temp/analysis/progression/README.md). Both reveal the full route to the guild. For a first playthrough, start with the checklist below.

Run `npm run balance` to build the release, replay the fixed seeds and refresh `temp/analysis/progression/data.js`. Then run `npm run build:dev` and `npm run preview -- --dev` to [inspect it locally](http://127.0.0.1:8002/temp/analysis/progression/). The report works independently of playtest saves. Pages publishes the checked-in study with the dev game.

## Project notes

- [Roadmap](docs/Roadmap.md)
- [First run to the guild and what to review afterward](docs/Playthrough.md)
- [First-life playtest and acceptance checks](docs/Bloodlines-First-Life-Playtest.md)
- [Code structure and verification](docs/Bloodlines-Architecture.md)
- [UI guidelines](docs/Bloodlines-UI-Guidelines.md)
- [Growing Alderford proposal and open questions](docs/proposals/Growing-Alderford.md)
