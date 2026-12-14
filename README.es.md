<h1 align="center">Filoteca 🧵</h1>

<p align="center">
  <b>Inventario de Filamento para Impresión 3D — Visual, Inteligente y 100% Offline</b>
</p>

<p align="center">
  <a href="README.md">🇺🇸 English</a> · <a href="#">🇨🇴 Español</a> · <a href="README.it.md">🇮🇹 Italiano</a> · <a href="README.pt.md">🇧🇷 Português</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Windows-10%2F11%20x64-0078D6?style=flat-square&logo=windows" alt="Windows 10/11 x64" />
  <img src="https://img.shields.io/badge/Licencia-MIT-green?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/100%25-Offline-4CAF50?style=flat-square" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Versión-v2.1.2-blue?style=flat-square" alt="Version" />
</p>

> Desarrollado por **TermuxX solutions** — Una aplicación de escritorio moderna que transforma las típicas hojas de cálculo de filamento en una estantería 3D interactiva para tu taller. Gestiona tus bobinas visualmente, controla el consumo en tiempo real, recibe alertas de reabastecimiento y sincroniza automáticamente con tu laminador.

---

## 🧵 Gestión de Bobinas y Visualización 3D

Cada bobina de tu inventario se renderiza como un **modelo 3D realista** que refleja su color real, el acabado del material y el nivel de filamento restante. No más adivinanzas — solo mírala.

<table>
<tr>
<td width="50%">

### ☀️ Modo Claro
![Estantería Modo Claro](docs/screenshots/gallery/01-shelf-light.png)

</td>
<td width="50%">

### 🌙 Modo Oscuro
![Estantería Modo Oscuro](docs/screenshots/gallery/03-shelf-dark.png)

</td>
</tr>
</table>

- **Nivel de Filamento en Tiempo Real** — La bobina 3D se reduce proporcionalmente al peso restante. Una bobina al 30% se ve como una bobina al 30%.
- **Acabados de Material Auténticos** — Cada bobina se renderiza con su acabado real: mate, brillante, seda (brillo nacarado), translúcido o glitter.
- **Inspección Interactiva 360°** — Haz clic en cualquier bobina para abrirla en vista detallada, donde puedes girarla y examinarla desde cualquier ángulo con inercia suave.
- **Detalles Completos de Bobina** — Temperaturas, costo por gramo, proveedor, ubicación física en el taller, fecha de compra y notas — todo de un vistazo.

<table>
<tr>
<td width="50%">

![Detalle — PETG Blanco Nube 100%](docs/screenshots/gallery/04-spool-detail.png)

</td>
<td width="50%">

![Detalle — PLA Negro Carbón 87%](docs/screenshots/gallery/05-spool-detail-2.png)

</td>
</tr>
</table>

---

## 🤖 Detección Automática del Laminador

Filoteca vigila la carpeta temporal de tu laminador en segundo plano. En el momento en que laminas un modelo, aparece automáticamente en la **Bandeja Companion** de Filoteca — sin exportar archivos, sin arrastrar y soltar, sin buscar carpetas.

![Bandeja Companion — Trabajos del Laminador Auto-Detectados](docs/screenshots/gallery/10-companion-tray.png)

- **Detección Instantánea en Segundo Plano** — Lamina tu modelo y Filoteca lo captura silenciosamente. Una insignia sutil `Bandeja (2)` se enciende en la barra de título.
- **Emparejamiento Automático de Color** — Cada ranura de color se empareja automáticamente con la mejor bobina de tu inventario según similitud de color, marca y tipo de material.
- **Soporte Multicolor Completo** — Compatibilidad total con configuraciones multimaterial (Anycubic ACE Pro / Serie Kobra) con seguimiento de peso por ranura.
- **Tú Decides Qué Cuenta** — Nada se descuenta sin tu confirmación:
  - ✅ **"Lo imprimí"** — Descuenta los gramos exactos de tu stock.
  - ⚠️ **"Falló / Parcial"** — Ajusta el porcentaje realmente utilizado.
  - ❌ **"No lo imprimí / Descartar"** — Sin descuento, trabajo archivado.

