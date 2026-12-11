# AlreadyOn product website

The public site at https://alreadyontv.com/ is maintained in this repository.
Application source and releases remain in [AlreadyOnTV/AlreadyOn](https://github.com/AlreadyOnTV/AlreadyOn).
Server Install has Windows-first and Linux tabs; existing Linux section bookmarks
remain supported. The Latest Stable release provides Windows, Linux and Android
downloads. Keep Nightly builds accessible from the full release list. Windows
installers are currently unsigned. Preserve the publisher warning and optional
FFmpeg source download guidance.

## Editing and validation

Edit pages and assets in `website/`. Run `npm ci` and
`npx playwright install --with-deps --only-shell chromium` to install the site
test tools. Run `npm run format` to format HTML, CSS and JavaScript, and `npm test`
to build the site and check navigation, links and screenshots in Chromium.
`npm run build` alone validates local links and writes `_site/`; serve that
directory with a local static server to preview it.

Pushes to `main` build, validate and publish to GitHub Pages. Pull requests run
the same site checks without publishing. Publication is independent of
application releases and deployments. Update screenshots using disposable
synthetic fixtures; see [their provenance](website/assets/screenshots/README.md).
