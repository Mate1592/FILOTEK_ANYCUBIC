<h1 align="center">Filoteca 🧵</h1>

<p align="center">
  <b>3D Printing Filament Inventory — Visual, Smart & 100% Offline</b>
</p>

<p align="center">
  <a href="#">🇺🇸 English</a> · <a href="docs/readme/README.es.md">🇪🇸 Español</a> · <a href="docs/readme/README.it.md">🇮🇹 Italiano</a> · <a href="docs/readme/README.pt.md">🇧🇷 Português</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Windows-10%2F11%20x64-0078D6?style=flat-square&logo=windows" alt="Windows 10/11 x64" />
  <img src="https://img.shields.io/badge/License-MIT-green?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/100%25-Offline-4CAF50?style=flat-square" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Version-v2.1.2-blue?style=flat-square" alt="Version" />
</p>

> Developed by **TermuxX solutions** — A modern desktop app that turns boring filament spreadsheets into an interactive 3D workshop shelf. Manage spools visually, track consumption in real time, get smart restock alerts, and connect seamlessly with your slicer.

---

## 🧵 Spool Management & 3D Visualization

Every spool in your inventory is rendered as a **realistic 3D model** that reflects its actual color, material finish, and remaining filament level. No more guessing how much is left on a roll — just look at it.

<table>
<tr>
<td width="50%">

### ☀️ Light Mode
![Shelf Light Mode](docs/screenshots/gallery/01-shelf-light.png)

</td>
<td width="50%">

### 🌙 Dark Mode
![Shelf Dark Mode](docs/screenshots/gallery/03-shelf-dark.png)

</td>
</tr>
</table>

- **Real-Time Filament Level** — The 3D spool shrinks proportionally to the actual remaining weight. A spool at 30% looks like a spool at 30%.
- **Authentic Material Finishes** — Each spool renders with its real-world finish: matte, glossy, silk (pearly sheen), translucent, or glitter.
- **360° Interactive Inspection** — Click any spool to open a detailed view where you can spin, rotate, and examine it from every angle with smooth inertia.
- **Complete Spool Details** — Temperatures, cost per gram, supplier, physical storage location, purchase date, and notes — all at a glance.

<table>
<tr>
<td width="50%">

![Spool Detail — PETG Blanco Nube 100%](docs/screenshots/gallery/04-spool-detail.png)

</td>
<td width="50%">

![Spool Detail — PLA Negro Carbón 87%](docs/screenshots/gallery/05-spool-detail-2.png)

</td>
</tr>
</table>

---

## 🤖 Automatic Slicer Detection

Filoteca watches your slicer's temp folder in the background. The moment you slice a model, it appears automatically in Filoteca's **Companion Tray** — no manual exports, no drag & drop, no file browsing.

![Companion Tray — Auto-Detected Slicer Jobs](docs/screenshots/gallery/10-companion-tray.png)

- **Instant Background Detection** — Slice your model and Filoteca picks it up silently. A subtle badge `Slicer Tray (2)` lights up in the title bar.
- **Auto Color Matching** — Each color slot is automatically matched to the best spool from your inventory based on color similarity, brand, and material type.
- **Multi-Color Support** — Full support for multi-material setups (Anycubic ACE Pro / Kobra Series) with per-slot weight tracking.
- **You Decide What Counts** — Nothing is deducted without your confirmation:
  - ✅ **"I Printed It"** — Deducts the exact grams from your stock.
  - ⚠️ **"Failed / Partial"** — Adjust the percentage actually used.
  - ❌ **"Didn't Print / Discard"** — No deduction, job archived.

---

## 📊 Workshop Statistics & Insights

A built-in analytics dashboard gives you a bird's-eye view of your entire workshop inventory with interactive charts and key performance indicators.

![Statistics Dashboard — Materials, Brands & KPIs](docs/screenshots/gallery/07-statistics.png)

- **Material Distribution** — See how your inventory breaks down by filament type (PLA, PETG, ABS, TPU, etc.) with interactive donut charts.
- **Brand Overview** — Track which brands dominate your shelf and compare inventory value across suppliers.
- **Workshop KPIs** — Total spools, total weight in stock, total inventory value (in your local currency), and average cost per gram.
- **Treemap Visualization** — See every spool hierarchically organized by material → brand → color.

---

## 🛡️ Smart Inventory & Restock Alerts

Never run out of filament mid-print again. Filoteca monitors your consumption patterns and warns you before it's too late.

![Smart Replenishment Forecast](docs/screenshots/gallery/08-replenishment.png)

- **Consumption Forecast** — Tracks your 30-day usage per spool and estimates when you'll run out.
- **Traffic-Light Alerts** — 🔴 Critical (order now), 🟡 Soon (plan ahead), 🟢 Ready (all good).
- **Backup Spool Awareness** — Already have a sealed replacement? Filoteca detects it and adjusts the urgency.
- **One-Click Shopping List** — Add low-stock spools directly to your purchasing list.

![Shopping List with Auto-Suggestions](docs/screenshots/gallery/09-shopping.png)

---

## 🛒 Add & Edit Spools

Quickly register new filament rolls with brand quick-pick chips, hex color palette, material presets, and a live 3D preview that updates as you type.

