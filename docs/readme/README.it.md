<h1 align="center">Filoteca 🧵</h1>

<p align="center">
  <b>Inventario di Filamenti per Stampa 3D — Visivo, Intelligente e Pensato per l’Uso Offline</b>
</p>

<p align="center">
  <a href="../../README.md">🇺🇸 English</a> · <a href="README.es.md">🇪🇸 Español</a> · <a href="#">🇮🇹 Italiano</a> · <a href="README.pt.md">🇧🇷 Português</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Windows-10%2F11%20x64-0078D6?style=flat-square&logo=windows" alt="Windows 10/11 x64" />
  <img src="https://img.shields.io/badge/Licenza-MIT-green?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/100%25-Offline-4CAF50?style=flat-square" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Versione-v2.1.2-blue?style=flat-square" alt="Version" />
</p>

> Sviluppato da **TermuxX solutions** — Un'applicazione desktop moderna che trasforma i classici fogli di calcolo dei filamenti in uno scaffale 3D interattivo per il tuo laboratorio. Gestisci le bobine visivamente, controlla il consumo registrato, ricevi avvisi di rifornimento e sincronizza automaticamente con il tuo slicer.

---

## 🧵 Gestione Bobine e Visualizzazione 3D

Ogni bobina del tuo inventario viene renderizzata come un **modello 3D realistico** che riflette il colore reale, la finitura del materiale e il livello di filamento rimanente. La visualizzazione utilizza i dati registrati nell’inventario.

<table>
<tr>
<td width="50%">

### ☀️ Modalità Chiara
![Scaffale Modalità Chiara](../screenshots/gallery/01-shelf-light.png)

</td>
<td width="50%">

### 🌙 Modalità Scura
![Scaffale Modalità Scura](../screenshots/gallery/03-shelf-dark.png)

</td>
</tr>
</table>

- **Livello di Filamento** — La bobina 3D riflette il peso rimanente registrato nel tuo inventario.
- **Finiture Autentiche dei Materiali** — Ogni bobina viene resa con la sua finitura reale: opaca, lucida, seta (perlata), traslucida o glitter.
- **Ispezione Interattiva a 360°** — Fai clic su qualsiasi bobina per aprire la vista dettagliata, ruotarla ed esaminarla da ogni angolazione con inerzia fluida.
- **Dettagli Completi della Bobina** — Temperature, costo al grammo, fornitore, posizione fisica in laboratorio, data di acquisto e note — tutto a colpo d'occhio.

<table>
<tr>
<td width="50%">

![Dettaglio Bobina — PETG Blanco Nube 100%](../screenshots/gallery/04-spool-detail.png)

</td>
<td width="50%">

![Dettaglio Bobina — PLA Negro Carbón 87%](../screenshots/gallery/05-spool-detail-2.png)

</td>
</tr>
</table>

---

## 🤖 Rilevamento Automatico dello Slicer

Filoteca monitora in background le cartelle configurate dello slicer. Quando rileva un file di slicing compatibile, il lavoro appare nella **Coda Slicer** senza esportazione manuale.

![Coda Slicer — Lavori Rilevati Automaticamente](../screenshots/gallery/10-companion-tray.png)

- **Rilevamento in Background** — I lavori rilevati appaiono nella coda. Un badge `Coda Slicer (2)` indica i lavori in sospeso.
- **Abbinamento Automatico dei Colori** — Filoteca suggerisce le bobine compatibili quando possibile, in base a colore, marca, materiale e altri criteri dell’inventario.
- **Supporto Multicolore** — Tracciamento del peso stimato del filamento per slot nei file di slicing multimateriale compatibili.
- **Decidi Tu Cosa Conteggiare** — I lavori in coda vengono scalati quando ne confermi l’utilizzo:
  - ✅ **"Stampato"** — Usa i grammi stimati registrati per scalare le scorte delle bobine abbinate.
  - ⚠️ **"Fallita / Parziale"** — Regola la percentuale effettivamente utilizzata.
  - ❌ **"Non Stampato / Scarta"** — Nessuna detrazione, lavoro archiviato.

---

## 📊 Statistiche e Analisi del Laboratorio

Una dashboard analitica integrata ti offre una visione completa del tuo inventario con grafici interattivi e indicatori chiave di prestazione.

![Dashboard Statistiche — Materiali, Marche e KPI](../screenshots/gallery/07-statistics.png)

