# Arquitectura del Sistema: Filoteca · Taller 3D
> Documentación técnica del sistema y decisiones de arquitectura interna.
> Versión de referencia: v2.1.2 · Actualizado: Diciembre 2026.
> Describe el código fuente de esta versión, no una certificación de los binarios ni una descripción de cambios futuros.

---

## 1. Visión y Propósito
**Filoteca · Taller 3D** es una aplicación de escritorio orientada a la gestión de inventario de filamentos para impresión 3D en talleres reales. El empaquetado de esta versión está configurado para Windows x64, con ejecutable portable `.exe` e instalador NSIS.
- **Estética:** Taller técnico profesional, temas claro, oscuro y del sistema, con paleta de acento configurable (lima por defecto), tipografía técnica (`JetBrains Mono`, `Bricolage Grotesque`, `Inter`).
- **Moneda:** COP es el valor predeterminado, no la única moneda. Se aplican formatos numéricos, de fecha y monetarios según el idioma y la moneda configurada; COP conserva su formato específico.
- **Datos locales:** Base de datos SQLite en WebAssembly (`sql.js`) guardada en `filoteca.db` dentro de `app.getPath('userData')`. El código permite establecer ese directorio mediante `FILOTECA_USERDATA`. Hay operaciones de copia y restauración en Ajustes; la persistencia del inventario no depende de un servidor. Esto no implica que los enlaces externos u otras integraciones funcionen sin conexión.

---

## 2. Stack Tecnológico
- **Runtime:** Electron 44; las versiones de las dependencias se declaran en [`package.json`](../package.json) y se fijan en [`package-lock.json`](../package-lock.json).
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Motion (`motion/react` / Framer Motion), Lucide React y Zustand.
- **Motor 3D:** Three.js con **un Canvas WebGL compartido** para la estantería (`SpoolViewerManager.ts`) usando *scissor testing*; el detalle tiene un Canvas interactivo independiente con inercia (`InteractiveSpool3D.tsx`). El render bajo demanda y la limitación de animaciones reducen trabajo innecesario, sin garantizar una tasa de imágenes determinada en cualquier equipo.
- **Base de Datos:** SQLite local vía `sql.js` (WebAssembly, sin compiladores C++ nativos requeridos para este motor).
- **Laminador / Companion:** El proceso principal vigila carpetas temporales configuradas y una carpeta elegida por el usuario. [`electron/gcode.ts`](../electron/gcode.ts) lee los archivos de laminado y llama a [`src/lib/gcodeParser.ts`](../src/lib/gcodeParser.ts); [`src/lib/colorMath.ts`](../src/lib/colorMath.ts) contiene los cálculos CIELAB $\Delta E$ y la lógica de coincidencia. Hay tratamiento de archivos `.gcode`, `.gcode.metadata` y contenido de `.3mf` en las rutas de importación correspondientes. La detección y las coincidencias dependen de los metadatos disponibles; no equivalen a una confirmación automática del consumo físico.

---

## 3. Estado Actual de las Mejoras y Decisiones Clave

### A. Bobinas 3D Paramétricas (Geometría y Materiales)
- **Archivos:** [`src/components/spool3d/geometries.ts`](../src/components/spool3d/geometries.ts), [`src/components/spool3d/materials.ts`](../src/components/spool3d/materials.ts), [`src/components/spool3d/SpoolViewerManager.ts`](../src/components/spool3d/SpoolViewerManager.ts), [`src/components/spool3d/SpoolObject.ts`](../src/components/spool3d/SpoolObject.ts).
- **Celosía Hexagonal (Honeycomb):** Collar central de `0.21` alrededor del eje de `0.15`, borde exterior de `0.024` y paredes de `0.007`. Se generan los orificios cuyos vértices quedan dentro de la corona; la extrusión no utiliza bisel.
- **Profundidad de Núcleo:** En el centro se modela el cilindro de cartón kraft marrón cálido (`#c68b50`).
- **Radio no lineal del filamento:** Se utiliza una aproximación visual por volumen: $R = \sqrt{r_{\text{núcleo}}^2 + f \cdot (R_{\text{lleno}}^2 - r_{\text{núcleo}}^2)}$, con `R_lleno = 0.95 * R_MAX`. La fracción se acota entre 0 y 1 y el radio se limita y cuantiza para reutilizar geometrías. No es una medición del peso de una bobina real.
- **Modo Oscuro con Color Radiante:** Los materiales incorporan un tinte `emissive` según el acabado y el tema. En ambos visores se utilizan una luz hemisférica de intensidad `2.1` y dos direccionales de `2.7` y `2.1`.

