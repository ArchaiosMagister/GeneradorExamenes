# Banco aprobado de oraciones de Latín I

## Alcance y aprobación docente

Incorporación de las 250 entradas facilitadas en `Latin_I_banco_250_borrador.json` y `Latin_I_banco_250_revision.txt`, retomada el 4 de diciembre de 2026. El profesor había aceptado todas las oraciones y confirmado la distribución en las diez unidades del cuaderno de Latín I.

Los dos adjuntos coinciden exactamente en identificador, oración, dificultad y etiquetas. El banco integrado, `data/latin1-sentences.json`, conserva los seis campos descriptivos de cada registro sin alteración; únicamente cambia `approved` de `false` a `true` para reflejar la aprobación previa. No se convierte la aprobación del texto en acreditación automática de análisis morfológicos.

Hay 25 entradas por unidad: 7 básicas, 12 medias y 6 avanzadas. Total: 70 B, 120 M y 60 A. La dificultad es relativa a la unidad de incorporación. Los 250 identificadores y textos son únicos. Las entradas que reúnen varios enunciados, incluidas las 32 con punto y coma, siguen siendo un único elemento seleccionable.

| Unidad | Contenidos de incorporación |
| --- | --- |
| UD1 | Primera y segunda declinación; presente e infinitivo |
| UD2 | Adjetivos, preposiciones, locativo e imperfecto |
| UD3 | Personales, sustantivación, pasiva e imperativo |
| UD4 | Tercera declinación; perfecto y pluscuamperfecto activos |
| UD5 | Adjetivos de tercera, fórico, reflexivo y predicativo |
| UD6 | Demostrativos y relativas |
| UD7 | Cuarta y quinta declinación, deponentes de infectum y futuro |
| UD8 | Identidad, énfasis, causales y acusativo con infinitivo |
| UD9 | Grados, perfectum pasivo, deponentes y semideponentes |
| UD10 | Participios, ablativo absoluto, extensión y régimen verbal |

Las etiquetas originales son descriptores docentes para seleccionar, no un análisis exhaustivo de cada oración. Las familias curriculares del selector sirven para ponderar variedad y cobertura; no añaden construcciones al banco ni alteran sus unidades.

## Selección y conservación del examen

Se reutiliza el motor local del banco de Latín 4.º. Ambos bancos suman 450 entradas y se filtran por asignatura y aprobación, también cuando se reconstruye la cobertura de las oraciones que se conservan. La selección acumulativa admite únicamente registros hasta la mayor unidad gramatical marcada y da prioridad a las unidades elegidas.

El apartado Oraciones ofrece introducción manual o selección automática, dificultad básica/media/avanzada/equilibrada, edición bidireccional, bloqueo, sustitución individual y regeneración de las filas desbloqueadas. Los textos editados se conservan hasta que el profesor solicita su sustitución. Si no existe una alternativa compatible o no se pueden cubrir los contenidos solicitados, se informa en el panel.

En Latín I se añade **Unidades del cuaderno para las oraciones**, con UD1–UD10. Su estado pertenece al curso y modelo de examen. Inicialmente sigue las unidades generales compatibles: UD1–UD8 se corresponden directamente y UD9–10 se expande a ambas unidades. El bloque léxico UD11–12 no se convierte implícitamente en UD10: permite escoger una unidad gramatical de forma expresa.

La elección específica de las oraciones no cambia las unidades del vocabulario, su exigibilidad, las preguntas de morfología ni los borradores anteriores. El botón **Usar unidades del examen** restablece el seguimiento de la selección general. Cambiar unidades o dificultad solo modifica la configuración; la sustitución requiere pulsar Otra o Regenerar.

Los borradores conservan textos, bloqueos, modo, dificultad y selección gramatical específica. Un borrador anterior sin esta propiedad sigue las unidades generales y conserva sus contenidos. Los controles se ofrecen en castellano y valenciano.

## Distribución y pruebas

El constructor valida e incrusta ambos bancos en `offline.html`; la PWA almacena los dos JSON. El paquete publicable incluye los datos mediante `scripts/pack-site.sh`.

Comprobaciones locales realizadas durante la incorporación:

- 84 comprobaciones de fuentes, bancos, persistencia y auditorías: correctas.
- Integridad y elegibilidad de ambos bancos en todas sus unidades; ausencia de duplicados y anticipación curricular; dificultades y aislamiento entre asignaturas.
- Regresión semántica para que imperfecto no cuente como perfecto, yuxtaposición no cuente como aposición y semideponente no cuente como deponente de infectum.
- Selección independiente UD9/UD10, bloques léxicos intactos, cambios de configuración sin regeneración, recarga y restauración de borradores nuevos y anteriores: web/autónomo, castellano/valenciano.
- Actualización del glosario y conservación de decisiones docentes: ambos cursos, web/autónomo.
- Aislamiento de otras preguntas, enunciados, términos editados, subapartados y puntuaciones durante sustitución, regeneración y restauración: ambos cursos en UD1 y UD6+UD8, web/autónomo.
- Cuatro descargas DOCX y cuatro PDF reales: ambos cursos y versiones, con texto vigente y sin controles docentes. El PDF mantiene el formato rasterizado existente; las pruebas contrastan el contenido enviado al renderizador y la estructura del archivo.
- Pruebas existentes de puntuación y borradores manuales de Latín y Griego, ampliadas al modo automático de ambos cursos.
- PWA instalada y recargada sin red: ambos bancos completos en caché, borradores y actualización voluntaria correctos.

Los escenarios autónomos del banco se ejecutan bloqueando solicitudes adicionales. Las pruebas nuevas forman parte de la CI obligatoria. La rama debe superar esa CI antes de la fusión; publicar en GitHub Pages es un paso posterior independiente.

## Trazabilidad de los archivos

| Archivo | SHA-256 |
| --- | --- |
| Adjunto JSON original | `dbde1e46a9dacd4404f0c45207e1044cda05a98a978e71d64fabadb08b769aee` |
| Adjunto TXT original | `e5af0211ba31e7e776d72f838b8d0244d32ef1418168919111c14363c99bb5ea` |
| Banco aprobado integrado | `6790366a45cecac1f5dabf2fa36635f55fa31ad07e7777f342fd4560dcb48da0` |
