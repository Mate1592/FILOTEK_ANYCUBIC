# Translation Catalogs & Offline Language Packs

Filoteca stores its four bundled UI catalogs as separate UTF-8 JSON files under `src/shared/locales/`:

- `src/shared/locales/es.json` (Spanish — reference catalog)
- `src/shared/locales/en.json` (English)
- `src/shared/locales/pt.json` (Portuguese)
- `src/shared/locales/it.json` (Italian)

## Editing Bundled Translations

1. Edit the corresponding key(s) in `src/shared/locales/<lang>.json`.
2. Preserve all named placeholders such as `{count}`, `{grams}`, `{name}`, or `{hex}` exactly.
3. Whenever you add a new key, add it to all four JSON files.
4. Validate parity, placeholders, and references from the repository root:

```sh
python scripts/check-locales.py
npm run typecheck
npm run test:tools
```

## Optional Offline Language Pack (`translations.v1.json`)

Desktop builds support optional local translation overrides loaded at startup — 100% offline, with zero database changes.

1. Copy the four JSON files from `src/shared/locales/` into a working folder (e.g., `edited-catalogs/`) and edit the strings you want to override.
2. Generate the compact diff pack:

```sh
python scripts/make-language-pack.py edited-catalogs translations.v1.json
```

3. Close Filoteca and place `translations.v1.json` inside Filoteca's user-data folder (next to `filoteca.db`, accessible via **Settings → Open data folder**).
4. Restart Filoteca. Only modified keys are overridden; all other entries continue using the bundled catalogs.

### Safety & Validation Rules

If `translations.v1.json` fails any check (invalid UTF-8, size > 1 MiB, unknown language or key, duplicate entries, empty strings, control characters, value > 8,192 chars, or mismatched `{placeholder}` tokens), the entire pack is rejected and Filoteca falls back cleanly to its bundled catalogs. Remove or rename `translations.v1.json` and restart to restore all defaults.