### B. Lógica Inteligente de Respaldo de Stock (`hasBackupStock`)
- **Archivos:** [`src/lib/roll.ts`](../src/lib/roll.ts), [`src/components/shelf/ShelfView.tsx`](../src/components/shelf/ShelfView.tsx), [`src/components/spool/SpoolCard.tsx`](../src/components/spool/SpoolCard.tsx), [`src/components/shopping/ShoppingView.tsx`](../src/components/shopping/ShoppingView.tsx).
- **Problema que aborda:** Si un rollo tiene 40 g (4%), pero hay otro rollo de 1000 g del mismo material y color, existe una posible reserva en el taller.
- **Comportamiento:**
  - `hasBackupStock(roll, allRolls, settings)` busca otro rollo no vacío del mismo material normalizado y color (nombre normalizado o HEX idéntico), con al menos 150 g y porcentaje restante igual o superior a `settings.lowThreshold`.
  - `computeBackupRollIds(rolls, settings)` calcula el conjunto de IDs respaldados mediante índices para no repetir la búsqueda por cada tarjeta. La estantería excluye las reservas del contador de stock bajo/crítico, y las sugerencias de compra excluyen las bobinas respaldadas. La tarjeta ajusta el nivel visual y muestra una indicación de respaldo para los niveles bajo/crítico.
  - La indicación de respaldo no cambia el peso restante ni identifica necesariamente el mismo producto comercial; el agrupamiento para reabastecimiento utiliza su propia lógica de identidad (véase §4).

### C. Menú Desplegable (3 puntos) en las Tarjetas
- **Archivo:** [`src/components/spool/SpoolCard.tsx`](../src/components/spool/SpoolCard.tsx).
- **Solución al problema de oclusión:** El menú usa `createPortal` montado a `document.body` con posición fija y `z-index: 99999`, separado del contexto de la tarjeta y del visor WebGL.

### D. Fabricantes Anycubic y Sunlu
- Se incluyen como opciones de selección rápida en [`src/components/spool/RollEditorModal.tsx`](../src/components/spool/RollEditorModal.tsx), junto con tiendas y otras marcas, y en los datos de ejemplo de [`src/lib/seed.ts`](../src/lib/seed.ts).

### E. Empaquetado del Ejecutable Portable
- **Archivo:** [`package.json`](../package.json).
- Con `"compression": "normal"` y `"npmRebuild": false`, la configuración de electron-builder define los artefactos `release/Filoteca-Portable-2.1.2.exe` y `release/Filoteca-Setup-2.1.2.exe`, mediante patrones de nombre que incluyen la versión. Los archivos compilados y los recursos de iconos se empaquetan con ASAR; `sql-wasm.wasm` se deja fuera de ASAR. La configuración no es por sí sola una prueba de generación, velocidad de arranque o integridad de esos ejecutables.

### F. Optimización de GPU y CPU (Render Bajo Demanda y Animación a 30 FPS)
- **Archivos:** [`src/components/spool3d/SpoolViewerManager.ts`](../src/components/spool3d/SpoolViewerManager.ts), [`src/components/spool3d/InteractiveSpool3D.tsx`](../src/components/spool3d/InteractiveSpool3D.tsx), [`src/components/spool3d/geometries.ts`](../src/components/spool3d/geometries.ts), [`src/components/spool3d/materials.ts`](../src/components/spool3d/materials.ts), [`src/components/spool/SpoolCard.tsx`](../src/components/spool/SpoolCard.tsx).
- **Mecanismos presentes en el código:**
  1. **Render Bajo Demanda:** Los visores solicitan cuadros cuando hay invalidaciones o movimiento. No se presupone actividad nula en reposo en todas las condiciones.
  2. **Objetivo de Animación de 30 FPS:** `TARGET_ANIM_FPS` / `MIN_FRAME_INTERVAL_MS` en el visor compartido y `TARGET_FPS` / `FRAME_MS` en el de detalle regulan la programación de cuadros de animación; las invalidaciones inmediatas siguen su propia ruta.
  3. **Movimiento de Ratón:** En `SpoolCard.tsx`, `handleMouseMove` limita los eventos a un intervalo de 33 ms y actualiza Motion values y `spoolViewer.updateItem` sin mantener ángulos de inclinación en el estado de React.
  4. **Geometría Hexagonal:** `bevelEnabled: false` en la extrusión del panal.
  5. **Materiales Ligeros:** El acabado translúcido utiliza `transparent: true`, `opacity: 0.82`, `depthWrite: true` y `clearcoat: 0.85`, sin `transmission`.
  6. **Capping de DPR:** Límite `2.0` en el visor compartido y `2.5` en el visor de detalle.
  7. **Script de Verificación:** [`scripts/perf-gpu.mjs`](../scripts/perf-gpu.mjs) permite medir draws/s, rAF/s y uso de GPU mediante contadores de rendimiento de Windows; los resultados dependen del entorno de prueba. Los valores históricos de rendimiento no se presentan como mediciones de v2.1.2.

