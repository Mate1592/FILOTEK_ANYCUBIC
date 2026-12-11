# Translation catalogs

The renderer and Electron main process share the four JSON files in `src/shared/locales`. Edit the value for the relevant key. Keep named placeholders, leading or trailing spaces in sentence fragments, and product names. Add a key to all four files when introducing new text. Use complete messages for counts and interpolated values. The stored names of spools, models and slicer profiles are user data.

Use `message(key, vars)` for the current language or `translate(key, language, vars)` when the caller selects it. If a translation is missing, the bundled Spanish value is used. If the key is unknown, the key itself is displayed. The existing Portuguese UI retains its historical fallback text where no Portuguese translation was available.

To add a language, extend `Language`, register its catalog in `src/shared/messages.ts`, add it to the language selectors, and include it in the checks and Electron language list. Review quote exports, native dialogs, tray actions and formatting with the new locale.

Run from the repository root with Python 3 and Node 24:

```sh
python scripts/check-locales.py
npm run test:localization
node --import ./scripts/localization-test-loader.mjs scripts/test-replenishment.mjs
node --import ./scripts/localization-test-loader.mjs scripts/test-workshop-tools.mjs
node --import ./scripts/localization-test-loader.mjs scripts/test-gcode-advanced.mjs
```

For a release, use the existing lockfile and build scripts: `npm ci`, then `npm run build`. Test the packaged Windows application with a disposable profile. Switch languages with a spool card and Restock visible, open the tray menu, export a quote, and check native backup dialogs. Exercise Restock with insufficient history and with a pending order.

## Optional language pack

Desktop builds with language-pack support can load local text overrides on startup. To prepare a pack, copy the four JSON catalogs from the target source version to an editing directory. Change the values there, then run:

```sh
python scripts/make-language-pack.py edited-catalogs translations.v1.json
```

With the application closed, keep a copy of the previous pack and place the generated file in the Electron user-data directory, beside the database. Restart the application. The pack contains only changed entries. All other entries use the built-in catalogs. Unknown keys or languages, duplicate rows, invalid UTF-8, empty values, changed placeholder counts and files larger than 1 MiB invalidate the entire pack. The app loads its defaults if validation fails. Rename the pack and restart to restore all bundled text. This mechanism only updates existing messages, runs offline and does not change the database.
