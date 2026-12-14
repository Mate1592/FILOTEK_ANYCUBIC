# Translation catalogs and offline language packs

[English](localization.md) · [Español](localization.es.md) · [Italiano](localization.it.md) · [Português (Brasil)](localization.pt.md)

[Back to README](../README.md)

Filoteca 2.1.2 includes six UI catalogs as separate UTF-8 JSON files under `src/shared/locales/`:

- `src/shared/locales/es.json` (Spanish — reference catalog)
- `src/shared/locales/en.json` (English)
- `src/shared/locales/pt.json` (Brazilian Portuguese)
- `src/shared/locales/it.json` (Italian)
- `src/shared/locales/de.json` (German)
- `src/shared/locales/fr.json` (French)

## Editing bundled translations

1. Edit the corresponding value(s) in `src/shared/locales/<lang>.json`.
2. Preserve all named placeholders, including `{count}`, `{grams}`, `{name}` and `{hex}`, exactly, including their number of occurrences. Keep keys, product names and identifiers unchanged.
3. When adding a key, add it to all six JSON files.
4. From the repository root, validate key parity, placeholders and references. With Python 3 and the development dependencies installed, run:

```sh
python scripts/check-locales.py
npm run typecheck
npm run test:tools
npm run test:localization
```

## Optional offline language pack (`translations.v1.json`)

Desktop builds support optional local translation overrides loaded at startup, without internet access or database changes.

1. Copy the six JSON files from `src/shared/locales/` to a working folder (for example, `edited-catalogs/`) and edit only the text values you want to override. Use catalogs from the same version as your installed application.
2. From the repository root, generate a compact pack containing only the changes:

```sh
python scripts/make-language-pack.py edited-catalogs translations.v1.json
```

3. Use **Settings → Open data folder** to locate Filoteca's user-data folder. Quit Filoteca completely (including its system tray process, if enabled), then place `translations.v1.json` in that folder, next to `filoteca.db`. Do not replace or edit the database.
4. Restart Filoteca. Only the modified keys are overridden; all other entries use the bundled catalogs.

## Safety and validation

If `translations.v1.json` fails validation (invalid UTF-8 or JSON, wrong pack structure or version, size above 1 MiB, unknown language or key, duplicate language/key pair, empty text, disallowed control characters or U+FFFD, value longer than 8,192 UTF-16 code units, or mismatched `{placeholder}` tokens), the entire pack is rejected and Filoteca uses its bundled catalogs. Remove or rename `translations.v1.json` and restart to restore all default translations.

Overrides also apply to native dialogs and system tray actions, backup errors, quote exports and material descriptions.

For a pack made for an earlier version, check each key and its placeholders against the current catalogs. Rebuild the pack from a copy of the current catalogs. Filoteca does not guess replacements for renamed keys. A pack can override existing text; it cannot register a new UI language.