- **Distribuzione per Materiale** — Visualizza la ripartizione del tuo inventario per tipo di filamento (PLA, PETG, ABS, TPU, ecc.) con grafici a ciambella interattivi.
- **Panoramica Marche** — Confronta il peso rimanente dei filamenti per marca.
- **KPI del Laboratorio** — Numero totale di bobine, peso totale in magazzino, valore complessivo dell’inventario (nella tua valuta locale) e costo medio al grammo per bobine con prezzo e peso iniziale positivi.
- **Mappa ad Albero (Treemap)** — Visualizza le bobine con filamento residuo organizzate per materiale → marca → colore.

---

## 🛡️ Inventario Intelligente e Avvisi di Rifornimento

Pianifica gli acquisti con stime di rifornimento e avvisi basati sui consumi quando sono disponibili informazioni sufficienti.

![Previsione Intelligente di Rifornimento](../screenshots/gallery/08-replenishment.png)

- **Previsione dei Consumi** — Stima l’esaurimento per prodotto dai consumi degli ultimi 30 giorni, passando a 90 giorni o a una stima manuale quando disponibile.
- **Avvisi a Semaforo** — 🔴 Critico (ordina ora), 🟡 In esaurimento (pianifica), 🟢 Pronto (tutto ok); indica anche ordini in arrivo o dati insufficienti.
- **Rilevamento Bobine di Scorta** — Hai già una bobina sigillata di ricambio? Filoteca la rileva e adatta l'urgenza.
- **Lista della Spesa in Un Clic** — Aggiungi le bobine con scorte basse direttamente alla tua lista acquisti.

![Lista della Spesa con Suggerimenti Automatici](../screenshots/gallery/09-shopping.png)

---

## 🛒 Aggiungi e Modifica Bobine

Registra rapidamente nuove bobine con chip rapidi per le marche, palette colori esadecimale, preset di materiale e un'anteprima 3D dal vivo che si aggiorna mentre scrivi.

![Finestra Aggiungi Nuova Bobina](../screenshots/gallery/06-add-roll.png)

---

## 🖨️ Compatibilità con gli Slicer

<table>
  <tr>
    <td align="center" width="50%">
      <img src="../assets/anycubic-slicer-next.png" width="90" alt="Anycubic Slicer Next Gen" />
      <br /><br />
      <b>Anycubic Slicer Next Gen</b>
      <br />
      <code>Rilevamento file dello slicer</code>
      <p>Rilevamento di file di slicing compatibili, slot multicolore, anteprime quando disponibili e stime del materiale.</p>
    </td>
    <td align="center" width="50%">
      <img src="../assets/orcaslicer.png" width="90" alt="OrcaSlicer" />
      <br /><br />
      <b>OrcaSlicer</b>
      <br />
      <code>Rilevamento file dello slicer</code>
      <p>Rilevamento di file di slicing compatibili, slot multimateriale, anteprime dei piatti quando disponibili e stime del materiale.</p>
    </td>
  </tr>
</table>

Il rilevamento dipende dai file compatibili e dalle cartelle monitorate; non è garantita la compatibilità con tutte le versioni dello slicer o configurazioni della stampante.

---

## 🛠️ Strumenti Offline per il Laboratorio 3D

Filoteca 2.x include una suite dedicata di utilità offline per semplificare la gestione e la redditività del tuo laboratorio di stampa 3D:

- **💰 Calcolatore di Costi e Preventivi** — Stima i costi del filamento (supporto multi-bobina e spurgo), usura della macchina, consumo elettrico (potenza e tariffa kWh personalizzabili), manodopera, margine di rischio e ricarico di profitto. Esporta preventivi professionali pronti per i clienti in testo o HTML formattato senza internet. Se un materiale con consumo registrato ha entrambi i campi del prezzo vuoti, è richiesta una conferma prima di copiare o salvare il preventivo.
- **📦 Ispettore Lotti Slicer** — Trascina più file compatibili `.gcode` o `.3mf` contemporaneamente. Analizza lavori multi-piatto, verifica il consumo cumulativo rispetto al tuo inventario reale, individua carenze di scorte prima di avviare lunghe stampe e invia i lotti direttamente alla Coda Slicer o al calcolatore di preventivi.
- **⚖️ Calcoli Fisici del Filamento e Stimatore con Bilancia (Tara)** — Stima le conversioni tra grammi, metri e centimetri cubi ($cm^3$) usando densità predefinite per 11 materiali (PLA, PETG, ABS, ASA, TPU, PA/Nylon, PC, ecc.) e un profilo generico. Pesa le bobine parziali e sottrai la tara predefinita del rocchetto vuoto (Bambu Lab, Prusament, eSUN, SUNLU, Polymaker, Elegoo, Anycubic) per stimare e aggiornare il peso netto in un clic.
- **🌡️ Guida Termica e di Essiccazione** — Tabella di riferimento immediata per temperature di estrusione, piatto riscaldato, essiccazione e durata in ore per i profili dei materiali inclusi.