---

## 4. Estructura de Carpetas Principal y Flujo de Datos
```text
Filoteca/
├── electron/
│   ├── main.ts              # Proceso principal, ventanas, IPC, watchers y Companion
│   ├── preload.ts           # Context bridge y eventos expuestos
│   ├── db.ts                # SQLite/WASM, migraciones y persistencia
│   ├── gcode.ts             # Lectura de archivos de laminado
│   └── i18n.ts              # Textos del proceso principal
├── src/
│   ├── main.tsx             # Entrada del renderer React
│   ├── App.tsx              # Carga, navegación y eventos de la aplicación
│   ├── components/
│   │   ├── gcode/           # Modales de laminados detectados y bandeja
│   │   ├── inbox/           # Revisión de trabajos y Companion
│   │   ├── layout/          # TitleBar, Toasts, navegación
│   │   ├── replenishment/   # Módulo predictivo de reabastecimiento
│   │   ├── settings/        # Ajustes de taller, moneda, slicer
│   │   ├── shelf/           # ShelfView (estantería principal con filtros y búsqueda)
│   │   ├── shopping/        # ShoppingView (lista de compras y sugerencias)
│   │   ├── spool/           # SpoolCard, Spool 2D SVG, GaugeRing, RollEditorModal
│   │   ├── spool3d/         # Geometrías, materiales y visores
│   │   ├── stats/           # Gráficos de consumo, treemap, donuts
│   │   └── tools/           # Herramientas de taller y presupuestos
│   ├── lib/
│   │   ├── api.ts           # Selección del bridge o fallback de navegador
│   │   ├── gcodeParser.ts   # Parser de metadatos de laminado
│   │   ├── colorMath.ts     # CIELAB ΔE y coincidencias
│   │   ├── replenishment.ts # Agrupamiento por producto y cálculo de consumo
│   │   ├── roll.ts          # Cálculos de peso, stock y formatos regionales
│   │   ├── export.ts        # CSV de bobinas e importación
│   │   └── seed.ts          # Datos de ejemplo
│   ├── shared/
│   │   ├── types.ts         # Contratos entre procesos y ajustes
│   │   ├── i18nCatalog.ts   # Catálogos, interpolación y valores generados
│   │   ├── languagePack.ts  # Validación del paquete de idioma
│   │   └── locales/        # Catálogos es, en, pt, it, de, fr
│   └── store/
│       └── useStore.ts      # Estado Zustand y acciones del renderer
├── docs/                    # Guías, notas de versión y capturas
├── e2e/                     # Pruebas de extremo a extremo
├── scripts/
│   ├── tests/
│   │   └── test-gcode-advanced.mjs  # Suite de G-code y color
│   └── smoke.mjs                   # Smoke test con Playwright Electron y capturas
└── package.json
```
`dist/`, `dist-electron/` y `release/` son directorios de salida de compilación/empaquetado, no archivos fuente incluidos en el árbol de referencia. El esquema anterior muestra los puntos principales del canal estable, no un listado exhaustivo.