![Add New Spool Modal](docs/screenshots/gallery/06-add-roll.png)

---

## 🖨️ Slicer Compatibility

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/anycubic-slicer-next.png" width="90" alt="Anycubic Slicer Next Gen" />
      <br /><br />
      <b>Anycubic Slicer Next Gen</b>
      <br />
      <code>✅ Native Support Active</code>
      <p>Automatic detection of sliced projects, multi-color slots, print previews, and material estimates.</p>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/orcaslicer.png" width="90" alt="OrcaSlicer" />
      <br /><br />
      <b>OrcaSlicer</b>
      <br />
      <code>✅ Native Support Active</code>
      <p>Automatic detection of sliced projects, plate previews, multi-material slots, and real-time companion support.</p>
    </td>
  </tr>
</table>

---

## 🛠️ Offline 3D Workshop Tools

Filoteca 2.0 introduces a dedicated suite of offline workshop utilities to streamline your 3D printing business and daily operations:

- **💰 Print Cost & Quoting Calculator** — Compute exact filament costs (multi-spool support and purge waste), machine wear, electricity consumption (customizable wattage and kWh rates), labor time, failure risk margin, and profit markups. Export client-ready professional estimates in text or formatted HTML with zero internet dependency.
- **📦 Slicer Batch Inspector** — Drag and drop dozens of `.gcode` or `.3mf` files at once. Inspect multi-plate runs, verify cumulative filament usage against your live spool inventory, detect stock shortages before starting long print jobs, and send batch jobs directly to your companion tray or quote calculator.
- **⚖️ Physical Filament Math & Tare Scale Estimator** — Accurate physical conversions between grams, meters, and cubic centimeters ($cm^3$) across 12 materials (PLA, PETG, ABS, ASA, TPU, PA/Nylon, PC, etc.). Weigh partial spools on a standard kitchen scale and subtract empty spool tare presets (Bambu, Prusa, eSun, Sunlu, Polymaker, Creality, Anycubic) to calculate true net remaining filament and update your stock in one click.
- **🌡️ Drying & Thermal Temperature Guide** — Instant reference chart for extrusion temps, heated bed settings, drying temperatures, and duration hours for all technical filaments.

---

## ⚙️ Fully Customizable Settings

Configure theme, language, alert thresholds, restock lead times, and slicer companion behavior — all from a clean settings panel.

![Settings Panel](docs/screenshots/gallery/02-settings.png)

---

## 🌍 Multi-Language, Currency & Themes

- **6 Languages Built-In** — English 🇺🇸, Español 🇨🇴, Português 🇧🇷, Italiano 🇮🇹, Deutsch 🇩🇪, and Français 🇫🇷. [Updating translations](docs/localization/localization.md).
- **Local Currency Support** — COP (\$), USD (\$), EUR (€), BRL (R\$), and more.
- **Dark & Light Modes** — A polished maker aesthetic designed for your workshop.

---

## 🔒 100% Offline & Private

Your data never leaves your computer. No accounts, no cloud, no internet required, no subscriptions. All spool data, prices, and workshop history are stored locally on your PC.

---

## 🚀 Download for Windows 10/11 x64

- **[Installer · recommended](https://github.com/Mate1592/FILOTEK_ANYCUBIC/releases/download/v2.1.2/Filoteca-Setup-2.1.2.exe)**. Install once, then open Filoteca from the Start menu for faster startup.
- **[Portable](https://github.com/Mate1592/FILOTEK_ANYCUBIC/releases/download/v2.1.2/Filoteca-Portable-2.1.2.exe)**. Double-click the file to run without installing. It unpacks automatically on each launch, so startup can take longer.

---

## 👥 Community & Getting Involved

- **Discussions & Ideas:** [GitHub Discussions](https://github.com/Mate1592/FILOTEK_ANYCUBIC/discussions)
- **Bug Reports & Suggestions:** [GitHub Issues](https://github.com/Mate1592/FILOTEK_ANYCUBIC/issues)
- **Contributors:** Special thanks to [@ACAsquare19](https://github.com/ACAsquare19) for contributing the 6-language localization, regional formats, and adaptive toolbar improvements.

---

## ☕ Support & Donations

Filoteca is open-source, built by **TermuxX solutions** for the global 3D printing community. If it helps organize your workshop and saves you filament, consider supporting its development:

### Colombia 🇨🇴 (Local Payments)
- **Wompi / PSE / Nequi / Bancolombia / Cards:**
  👉 [checkout.wompi.co/l/miKi8F](https://checkout.wompi.co/l/miKi8F)

### Global 🌎 (International Payments)
- **PayPal:**
  👉 [paypal.me/matec15](https://paypal.me/matec15)

---

## 🛠️ Local Development & Build

```powershell
# 1. Install dependencies
npm install

# 2. Run in development mode
npm run dev

# 3. Build standalone portable binary (.exe)
npm run dist:portable
```

---

## 📄 License

Distributed under the MIT License. See [`LICENSE`](LICENSE) for details.

---

<p align="center">Developed with dedication by <b>TermuxX solutions</b> for the global maker community.</p>
