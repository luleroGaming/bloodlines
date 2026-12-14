# Temporary previews

[Open the preview list](https://lulerogaming.github.io/bloodlines/temp/). The development build lists two kinds of disposable work.

| Folder | Contents |
| --- | --- |
| `mockups/<name>/` | Interactive UI experiments with isolated state |
| `analysis/<name>/` | Measurements, generated data, reports and written findings |

Give each preview a lowercase, hyphenated folder name and an `index.html`. Add a `README.md` for longer notes. The dev build publishes the HTML, CSS and JavaScript inside these folders at `/bloodlines/temp/<category>/<name>/`. Keep private files out. The release build excludes previews.

Run `npm run build:dev` and `npm run preview -- --dev` to [inspect the list locally](http://127.0.0.1:8002/temp/). Run `npm run balance` to regenerate the progression data from the release simulator.

When clearing a preview, first move any lasting decisions to the roadmap or guidelines. Remove references in documentation as needed. The next dev build drops its listing and any old playtest redirects. Game builds and tests also work with the entire folder absent.
