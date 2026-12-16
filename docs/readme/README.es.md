<h1 align="center">Filoteca 🧵</h1>

<p align="center">
  <b>Inventario de Filamento para Impresión 3D — Visual, Inteligente y Diseñado para Uso Offline</b>
</p>

<p align="center">
  <a href="../../README.md">🇺🇸 English</a> · <a href="#">🇨🇴 Español</a> · <a href="README.it.md">🇮🇹 Italiano</a> · <a href="README.pt.md">🇧🇷 Português</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Windows-10%2F11%20x64-0078D6?style=flat-square&logo=windows" alt="Windows 10/11 x64" />
  <img src="https://img.shields.io/badge/Licencia-MIT-green?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/100%25-Offline-4CAF50?style=flat-square" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Versión-v2.1.2-blue?style=flat-square" alt="Version" />
</p>

> Desarrollado por **TermuxX solutions** — Una aplicación de escritorio moderna que transforma las típicas hojas de cálculo de filamento en una estantería 3D interactiva para tu taller. Gestiona tus bobinas visualmente, controla el consumo registrado, recibe alertas de reabastecimiento y sincroniza automáticamente con tu laminador.

---

## 🧵 Gestión de Bobinas y Visualización 3D

Cada bobina de tu inventario se renderiza como un **modelo 3D realista** que refleja su color real, el acabado del material y el nivel de filamento restante. La visualización utiliza los datos registrados del inventario.

<table>
<tr>
<td width="50%">

### ☀️ Modo Claro
![Estantería Modo Claro](../screenshots/gallery/01-shelf-light.png)

</td>
<td width="50%">

### 🌙 Modo Oscuro
![Estantería Modo Oscuro](../screenshots/gallery/03-shelf-dark.png)

</td>
</tr>
</table>

- **Nivel de Filamento** — La bobina 3D refleja el peso restante registrado en tu inventario.
- **Acabados de Material Auténticos** — Cada bobina se renderiza con su acabado real: mate, brillante, seda (brillo nacarado), translúcido o glitter.
- **Inspección Interactiva 360°** — Haz clic en cualquier bobina para abrirla en vista detallada, donde puedes girarla y examinarla desde cualquier ángulo con inercia suave.
- **Detalles Completos de Bobina** — Temperaturas, costo por gramo, proveedor, ubicación física en el taller, fecha de compra y notas — todo de un vistazo.

<table>
<tr>
<td width="50%">

![Detalle — PETG Blanco Nube 100%](../screenshots/gallery/04-spool-detail.png)

</td>
<td width="50%">

![Detalle — PLA Negro Carbón 87%](../screenshots/gallery/05-spool-detail-2.png)

</td>
</tr>
</table>

---

## 🤖 Detección Automática del Laminador

Filoteca vigila en segundo plano las carpetas configuradas del laminador. Cuando detecta un archivo laminado compatible, el trabajo aparece en la **Bandeja Companion** sin exportación manual.

![Bandeja Companion — Trabajos del Laminador Auto-Detectados](../screenshots/gallery/10-companion-tray.png)

- **Detección en Segundo Plano** — Los trabajos detectados aparecen en la bandeja. Una insignia `Bandeja (2)` indica los trabajos pendientes.
- **Emparejamiento Automático de Color** — Filoteca sugiere bobinas compatibles cuando es posible, según color, marca, material y otros criterios del inventario.
- **Soporte Multicolor** — Seguimiento del peso estimado de filamento por ranura en archivos laminados multimaterial compatibles.
- **Tú Decides Qué Cuenta** — Los trabajos de la bandeja se descuentan cuando confirmas su uso:
  - ✅ **"Lo imprimí"** — Usa los gramos estimados registrados para descontar el stock de las bobinas asociadas.
  - ⚠️ **"Falló / Parcial"** — Ajusta el porcentaje realmente utilizado.
  - ❌ **"No lo imprimí / Descartar"** — Sin descuento, trabajo archivado.

---

## 📊 Estadísticas del Taller

