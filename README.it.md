<h1 align="center">Filoteca 🧵</h1>

> Grazie a [@ACAsquare19](https://github.com/ACAsquare19) per le sei lingue, i formati regionali e la barra adattiva.

<p align="center"><b>Inventario dei filamenti per la stampa 3D — visivo, intelligente e offline</b></p>

<p align="center"><a href="README.md">English</a> · <a href="README.es.md">Español</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt.md">Português (Brasil)</a></p>

<p align="center">
  <img src="https://img.shields.io/badge/Windows-10%2F11%20x64-0078D6?style=flat-square&logo=windows" alt="Windows 10/11 x64" />
  <img src="https://img.shields.io/badge/License-MIT-green?style=flat-square" alt="Licenza MIT" />
  <img src="https://img.shields.io/badge/Offline-4CAF50?style=flat-square" alt="Offline" />
  <img src="https://img.shields.io/badge/Version-v2.1.1-blue?style=flat-square" alt="Filoteca 2.1.1" />
</p>

> Sviluppato da **TermuxX solutions**, Filoteca trasforma i fogli di calcolo dei filamenti in uno scaffale 3D interattivo per il laboratorio. Gestisci le bobine, tieni traccia dei consumi, pianifica il rifornimento e controlla i lavori provenienti dallo slicer.

**Filoteca 2.1.1 · Windows x64**

## 🧵 Gestione delle bobine e visualizzazione 3D

Ogni bobina è rappresentata da un modello 3D che riproduce il colore, la finitura e il filamento residuo registrato. Il volume del filamento avvolto cambia quando aggiorni l’inventario: non è una misurazione in tempo reale effettuata dalla stampante.

![Tema chiaro](docs/screenshots/gallery/01-shelf-light.png)

![Tema scuro](docs/screenshots/gallery/03-shelf-dark.png)

- Finiture opaca, lucida, seta (perlata), traslucida e glitter.
- Apri una bobina per ruotarla ed esaminarla interattivamente da ogni angolazione.
- Consulta temperature, costo al grammo, fornitore, posizione, data di acquisto e note in un’unica schermata.

![PETG Blanco nube, bobina piena](docs/screenshots/gallery/04-spool-detail.png)

![PLA Negro carbón, 87% residuo](docs/screenshots/gallery/05-spool-detail-2.png)

## 🤖 Rilevamento automatico dei lavori dello slicer

Filoteca monitora in background le cartelle temporanee degli slicer compatibili. I lavori rilevati compaiono nella **Coda slicer**, dove puoi controllare le anteprime dei piatti, il consumo stimato di filamento e le posizioni dei colori. Gli abbinamenti suggeriti tengono conto di somiglianza cromatica, marca e materiale; verifica le bobine assegnate e i pesi prima di confermare, anche per i lavori multicolore con sistemi Anycubic ACE Pro / Kobra.

![Lavori rilevati nella Coda slicer](docs/screenshots/gallery/10-companion-tray.png)

Lo slicing non equivale alla stampa. Il semplice rilevamento di un lavoro nella coda non scala filamento dall’inventario. Per registrare il consumo, scegli l’esito della stampa:

- **Stampato** — registra il consumo di filamento assegnato.
- **Fallita / parziale** — regola la percentuale per scalare una quantità proporzionale.
- **Non stampato** — scarta il lavoro senza scalare filamento.

## 📊 Statistiche del laboratorio

Esplora l’inventario con grafici ad anello interattivi per materiale (PLA, PETG, ABS, TPU ecc.) e marca, un grafico ad albero organizzato per materiale → marca → colore e indicatori di numero di bobine, peso, valore delle scorte e costo medio al grammo.

![Statistiche dell’inventario per materiale e marca](docs/screenshots/gallery/07-statistics.png)

## 🛡️ Inventario e avvisi di rifornimento

Usa lo storico dei consumi degli ultimi 30 giorni e le previsioni per programmare gli acquisti. Gli indicatori rosso, giallo e verde segnalano l’urgenza del rifornimento; la disponibilità di bobine di scorta può ridurla. Le stime dipendono dai dati disponibili e non garantiscono il completamento della stampa.

![Previsione di rifornimento](docs/screenshots/gallery/08-replenishment.png)

Aggiungi i prodotti in esaurimento ad **Acquisti**, organizza gli acquisti e gli ordini in arrivo e registra la ricezione delle bobine. Controlla quantità e budget prima di registrare gli acquisti.

![Lista degli acquisti con suggerimenti](docs/screenshots/gallery/09-shopping.png)

## 🛒 Aggiunta e modifica delle bobine

Seleziona marche, materiali e colori ricorrenti, inserisci un codice colore esadecimale o usa la palette modificabile e osserva l’anteprima 3D mentre modifichi una bobina.

![Aggiunta di una bobina](docs/screenshots/gallery/06-add-roll.png)

## 🖨️ Compatibilità con gli slicer

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/anycubic-slicer-next.png" width="90" alt="Anycubic Slicer Next" /><br />
      <b>Anycubic Slicer Next</b><p>Rileva i lavori elaborati dallo slicer e legge le posizioni dei colori, le anteprime dei piatti e le stime del materiale dai file compatibili.</p>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/orcaslicer.png" width="90" alt="OrcaSlicer" /><br />
      <b>OrcaSlicer</b><p>Rileva i lavori elaborati dallo slicer e legge le anteprime dei piatti e le posizioni multimateriale dai file compatibili.</p>
    </td>
  </tr>
</table>

Il rilevamento dipende dai file prodotti e dalla configurazione dello slicer: non invia file alla stampante e non verifica automaticamente l’avvenuta stampa.

## 🛠️ Strumenti offline per il laboratorio di stampa 3D

- **Preventivo 3D** — stima il costo del filamento di più bobine (compreso lo spurgo), l’usura della macchina, l’energia elettrica, la manodopera, il margine per stampe fallite e il profitto. Esporta i preventivi in TXT o HTML. Il risultato è una stima basata sui dati inseriti.
- **Lotti Slicer** — analizza più file `.gcode` o `.3mf`, controlla i lavori con più piatti e le scorte disponibili e invia i lavori alla Coda slicer o al preventivo, quando supportato.
- **Calcoli ed essiccazione** — stima grammi, metri e centimetri cubi in base alla densità del materiale e al diametro del filamento. Usa profili di tara delle bobine vuote o una tara misurata per calcolare il peso netto del filamento residuo a partire dalla pesata; se vuoi, applica il risultato all’inventario.
- Consulta le temperature indicative dell’ugello, del piatto riscaldato e dell’essiccazione, compresi i tempi di essiccazione. Attieniti alle specifiche del produttore del filamento.

## ⚙️ Impostazioni, lingue e valute

Configura il tema (chiaro o scuro), il colore di accento, le soglie di avviso, i tempi di rifornimento e il comportamento del companion dello slicer. L’interfaccia comprende sei lingue: English, Español, Italiano, Português (Brasil), Deutsch e Français. Consulta la [guida alle traduzioni e ai pacchetti lingua offline](docs/localization.it.md).

Scegli una valuta di visualizzazione, ad esempio COP, USD, EUR o BRL. Cambiare valuta non converte i prezzi già inseriti in base al tasso di cambio.

![Impostazioni nella precedente interfaccia in spagnolo](docs/screenshots/gallery/02-settings.png)

## 🔒 Offline e riservatezza

Le funzioni principali del laboratorio non richiedono account, abbonamenti o connessione a Internet; il database è conservato in locale. Per scaricare l’applicazione, aprire i link della community o delle donazioni e installare le dipendenze di sviluppo serve Internet. Le funzioni sperimentali (Oportunidades, Mercado Libre e slicing STL tramite MCP) non fanno parte di questa versione.

## 🚀 Primi passi (versione portatile o programma di installazione)

1. [Filoteca 2.1.1 · GitHub Releases](https://github.com/Mate1592/FILOTEK_ANYCUBIC/releases/tag/v2.1.1)
2. Windows 10/11 x64 · `Filoteca-Portable-2.1.1.exe` / `Filoteca-Setup-2.1.1.exe`
3. Avvia il file portatile senza installarlo oppure usa il programma di installazione se preferisci i collegamenti nel menu Start.

## 👥 Community e contributi

- Domande e idee: [GitHub Discussions](https://github.com/Mate1592/FILOTEK_ANYCUBIC/discussions).
- Segnalazioni di errori e richieste: [GitHub Issues](https://github.com/Mate1592/FILOTEK_ANYCUBIC/issues).

## ☕ Sostegno e donazioni

Filoteca è un progetto open source di **TermuxX solutions** per la comunità della stampa 3D di tutto il mondo. Se ti è utile in laboratorio, puoi sostenerne lo sviluppo.

- Colombia (Wompi / PSE / Nequi / Bancolombia / carte): [Wompi](https://checkout.wompi.co/l/miKi8F).
- Pagamenti internazionali: [PayPal](https://paypal.me/matec15).

## 🛠️ Sviluppo e compilazione locale

Dalla cartella principale del repository, con versioni compatibili di Node.js e npm, esegui:

```powershell
npm install
npm run dev
# Ctrl+C
npm run dist
```

Windows x64 · `release/`

## 📄 Licenza

Distribuito con licenza MIT, come dichiarato dal progetto. Il testo della licenza non è incluso in questa copia del codice sorgente.

Sviluppato da **TermuxX solutions** per la comunità maker di tutto il mondo.
