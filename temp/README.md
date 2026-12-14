# Temporary previews

Put each disposable prototype or analysis in its own folder under `temp/` with an `index.html`. The development build publishes HTML, CSS and JavaScript from here at `/bloodlines/temp/<folder>/` on GitHub Pages. Keep this folder free of private data. Nothing here ships in the release build.

Run `npm run build:dev` and `npm run preview -- --dev` to preview at `http://127.0.0.1:8002/temp/<folder>/`. Use a separate page and synthetic state for game mockups. Keep saves and the live game untouched.

Delete a preview folder when the decision is made. The next dev build drops it automatically. Move lasting decisions to the roadmap or guidelines before clearing a preview.