Un panel de analíticas integrado te ofrece una vista panorámica de todo tu inventario con gráficos interactivos e indicadores clave de rendimiento.

![Panel de Estadísticas — Materiales, Marcas y KPIs](../screenshots/gallery/07-statistics.png)

- **Distribución por Material** — Visualiza cómo se compone tu inventario por tipo de filamento (PLA, PETG, ABS, TPU, etc.) con gráficos de dona interactivos.
- **Panorama de Marcas** — Compara el peso de filamento restante por marca.
- **KPIs del Taller** — Total de bobinas, peso total en stock, valor total del inventario (en tu moneda local) y costo promedio por gramo para bobinas con precio y peso inicial positivos.
- **Treemap Visual** — Visualiza las bobinas con filamento restante organizadas por material → marca → color.

---

## 🛡️ Inventario Inteligente y Alertas de Reabastecimiento

Planifica tus compras con estimaciones de reabastecimiento y alertas basadas en el consumo cuando haya información suficiente.

![Previsión Inteligente de Reabastecimiento](../screenshots/gallery/08-replenishment.png)

- **Previsión de Consumo** — Estima el agotamiento por producto a partir del consumo de los últimos 30 días, recurriendo a 90 días o a una estimación manual cuando esté disponible.
- **Alertas Semáforo** — 🔴 Crítico (pide ya), 🟡 Próximo (planifica), 🟢 Listo (todo bien); también indica pedidos en camino o datos insuficientes.
- **Detección de Bobinas de Respaldo** — ¿Ya tienes un rollo sellado de repuesto? Filoteca lo detecta y ajusta la urgencia.
- **Lista de Compras en Un Clic** — Añade bobinas con bajo stock directamente a tu lista de suministros.

![Lista de Compras con Sugerencias Automáticas](../screenshots/gallery/09-shopping.png)

---

## 🛒 Añadir y Editar Bobinas

Registra nuevos rollos de filamento rápidamente con chips de marca, paleta de colores hexadecimal, presets de material y una vista previa 3D en vivo que se actualiza mientras escribes.

![Modal para Añadir Nueva Bobina](../screenshots/gallery/06-add-roll.png)

---

## 🖨️ Compatibilidad con Laminadores

<table>
  <tr>
    <td align="center" width="50%">
      <img src="../assets/anycubic-slicer-next.png" width="90" alt="Anycubic Slicer Next Gen" />
      <br /><br />
      <b>Anycubic Slicer Next Gen</b>
      <br />
      <code>Detección de archivos del laminador</code>
      <p>Detección de archivos laminados compatibles, ranuras multicolor, vistas previas cuando estén disponibles y estimaciones de material.</p>
    </td>
    <td align="center" width="50%">
      <img src="../assets/orcaslicer.png" width="90" alt="OrcaSlicer" />
      <br /><br />
      <b>OrcaSlicer</b>
      <br />
      <code>Detección de archivos del laminador</code>
      <p>Detección de archivos laminados compatibles, ranuras multimaterial, miniaturas de placa cuando estén disponibles y estimaciones de material.</p>
    </td>
  </tr>
</table>

La detección depende de los archivos compatibles y las carpetas vigiladas; no se garantiza la compatibilidad con todas las versiones del laminador ni configuraciones de impresora.

---

## 🛠️ Herramientas de Taller 3D (100% Offline)

Filoteca 2.0 incorpora un conjunto integral de utilidades de taller para potenciar la gestión y rentabilidad de tus impresiones 3D:

