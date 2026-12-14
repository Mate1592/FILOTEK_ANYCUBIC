# Cataloghi delle traduzioni e pacchetti lingua offline

[English](localization.md) · [Español](localization.es.md) · [Italiano](localization.it.md) · [Português (Brasil)](localization.pt.md)

[Torna al README](../README.it.md)

Filoteca 2.1.1 include sei cataloghi dell’interfaccia, ciascuno in un file JSON con codifica UTF-8 nella cartella `src/shared/locales/`:

- `src/shared/locales/es.json` (spagnolo — catalogo di riferimento)
- `src/shared/locales/en.json` (inglese)
- `src/shared/locales/pt.json` (portoghese brasiliano)
- `src/shared/locales/it.json` (italiano)
- `src/shared/locales/de.json` (tedesco)
- `src/shared/locales/fr.json` (francese)

## Modificare le traduzioni incluse

1. Modifica i valori corrispondenti in `src/shared/locales/<lang>.json`.
2. Mantieni invariati tutti i segnaposto con nome, come `{count}`, `{grams}`, `{name}` e `{hex}`, compreso il numero di occorrenze. Non modificare chiavi, nomi dei prodotti o identificativi.
3. Quando aggiungi una chiave, inseriscila in tutti e sei i file JSON.
4. Dalla cartella principale del repository, verifica la corrispondenza delle chiavi, i segnaposto e i riferimenti. Con Python 3 e le dipendenze di sviluppo installate, esegui:

```sh
python scripts/check-locales.py
npm run typecheck
npm run test:tools
npm run test:localization
```

## Pacchetto lingua offline facoltativo (`translations.v1.json`)

L’applicazione desktop supporta un pacchetto locale facoltativo per sostituire i testi all’avvio, senza connessione a Internet né modifiche al database.

1. Copia i sei file JSON da `src/shared/locales/` in una cartella di lavoro (ad esempio `edited-catalogs/`) e modifica soltanto i valori testuali che vuoi sostituire. Usa i cataloghi della stessa versione dell’applicazione installata.
2. Dalla cartella principale del repository, genera un pacchetto compatto contenente solo le modifiche:

```sh
python scripts/make-language-pack.py edited-catalogs translations.v1.json
```

3. Usa **Impostazioni → Apri cartella dati** per individuare la cartella dei dati utente di Filoteca. Chiudi completamente Filoteca (anche il processo nell’area di notifica, se attivo), quindi colloca `translations.v1.json` in quella cartella, accanto a `filoteca.db`. Non sostituire né modificare il database.
4. Riavvia Filoteca. Vengono sostituite soltanto le chiavi modificate; le altre voci continuano a usare i cataloghi inclusi.

## Sicurezza e validazione

Se `translations.v1.json` non supera la validazione (UTF-8 o JSON non validi, struttura o versione del pacchetto errata, dimensione superiore a 1 MiB, lingua o chiave sconosciuta, coppia lingua/chiave duplicata, testo vuoto, caratteri di controllo non consentiti o U+FFFD, valore di oltre 8192 unità di codice UTF-16 oppure segnaposto `{placeholder}` non corrispondenti), l’intero pacchetto viene rifiutato e Filoteca usa i cataloghi inclusi. Rimuovi o rinomina `translations.v1.json` e riavvia l’applicazione per ripristinare tutte le traduzioni predefinite.

Le sostituzioni si applicano anche alle finestre di dialogo native e alle azioni dell’area di notifica, agli errori di backup, alle esportazioni dei preventivi e alle descrizioni dei materiali.

Per un pacchetto creato per una versione precedente, verifica ogni chiave e i relativi segnaposto rispetto ai cataloghi attuali. Genera nuovamente il pacchetto a partire da una copia dei cataloghi attuali. Filoteca non cerca di indovinare quali chiavi sostituiscano quelle rinominate. Un pacchetto può sostituire testi esistenti, ma non registrare una nuova lingua dell’interfaccia.
