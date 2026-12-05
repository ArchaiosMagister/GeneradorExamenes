# Auditoría parcial y depuración del banco de Griego I — 5 diciembre 2026

**Alcance:** 350 entradas en `data/greek1-sentences-draft.json`. Documento de trabajo, **no certificación filológica definitiva**.

## Comprobaciones efectivamente realizadas

- Se volvió a leer el cuaderno docente adjunto, incluido su vocabulario final (pp. 107–115), y se contrastaron el índice UD0–UD14 y los ejercicios de las distintas unidades.
- Se cotejaron las 350 frases contra las líneas textuales extraídas de las 115 páginas. Para el cotejo se ignoraron tildes/espíritus y puntuación, sin sustituir el texto editorial original.
- En la revisión se detectaron **dos coincidencias exactas** con ejercicios del cuaderno: los registros `greek1-1.01` y `greek1-7.06`, que fueron sustituidos. Se detectaron y modificaron también coincidencias como `greek1-4.10`, `greek1-4.14`, `greek1-5.11` y `greek1-14.06`.
- El cotejo posterior encontró **cero coincidencias literales de una línea completa**, **cero apariciones del texto íntegro del registro dentro de una línea** y **cero coincidencias de cinco palabras consecutivas dentro de una línea**. Esta técnica NO garantiza ausencia de coincidencias si el original aparece dividido entre renglones, ni descarta paralelismos estructurales.
- Integridad verificada: 350 IDs únicos; 350 textos únicos; UD1–UD14, cada una con exactamente 25 frases y reparto B/M/A = 7/12/6; `approved: false` en los 350 registros.
- Se editaron entradas de aoristo, perfecto y pluscuamperfecto, algunas de régimen verbal, casos y construcciones poco naturales. La UD13 ya incorpora más lemas y estructuras que el primer borrador; aún requiere revisión de todos los tiempos y acentos.

## Reservas filológicas y curriculares

1. **No se ha completado una verificación independiente de las 350 flexiones y acentos politónicos palabra por palabra**; las comprobaciones estructurales no equivalen a certificar su corrección gramatical.
2. **No se ha cerrado un inventario lematizado** que señale en cada frase el léxico aún no exigible en la unidad según los bloques de `data/greek1-materials.json`; dicho fichero conserva bloques agrupados, no la entrada efectiva exacta de cada lema.
3. **La naturalidad y variedad siguen siendo mejorables** en las unidades iniciales y en UD13. Se han detectado estructuras muy próximas entre registros aunque el texto sea diferente: conviene evitar que la selección produzca exámenes repetitivos.
4. Debe revisarse con especial cuidado el perfecto ático aspirado de `φυλάττω/φυλάσσω`, la variedad de paradigmas de UD13, el contraste de valores de medios/pasivos, la acentuación de enclíticas y la distinción de interrogativos e indefinidos.
5. Para certificar el apartado de duplicidades, es necesaria una comparación normalizada que abarque párrafos partidos en varios renglones, además de detectar semejanzas léxicas y sintácticas cercanas.

## Estado de integración

La PR #240 mantiene **solo archivos de datos y documentación**. No se ha modificado el motor de selección, los bancos latinos, el generador de exámenes, las exportaciones o la PWA. No se ha ejecutado la matriz CI obligatoria para una integración de Griego I; **no fusionar ni publicar** hasta superar revisión filológica y las pruebas funcionales.