- **💰 Cotizador y Calculadora de Costos** — Estima el costo de impresión considerando consumo de filamento (soporte multibobina y purgas), desgaste de máquina, consumo eléctrico (vatios y tarifa kWh configurable), tiempo de operario, margen de riesgo y porcentaje de beneficio. Exporta presupuestos profesionales en texto claro o HTML listos para enviar a tus clientes con cero dependencia de internet. Si un material con consumo registrado tiene ambos campos de precio vacíos, se requiere confirmación antes de copiar o guardar el presupuesto.
- **📦 Inspector de Lotes de Laminado** — Arrastra múltiples archivos compatibles `.gcode` o `.3mf` a la vez. Analiza proyectos con múltiples placas, evalúa el consumo acumulado frente al inventario real de bobinas, detecta faltantes de stock antes de imprimir y envía lotes directamente a la Bandeja o al Cotizador.
- **⚖️ Matemática de Filamento y Estimador por Báscula (Tara)** — Estima conversiones entre gramos, metros y centímetros cúbicos ($cm^3$) mediante densidades predefinidas para 11 materiales (PLA, PETG, ABS, ASA, TPU, Nylon, PC, etc.) y un perfil genérico. Pesa tus bobinas y descuenta la tara predefinida del carrete vacío (Bambu Lab, Prusament, eSUN, SUNLU, Polymaker, Elegoo, Anycubic) para estimar y registrar el filamento neto restante en un clic.
- **🌡️ Guía Térmica y de Secado** — Consulta inmediata de temperaturas de boquilla, cama caliente, tiempos y grados de secado para los materiales incluidos.

---

## ⚙️ Ajustes Completamente Personalizables

Configura tema, color de acento, idioma, umbrales de alerta, tiempos de reabastecimiento y comportamiento del companion — todo desde un panel de ajustes limpio.

![Panel de Ajustes](../screenshots/gallery/02-settings.png)

---

## 🌍 Multi-Idioma, Moneda Local y Temas

- **6 Idiomas Integrados** — Español 🇨🇴, English 🇺🇸, Português 🇧🇷, Italiano 🇮🇹, Deutsch 🇩🇪 y Français 🇫🇷. [Guía de traducción](../localization/localization.es.md).
- **Soporte de Moneda Local** — COP (\$), USD (\$), EUR (€), BRL (R\$) y más.
- **Modo Oscuro y Claro** — Estética pulida de taller maker diseñada para tu estudio.

---

## 🔒 Almacenamiento Local y Uso Offline

Los datos de bobinas, precios e historial se guardan localmente en tu PC. El uso básico del inventario no requiere cuenta, servicio en la nube ni suscripción. Los enlaces externos, las descargas y el contenido online opcional pueden requerir internet.

---

## 🚀 Descarga para Windows 10/11 x64

Windows x64 es el objetivo de compilación. Haz una copia de seguridad antes de cambiar de versión o variante de distribución; comprueba la compatibilidad y la copia/restauración en tu entorno.

- **[Instalador · recomendado](https://github.com/Mate1592/FILOTEK_ANYCUBIC/releases/download/v2.1.2/Filoteca-Setup-2.1.2.exe)**. Instálalo una vez y abre Filoteca desde el menú Inicio.
- **[Portable](https://github.com/Mate1592/FILOTEK_ANYCUBIC/releases/download/v2.1.2/Filoteca-Portable-2.1.2.exe)**. Ábrelo con doble clic sin instalar. Extrae sus archivos automáticamente en cada inicio, por lo que puede tardar más.

---

## 👥 Comunidad y Participación

- **Dudas, ideas y fotos de talleres:** [GitHub Discussions](https://github.com/Mate1592/FILOTEK_ANYCUBIC/discussions)
- **Reporte de errores o sugerencias:** [GitHub Issues](https://github.com/Mate1592/FILOTEK_ANYCUBIC/issues)
- **Colaboradores:** Agradecimiento especial a [@ACAsquare19](https://github.com/ACAsquare19) por su aporte en la localización a 6 idiomas, formatos regionales y mejoras en la barra adaptable.

---

## ☕ Apoyo y Donaciones

Filoteca es un proyecto creado por **TermuxX solutions** para la comunidad maker y de impresión 3D de todo el mundo. Si te ahorra tiempo y filamento en tu taller, apoya su desarrollo continuo:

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

Distribuido bajo la Licencia MIT. Consulta [`LICENSE`](../../LICENSE) para más detalles.

---

<p align="center">Desarrollado con dedicación por <b>TermuxX solutions</b> para la comunidad maker global.</p>