---

## ⚙️ Impostazioni Completamente Personalizzabili

Configura tema, colore di accento, lingua, soglie di avviso, tempi di rifornimento e comportamento del companion dello slicer — tutto da un pannello pulito e intuitivo.

![Pannello Impostazioni](../screenshots/gallery/02-settings.png)

---

## 🌍 Multi-Lingua, Valuta Locale e Temi

- **6 Lingue Integrate** — English 🇺🇸, Español 🇨🇴, Português 🇧🇷, Italiano 🇮🇹, Deutsch 🇩🇪 e Français 🇫🇷. [Guida alle traduzioni](../localization/localization.it.md).
- **Supporto Valuta Locale** — COP (\$), USD (\$), EUR (€), BRL (R\$) e altro.
- **Modalità Scura e Chiara** — Un'estetica maker curata e progettata per il tuo laboratorio.

---

## 🔒 Archiviazione Locale e Uso Offline

I dati delle bobine, i prezzi e lo storico del laboratorio sono salvati localmente sul PC. L’uso di base dell’inventario non richiede account, servizi cloud o abbonamenti. Link esterni, download e contenuti online facoltativi possono richiedere internet.

---

## 🚀 Download per Windows 10/11 x64

Windows x64 è la piattaforma di compilazione prevista. Esegui un backup prima di cambiare versione o variante di distribuzione; verifica compatibilità e comportamento di backup/ripristino nel tuo ambiente.

- **[Programma di installazione · consigliato](https://github.com/Mate1592/FILOTEK_ANYCUBIC/releases/download/v2.1.2/Filoteca-Setup-2.1.2.exe)**. Installa Filoteca una volta e avvialo dal menu Start.
- **[Portatile](https://github.com/Mate1592/FILOTEK_ANYCUBIC/releases/download/v2.1.2/Filoteca-Portable-2.1.2.exe)**. Fai doppio clic per avviare senza installazione. I file vengono estratti automaticamente a ogni avvio, quindi può richiedere più tempo.

---

## 👥 Community e Contributi

- **Discussioni e Idee:** [GitHub Discussions](https://github.com/Mate1592/FILOTEK_ANYCUBIC/discussions)
- **Segnalazione Bug e Suggerimenti:** [GitHub Issues](https://github.com/Mate1592/FILOTEK_ANYCUBIC/issues)
- **Collaboratori:** Un ringraziamento speciale a [@ACAsquare19](https://github.com/ACAsquare19) per il contributo alle 6 lingue, ai formati regionali e alla barra degli strumenti adattiva.

---

## ☕ Supporto e Donazioni

Filoteca è un progetto realizzato da **TermuxX solutions** per la comunità globale della stampa 3D. Se ti aiuta a organizzare il laboratorio e a risparmiare filamento, considera di supportarne lo sviluppo:

### Colombia 🇨🇴 (Pagamenti Locali)
- **Wompi / PSE / Nequi / Bancolombia / Carte:**
  👉 [checkout.wompi.co/l/miKi8F](https://checkout.wompi.co/l/miKi8F)

### Globale 🌎 (Pagamenti Internazionali)
- **PayPal:**
  👉 [paypal.me/matec15](https://paypal.me/matec15)

---

## 🛠️ Sviluppo e Compilazione Locale

```powershell
# 1. Installa le dipendenze
npm install

# 2. Avvia in modalità sviluppo
npm run dev

# 3. Compila l'eseguibile portatile (.exe)
npm run dist:portable
```

---

## 📄 Licenza

Distribuito sotto Licenza MIT.

---

<p align="center">Sviluppato con dedizione da <b>TermuxX solutions</b> per la comunità maker globale.</p>