### A. Renderer, preload e IPC
- [`src/main.tsx`](../src/main.tsx) monta `App`; [`src/App.tsx`](../src/App.tsx) solicita la carga del estado, aplica preferencias y conecta la navegación y los eventos. [`src/store/useStore.ts`](../src/store/useStore.ts) mantiene el estado mediante Zustand.
- [`electron/main.ts`](../electron/main.ts) crea `BrowserWindow` con `contextIsolation: true`, `nodeIntegration: false` y `sandbox: false`; carga el servidor Vite en desarrollo o `dist/index.html` en la aplicación compilada. [`electron/preload.ts`](../electron/preload.ts) expone `window.filoteca` mediante `contextBridge`. Estas opciones describen la configuración, no certifican la seguridad de la aplicación.
- [`src/shared/types.ts`](../src/shared/types.ts) define `FilotecaApi` y `Result<T>`. [`src/lib/api.ts`](../src/lib/api.ts) usa el bridge cuando existe; el fallback de navegador usa `localStorage` (`filoteca:browser-db`) y no sustituye a la persistencia ni a las funciones de escritorio.
- El wrapper `handle<T>(channel, fn)` en main registra `ipcMain.handle` y devuelve `{ ok: true, data }` o `{ ok: false, error }`. Las APIs `db.load()`, `db.upsertRoll(roll)`, `db.logUsage(entry, roll)`, `db.deleteRoll(id)`, `db.restoreRoll(roll, usage)`, `db.receiveOrder(id, roll)`, `db.replaceAll(data)` y `backup.create()` / `backup.restore()` invocan sus canales homónimos con prefijo `db:` o `backup:`. `db.path()` adapta la respuesta a una cadena. `file.openMultiple(filters?)` y `file.saveTextFile(opts)` tienen adaptadores de resultado específicos; `file.getPathForFile(file)` consulta `webUtils` en preload con un fallback. La existencia de un handler en main no supone su exposición en el bridge.
- Las operaciones de ventana utilizan mensajes IPC; las suscripciones `win.onMenuAction`, `win.onGcodeImported` y `companion.onSlicerClosedPrompt` devuelven funciones de desuscripción. Los módulos de laminado y oportunidades del canal experimental están condicionados en main, preload y las rutas de interfaz correspondientes; su presencia en el repositorio no implica que estén habilitados en v2.1.2 estable.

### B. Persistencia, inventario e importación
- [`electron/db.ts`](../electron/db.ts) implementa `FilotecaDb` con `SCHEMA_VERSION = 4`: `meta`, `rolls`, `usage`, `shopping`, `orders`, `gcode_jobs`, `settings`, y tablas de proyectos/trabajos y oportunidades. La versión de esquema es independiente de la versión de aplicación. Se usan IDs y datos JSON en varias tablas; `usage` tiene columnas de masa, fecha, nota, origen y nombre de trabajo. `DbSnapshot` incluye las colecciones principales y ajustes, no todas las tablas físicas.
- `init(lang)` carga SQL.js y la BD en memoria; crea una copia `before-v4` al detectar un esquema anterior en una BD existente, migra en transacción y rechaza esquemas superiores. Una BD no legible en la apertura inicial puede apartarse como `.corrupt-<timestamp>` antes de crear una nueva. Las escrituras con `tx(fn)` hacen `BEGIN` / `COMMIT` o `ROLLBACK`; después programan un volcado a disco con debounce de 150 ms. `flushNow()` exporta a un archivo temporal y lo renombra; también se intenta al salir. Un `Result.ok` de una escritura ordinaria no equivale por sí solo a confirmar el volcado posterior ni su durabilidad ante una interrupción.
- El renderer carga `db.load()` y combina ajustes con `DEFAULT_SETTINGS`; las acciones que usan `persist` actualizan el estado y revierten los cambios locales si la llamada falla. `receiveOrder(id, roll)` solo procede si el pedido existe y no ha sido recibido; inserción del rollo y actualización del pedido están en la misma transacción. `Roll.id` identifica la bobina; los pesos se expresan en gramos y el precio de la bobina es numérico. `productId` es opcional en bobinas, compras y pedidos; `identifyProduct` conserva el ID existente, reutiliza un ID inequívoco según la clave almacenada o genera uno. El reabastecimiento (`groupInventoryForReplenishment`) usa el ID cuando existe y una clave heredada de marca/material/color con alias no ambiguos en los demás casos. No se deduce identidad a partir de una traducción o del HEX por sí solo.
- **Importación actual y límites:** [`src/lib/export.ts`](../src/lib/export.ts) genera y analiza CSV de bobinas; [`src/components/settings/SettingsView.tsx`](../src/components/settings/SettingsView.tsx) llama a `mergeRolls(rolls, usage)` para JSON/CSV. En v2.1.2, `FilotecaDb.load(includeHidden = false)` filtra determinados trabajos sin capas, tiempo ni miniatura; `mergeRolls` llama a `db.replaceAll(data)` con las colecciones del renderer, y `replaceAll` borra y repuebla cinco tablas (`rolls`, `usage`, `shopping`, `orders`, `gcode_jobs`). El caller de importación no comprueba el booleano devuelto por `mergeRolls`. Además, `deleteRoll(id)` devuelve usos sin seleccionar `origin` ni `job_name`; esto limita la información disponible para `restoreRoll(roll, usage)`. Son límites del código actual, no correcciones ya implementadas ni nuevas políticas de datos. El CSV analiza por líneas y usa valores por defecto en varios campos numéricos; no se presume conservación universal de datos ni de ceros.
- **Copias de seguridad:** `backupTo(target)` fuerza el volcado y copia la BD. `restoreFrom(source, lang)` comprueba tablas requeridas, migra la BD candidata, guarda `.before-restore`, sustituye la BD en memoria y vuelca a disco. El diálogo de copia y los de exportación proponen `app.getPath('documents')` como destino; que exista esa ruta en el código no demuestra la operación correcta en todos los perfiles de Windows. La copia de BD y los intercambios JSON/CSV son mecanismos distintos, no equivalentes.

