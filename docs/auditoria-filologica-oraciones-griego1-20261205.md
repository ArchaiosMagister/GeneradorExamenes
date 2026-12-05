# Auditoría filológica del banco de Griego I — revisión del 5 de diciembre de 2026

**Ámbito:** corpus de 350 oraciones en `data/greek1-sentences-draft.json`, PR #240. **Estado: revisión filológica sustantiva realizada, certificación final pendiente.** Todos los registros siguen con `approved: false`.

## Material comprobado

- Cuaderno docente original, 115 páginas; índice de UD0 a UD14, ejercicios de traducción y análisis, vocabulario general final (pp. 107–115).
- `data/greek1-materials.json`: 172 entradas del catálogo existente, agrupadas en bloques léxicos; este fichero no cubre por sí solo todos los lemas del vocabulario final del cuaderno.
- Smyth, *Greek Grammar*, §§181–188 (enclíticos, acentuación y signos de interrogación), https://grammars.alpheios.net/smyth/xhtml/body.1_div1.1_div2.7.html
- Liddell–Scott–Jones, *φυλάσσω / φυλάττω*, https://atlas.perseus.tufts.edu/dictionaries/entry/urn:cite2:scaife-viewer:dictionaries.v1:lsj-n112559/ (perfecto ático **πεφύλαχα**, variantes con κ en otros testimonios).
- LSJ, *κελεύω*, https://logeion.uchicago.edu/κελεύω (perfecto κεκέλευκα, aoristo ἐκέλευσα y régimen con acusativo de persona e infinitivo).
- LSJ, *πιστεύω*, https://logeion.uchicago.edu/πιστεύω (perfecto πεπίστευκα y régimen con dativo).

## Inspección filológica

Se han leído las **350 oraciones** de UD1–14, examinando congruencia con la progresión, concordancia nominal y verbal, articulación de sintagmas, régimen de ἀκούω / ἄρχω / βασιλεύω / μετέχω / πιστεύω, sintaxis de relativos, participios y genitivo absoluto, formación de tiempos y tratamientos de enclíticas. Esta pasada editorial permite corregir errores manifiestos, pero **no equivale a un cotejo independiente y exhaustivamente documentado de cada forma contra ediciones y paradigmas externos**.

| UD | Eje auditado | Evaluación editorial |
| --- | --- | --- |
| 1 | Copulativas, genitivos y acento secundario ante εἰμί | Mantener algunas repeticiones deliberadas; cotejo de enclíticos |
| 2 | Presentes activos, neutros y dativos | Sustituida coordinación prematura en 2.25 |
| 3 | Primera declinación y artículo | Sustituidas coordinaciones prematuras en 3.21 y 3.25 |
| 4 | Preposiciones y régimen verbal | Corregida coordinación prematura en 4.25; genitivos revisados |
| 5 | Adjetivos, sustantivados y coordinación | Sin anomalía morfosintáctica bloqueante inequívoca en esta pasada |
| 6 | Medios/pasivos, infinitivo concertado y artículo con infinitivo | Construcciones revisadas; comprobar glosa de lemas aún no exigibles |
| 7 | Demostrativos, personales, anafórico αὐτός | Concordancias y casos revisados |
| 8 | Tercera declinación e interrogativas | Acento de χρήματά ἐστιν corregido en 8.16; formas interrogativas revisadas |
| 9 | Relativos: concordancia, caso interno y régimen | Las 25 oraciones se examinaron en una pasada editorial |
| 10 | Participios atributivos, apositivos y genitivo absoluto | Replanteada la naturalidad de 10.09; concordancias examinadas |
| 11 | Futuro e imperfecto | Revisadas variantes de futuros medios y secundarios |
| 12 | Aoristos sigmáticos y temáticos | Contraste formal de ἔγραψεν, ἔλαβεν, ἔφυγον, ἔπεμψεν, ἐδίωξεν, entre otros |
| 13 | Perfectos y pluscuamperfectos | Corregidas formas y mejorada diversidad de construcciones; varias formas contrastadas con LSJ |
| 14 | Contractos y temas en -σ | Acentuación de μεγάλά ἐστιν corregida en 14.03; se mantiene distinción entre contractos y neutros de temas en silbante |

## Correcciones introducidas en esta revisión

