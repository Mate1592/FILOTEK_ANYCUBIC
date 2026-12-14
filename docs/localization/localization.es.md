# Catálogos de traducción y paquetes de idioma sin conexión

[English](localization.md) · [Español](localization.es.md) · [Italiano](localization.it.md) · [Português (Brasil)](localization.pt.md)

[Volver al README](../README.es.md)

Filoteca 2.1.2 incluye seis catálogos de interfaz en archivos JSON independientes, codificados en UTF-8, en `src/shared/locales/`:

- `src/shared/locales/es.json` (español — catálogo de referencia)
- `src/shared/locales/en.json` (inglés)
- `src/shared/locales/pt.json` (portugués de Brasil)
- `src/shared/locales/it.json` (italiano)
- `src/shared/locales/de.json` (alemán)
- `src/shared/locales/fr.json` (francés)

## Editar las traducciones incluidas

1. Edita los valores correspondientes en `src/shared/locales/<lang>.json`.
2. Conserva exactamente los marcadores con nombre, como `{count}`, `{grams}`, `{name}` y `{hex}`, incluido el número de veces que aparecen. No cambies las claves, los nombres de productos ni los identificadores.
3. Si añades una clave, añádela a los seis archivos JSON.
4. Desde la raíz del repositorio, comprueba la coincidencia de claves, los marcadores y las referencias. Con Python 3 y las dependencias de desarrollo instaladas, ejecuta:

```sh
python scripts/check-locales.py
npm run typecheck
npm run test:tools
npm run test:localization
```

## Paquete de idioma opcional sin conexión (`translations.v1.json`)

La aplicación de escritorio admite un paquete local opcional que sustituye textos al iniciarse, sin acceso a internet ni cambios en la base de datos.

1. Copia los seis archivos JSON de `src/shared/locales/` a una carpeta de trabajo (por ejemplo, `edited-catalogs/`) y edita solo los valores de texto que quieras sustituir. Usa los catálogos de la misma versión que la aplicación instalada.
2. Desde la raíz del repositorio, genera un paquete compacto que contenga únicamente los cambios:

```sh
python scripts/make-language-pack.py edited-catalogs translations.v1.json
```

3. Usa **Ajustes → Abrir carpeta de datos** para localizar la carpeta de datos de usuario de Filoteca. Cierra Filoteca por completo (también el proceso en la bandeja del sistema, si está activada) y coloca `translations.v1.json` en esa carpeta, junto a `filoteca.db`. No sustituyas ni edites la base de datos.
4. Reinicia Filoteca. Solo se sustituyen las claves modificadas; las demás entradas siguen utilizando los catálogos incluidos.

## Seguridad y validación

Si `translations.v1.json` no supera la validación (UTF-8 o JSON no válidos, estructura o versión del paquete incorrectas, tamaño superior a 1 MiB, idioma o clave desconocidos, par idioma/clave duplicado, texto vacío, caracteres de control no permitidos o U+FFFD, valor de más de 8192 unidades de código UTF-16 o marcadores `{placeholder}` que no coinciden), se rechaza el paquete completo y Filoteca utiliza sus catálogos incluidos. Elimina o cambia el nombre de `translations.v1.json` y reinicia la aplicación para restaurar todas las traducciones predeterminadas.

Las sustituciones también se aplican a los cuadros de diálogo nativos y a las acciones de la bandeja del sistema, los errores de copias de seguridad, la exportación de cotizaciones y las descripciones de materiales.

Si el paquete se creó para una versión anterior, comprueba cada clave y sus marcadores con los catálogos actuales. Vuelve a generar el paquete a partir de una copia de los catálogos actuales. Filoteca no intenta adivinar qué clave reemplaza a una que ha cambiado de nombre. Un paquete permite sustituir textos existentes, pero no registrar un nuevo idioma de interfaz.