### C. Localización y formatos
- [`src/shared/i18nCatalog.ts`](../src/shared/i18nCatalog.ts) importa los catálogos JSON en [`src/shared/locales/`](../src/shared/locales/) (`es`, `en`, `pt`, `it`, `de`, `fr`). `TranslationKey` se deriva del catálogo español; `t(key, lang, vars)` busca el idioma, recurre al español y luego a la clave, e interpola variables `{nombre}`. [`src/lib/i18n.ts`](../src/lib/i18n.ts) ofrece `useI18n()` según el idioma en Zustand; [`electron/i18n.ts`](../electron/i18n.ts) obtiene textos del mismo catálogo para bandeja, notificaciones y diálogos.
- El paquete opcional `translations.v1.json` se lee al iniciar desde `userData` (máximo 1 MiB); [`src/shared/languagePack.ts`](../src/shared/languagePack.ts) valida el formato `[1, filas]`, idiomas, claves, duplicados, textos y placeholders. `installLanguagePack(value)` valida el paquete completo antes de restaurar los catálogos incluidos y aplicar sus filas. Si el archivo no se puede cargar al iniciar, se conservan los catálogos incluidos. Main entrega el paquete aceptado en `db:load` y el renderer lo instala durante la carga.
- Los formatos de números, fechas y moneda se centralizan en [`src/lib/roll.ts`](../src/lib/roll.ts) mediante `Intl`; `fmtMoney(v, cur, lang)` conserva el caso especial COP. Las etiquetas de presentación no son identificadores: `generatedValue(key, lang, vars)` usa el catálogo español incluido para valores generados que se guardan en alemán y francés, y la traducción del idioma en los otros cuatro. No describe una migración de datos previos ni autoriza traducir nombres personales o comerciales. Las guías de localización existentes se mantienen en [`docs/localization/localization.md`](localization/localization.md) y sus versiones [`es`](localization/localization.es.md), [`it`](localization/localization.it.md) y [`pt`](localization/localization.pt.md).

---

## 5. Comandos de Terminal (PowerShell en Windows)
Usar Node.js y npm en el PATH del entorno de desarrollo, con las dependencias de la versión de referencia. Los comandos siguientes corresponden a scripts declarados en `package.json`; su presencia no demuestra que se hayan ejecutado.

- **Compilar proyecto (Typecheck + Vite + Electron):**
  ```powershell
  npm run build
  ```
- **Correr suite de pruebas de G-code y CIELAB:**
  ```powershell
  npm run test:gcode
  ```
- **Correr smoke test con capturas de pantalla:**
  ```powershell
  npm run smoke
  ```
- **Generar ejecutable portable (.exe):**
  ```powershell
  npm run dist:portable
  ```
- **Iniciar en modo desarrollo:**
  ```powershell
  npm run dev
  ```

---

## 6. Estado de los Tests y Verificación
- **TypeScript:** `npm run typecheck` comprueba el proyecto; no se traslada un resultado de otra versión a la versión descrita.
- **G-code y lógica:** [`scripts/tests/test-gcode-advanced.mjs`](../scripts/tests/test-gcode-advanced.mjs) contiene casos numerados 1–26, incluidas pruebas de color, archivos y metadatos. Hay suites de herramientas, migración, localización y pruebas E2E declaradas en `package.json`.
- **Capturas visuales:** Las capturas incluidas en el repositorio se conservan en [`docs/screenshots/`](screenshots/); no equivalen a un nuevo pase visual de la versión actual.
- **Ejecutable:** Las notas de [`v2.1.2`](releases/v2.1.2.md) describen las variantes Windows x64. La existencia, integridad y comportamiento de cada artefacto compilado se verifican por separado, con pruebas sobre la versión y variante efectivas. Este documento no registra un nuevo pase de compilación, ejecución de las suites, pruebas de escritorio, restauración ni compatibilidad entre versiones.