- **2.25, 3.21, 3.25 y 4.25:** sustituidas construcciones coordinadas, explicadas en el cuaderno a partir de UD5, por frases compatibles con el contenido de su unidad.
- **8.16:** `τίνος τὰ χρήματά ἐστιν;`, con segundo acento ante el enclítico ἐστιν.
- **14.03:** `τὰ τείχη τῆς πόλεως μεγάλα ἐστίν.`, grafía correcta: μεγάλα es paroxítono y el enclítico bisílabo ἐστίν conserva el acento (Smyth, §§183d y 184).
- **10.09:** reemplazada la asociación menos natural de huir y dejar un libro por una construcción militar más coherente.
- **13.07, 13.22 y 13.24:** mejorada la dificultad real de tres oraciones con relativo, genitivo absoluto y perfecto, manteniendo el foco verbal de UD13.
- **1.25 y 4.24:** alternativas menos próximas a otras frases del mismo bloque.

## Controles estructurales y de procedencia ejecutados

En la última comprobación: 350/350 identificadores únicos; 350/350 textos distintos; 25 registros en cada UD1–UD14; **7 B / 12 M / 6 A en cada unidad**; 0 aprobados; 0 entradas en forma Unicode no NFC; 0 signos ASCII `?`; 0 etiquetas de coordinación/elipsis anteriores a UD5. El cotejo del texto normalizado de las 350 frases contra las palabras concatenadas extraídas del cuaderno no detecta ninguna frase completa ni secuencia compartida de cinco palabras consecutivas. Esta comparación **no es una prueba de independencia textual absoluta**: no detecta necesariamente perífrasis, sustituciones léxicas, orden distinto o coincidencias con materiales no incluidos en el cuaderno.

## Reservas que impiden la certificación de publicación

1. **Vocabulario por unidad:** hay que cerrar un inventario lematizado palabra a palabra y contrastarlo con el listado completo de pp. 107–115 y con la configuración de exigibilidad que efectivamente aplica el generador. El catálogo de 172 entradas incluye bloques generales y no cubre por sí solo todos los lemas.
2. **Formas verbales complejas:** contrastar individualmente todos los perfectos y pluscuamperfectos de UD13 con una fuente morfológica independiente; el perfecto clásico de φυλάσσω es πεφύλαχα (LSJ), pero el paradigma contiene variantes históricas con κ y no debe normalizarse a ciegas.
3. **Diversidad y dificultad:** hay múltiples frases parecidas, sobre todo en las copulativas de UD1 y en perfectos de UD13. Se han detectado pseudoduplicados que merecen decisión editorial antes de poner varios en un mismo examen.
4. **Pruebas del motor:** este archivo no está integrado en el generador; siguen pendientes pruebas de glosario, regeneración, filtros, exportaciones, restauración de borradores y funcionamiento web/PWA, en castellano y valenciano.

**Conclusión editorial:** No se han hallado incoherencias sintácticas sistemáticas que invaliden por completo el corpus. Las correcciones realizadas son sustantivas, pero los controles disponibles no justifican afirmar precisión filológica al 100 %. Conservar la PR #240 en borrador y no cambiar `approved` antes del último cotejo y aprobación docente.


## Revisión cruzada del 5-12-2026

Se han corregido 28 atribuciones léxicas semánticamente equivocadas, unificado 29 asignaciones ortográficas, sincronizado ambos inventarios y reconstruido la cobertura del glosario. La anotación anterior de UD14.03 sobre `μεγάλά ἐστιν` se rectifica: la versión del corpus `μεγάλα ἐστίν` es correcta de acuerdo con Smyth, §§183d–184. El umbral bloqueante de pseudoduplicados queda armonizado en 0,75. Véase `docs/banco-griego1-tres-comprobaciones-20261205.md`. **Siguen pendientes las certificaciones externas y la integración del motor; no publicar.**


**Segunda pasada léxica, mismo día:** se corrigen además los siete pronombres relativos `ἣ`, `ᾗ`, `ὃ` y `οἳ` mal clasificados como formas del artículo `ὁ`, y el genitivo `διδασκάλου`, que pertenece al nombre `διδάσκαλος` y no al verbo `διδάσκω`. Total acumulado: **36 atribuciones léxicas semánticas corregidas**.