---

## 📊 Estadísticas del Taller

Un panel de analíticas integrado te ofrece una vista panorámica de todo tu inventario con gráficos interactivos e indicadores clave de rendimiento.

![Panel de Estadísticas — Materiales, Marcas y KPIs](docs/screenshots/gallery/07-statistics.png)

- **Distribución por Material** — Visualiza cómo se compone tu inventario por tipo de filamento (PLA, PETG, ABS, TPU, etc.) con gráficos de dona interactivos.
- **Panorama de Marcas** — Controla qué marcas dominan tu estantería y compara el valor del inventario entre proveedores.
- **KPIs del Taller** — Total de bobinas, peso total en stock, valor total del inventario (en tu moneda local) y costo promedio por gramo.
- **Treemap Visual** — Visualiza cada bobina jerárquicamente organizada por material → marca → color.

---

## 🛡️ Inventario Inteligente y Alertas de Reabastecimiento

No te quedes sin filamento a mitad de una impresión. Filoteca monitorea tus patrones de consumo y te avisa antes de que sea tarde.

![Previsión Inteligente de Reabastecimiento](docs/screenshots/gallery/08-replenishment.png)

- **Previsión de Consumo** — Rastrea tu uso de los últimos 30 días por bobina y estima cuándo se agotará.
- **Alertas Semáforo** — 🔴 Crítico (pide ya), 🟡 Próximo (planifica), 🟢 Listo (todo bien).
- **Detección de Bobinas de Respaldo** — ¿Ya tienes un rollo sellado de repuesto? Filoteca lo detecta y ajusta la urgencia.
- **Lista de Compras en Un Clic** — Añade bobinas con bajo stock directamente a tu lista de suministros.

![Lista de Compras con Sugerencias Automáticas](docs/screenshots/gallery/09-shopping.png)

---

## 🛒 Añadir y Editar Bobinas

Registra nuevos rollos de filamento rápidamente con chips de marca, paleta de colores hexadecimal, presets de material y una vista previa 3D en vivo que se actualiza mientras escribes.

![Modal para Añadir Nueva Bobina](docs/screenshots/gallery/06-add-roll.png)

---

## 🖨️ Compatibilidad con Laminadores

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/anycubic-slicer-next.png" width="90" alt="Anycubic Slicer Next Gen" />
      <br /><br />
      <b>Anycubic Slicer Next Gen</b>
      <br />
      <code>✅ Integración Nativa Activa</code>
      <p>Detección automática de piezas laminadas, ranuras multicolor, vistas previas de placa y estimaciones de material.</p>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/orcaslicer.png" width="90" alt="OrcaSlicer" />
      <br /><br />
      <b>OrcaSlicer</b>
      <br />
      <code>✅ Integración Nativa Activa</code>
      <p>Detección automática de piezas laminadas, miniaturas de placa, ranuras multimaterial y soporte companion en tiempo real.</p>
    </td>
  </tr>
</table>

---

## 🛠️ Herramientas de Taller 3D (100% Offline)

Filoteca 2.0 incorpora un conjunto integral de utilidades de taller para potenciar la gestión y rentabilidad de tus impresiones 3D:

- **💰 Cotizador y Calculadora de Costos** — Calcula con precisión el costo real de impresión considerando consumo de filamento (soporte multibobina y purgas), desgaste de máquina, consumo eléctrico (vatios y tarifa kWh configurable), tiempo de operario, margen de riesgo y porcentaje de beneficio. Exporta presupuestos profesionales en texto claro o HTML listos para enviar a tus clientes con cero dependencia de internet.
- **📦 Inspector de Lotes de Laminado** — Arrastra múltiples archivos `.gcode` o `.3mf` a la vez. Analiza proyectos con múltiples placas, evalúa el consumo acumulado frente al inventario real de bobinas, detecta faltantes de stock antes de imprimir y envía lotes directamente a la Bandeja o al Cotizador.
- **⚖️ Matemática de Filamento y Estimador por Báscula (Tara)** — Conversión física exacta entre gramos, metros y centímetros cúbicos ($cm^3$) para 12 materiales técnicos (PLA, PETG, ABS, ASA, TPU, Nylon, PC, etc.). Pesa tus bobinas en una báscula convencional y descuenta la tara de carretes vacíos (Bambu, Prusa, eSun, Sunlu, Polymaker, Creality, Anycubic) para registrar el filamento neto restante en un solo clic.
- **🌡️ Guía Térmica y de Secado** — Consulta inmediata de temperaturas de boquilla, cama caliente, tiempos y grados de secado para evitar problemas de humedad en materiales técnicos.

---

## ⚙️ Ajustes Completamente Personalizables

Configura tema, idioma, umbrales de alerta, tiempos de reabastecimiento y comportamiento del companion — todo desde un panel de ajustes limpio.

![Panel de Ajustes](docs/screenshots/gallery/02-settings.png)

---

## 🌍 Multi-Idioma, Moneda Local y Temas

- **6 Idiomas Integrados** — Español 🇨🇴, English 🇺🇸, Português 🇧🇷, Italiano 🇮🇹, Deutsch 🇩🇪 y Français 🇫🇷. [Guía de traducción](docs/localization/localization.es.md).
- **Soporte de Moneda Local** — COP (\$), USD (\$), EUR (€), BRL (R\$) y más.
- **Modo Oscuro y Claro** — Estética pulida de taller maker diseñada para tu estudio.

---

## 🔒 100% Offline y Privado

Tus datos nunca salen de tu computador. Sin cuentas, sin nube, sin internet, sin suscripciones. Todos los datos de bobinas, precios e historial se guardan localmente en tu PC.

---

## 🚀 Descarga para Windows 10/11 x64

- **[Instalador · recomendado](https://github.com/Mate1592/FILOTEK_ANYCUBIC/releases/download/v2.1.2/Filoteca-Setup-2.1.2.exe)**. Instálalo una vez y abre Filoteca desde el menú Inicio para que arranque más rápido.
- **[Portable](https://github.com/Mate1592/FILOTEK_ANYCUBIC/releases/download/v2.1.2/Filoteca-Portable-2.1.2.exe)**. Ábrelo con doble clic sin instalar. Extrae sus archivos automáticamente en cada inicio, por lo que puede tardar más.

---

## 👥 Comunidad y Participación

- **Dudas, ideas y fotos de talleres:** [GitHub Discussions](https://github.com/Mate1592/FILOTEK_ANYCUBIC/discussions)
- **Reporte de errores o sugerencias:** [GitHub Issues](https://github.com/Mate1592/FILOTEK_ANYCUBIC/issues)
- **Colaboradores:** Agradecimiento especial a [@ACAsquare19](https://github.com/ACAsquare19) por su aporte en la localización a 6 idiomas, formatos regionales y mejoras en la barra adaptable.

---

## ☕ Apoyo y Donaciones

Filoteca es un proyecto de código abierto creado por **TermuxX solutions** para la comunidad maker y de impresión 3D de todo el mundo. Si te ahorra tiempo y filamento en tu taller, apoya su desarrollo continuo:

### Colombia 🇨🇴 (Pagos Locales)
- **Wompi / PSE / Nequi / Bancolombia / Tarjetas:**
  👉 [checkout.wompi.co/l/miKi8F](https://checkout.wompi.co/l/miKi8F)

### Global 🌎 (Pagos Internacionales)
- **PayPal:**
  👉 [paypal.me/matec15](https://paypal.me/matec15)

---

## 🛠️ Desarrollo y Compilación Local

```powershell
# 1. Instalar dependencias
npm install

# 2. Iniciar en modo desarrollo
npm run dev

# 3. Compilar versión portable (.exe)
npm run dist:portable
```

---

## 📄 Licencia

Distribuido bajo la Licencia MIT. Consulta [`LICENSE`](LICENSE) para más detalles.

---

<p align="center">Desarrollado con dedicación por <b>TermuxX solutions</b> para la comunidad maker global.</p>
