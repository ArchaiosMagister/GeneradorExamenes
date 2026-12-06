# Banco exclusivo de fichas de repaso

El estado actual figura en [Cierre e integración](#cierre-e-integración). Los apartados anteriores a ese cierre documentan las fases de elaboración.

## Objetivo

40 oraciones originales por unidad (mínimo 35 solo si se justifica): Latín 4.º ESO, 8 UD (320); Latín I, 10 UD (400); Griego I, 14 UD (560; UD0 introductoria excluida). Total: 1.280. Reparto inicial orientativo de cada UD: 10 B, 20 M, 10 A. La dificultad se mide dentro de la propia unidad. Las oraciones se crean ex novo, sin reciclar las de examen ni permutar sus palabras.

## Entrega inicial

80 candidatas de UD1 de Latín 4.º y Latín I. Los JSON de `data/review/` son borradores, con identificador independiente, `scope: "review"` y `approved: false`. No se cargan en la web. No se toca ningún banco de examen ni el HTML actual. Cotejo normalizado de los 800 registros existentes en main: ligaduras, diacríticos, mayúsculas, puntuación, orden de palabras, distancia de edición de un token y cláusulas repetidas; incluye también todas las candidatas del mismo idioma. `node scripts/test-review-sentence-drafts.cjs` reproduce la comprobación estática. Esta prueba no certifica por sí sola la morfosintaxis ni la proximidad semántica. Revisión docente/filológica adicional pendiente antes de aprobar.

## Progresión

Usar como fuentes curriculares la programación vigente del repositorio, los cuadernos docentes y las matrices del banco de examen (no sus frases). En Latín 4.º: UD1 primera declinación y estructuras elementales ya documentadas con verbos dados, UD2 segunda declinación y presente, UD3 adjetivos/preposiciones, UD4 imperfecto, UD5 tercera declinación, UD6 perfecto y pasiva, UD7 adjetivos de tercera y pluscuamperfecto, UD8 cuarta/quinta y pronombres. No anticipar flexión verbal no enseñada por usar un verbo dado.
Latín I: seguir docs/banco-oraciones-latin1.md (10 UD). Griego I: seguir docs/banco-oraciones-griego1-borrador.md y data/greek1-validation.md (14 UD). Resolver antes de redactar Griego UD1–2 la diferencia entre el artículo masculino presente como apoyo en el banco existente y el artículo enseñado expresamente en UD3. No anticipar paradigmas, construcciones, tiempos, regímenes ni concordancias. Vocabulario no exigible: glosa, no anticipación gramatical.

## Integración pendiente obligatoria

- Motor de selección con ámbitos explícitos; el banco de fichas y el de exámenes nunca se mezclan ni siquiera al agotar candidatos. Conservar los JSON de examen y su API actual. La selección de repaso es acumulativa hasta la UD más avanzada, con prioridad para las UD seleccionadas.
- En index.html, sentenceContext actualmente usa únicamente curso/modelo. El evento sheetType cambia el encabezado sin cambiar las oraciones. Separar también el almacenamiento de líneas, configuración, bloqueos y recuperación de filas por tipo de documento. Los datos antiguos de ámbito desconocido no deben migrar automáticamente a fichas: conservar como legado de examen o permitir recuperación explícita sin perder datos. El cambio de tipo debe cambiar las oraciones sin regenerar las otras preguntas.
- No sobrescribir ediciones del profesor; mantener glosario y lematización automática, sustitución independiente, ligaduras latinas, griego politónico y ES/VA. Advertir insuficiencia sin recurrir al otro banco. No incorporar solucionarios ni autocorrección.
- Revisar por unidad cada candidata (morfología, sintaxis, regímenes, léxico, dificultad y proximidad semántica), completar las 32 UD y certificar el número de entradas antes de aprobarlas. Añadir comprobaciones de aislamiento en navegador, exportaciones, restauración de borradores y cambio de tipo, versión offline reproducible y PWA.
- No activar ni publicar hasta tener completos y revisados los bancos y superar CI.

## Latín 4.º ESO — corpus completo en borrador (6-12-2026)

Se han preparado las 320 oraciones, 40 por UD1–8, con 10 básicas, 20 medias y 10 avanzadas por unidad. Todas son entradas nuevas de ámbito review, todavía no habilitadas. Latín I conserva las 40 candidatas de su UD1. Los bancos de examen permanecen intactos.

| UD | Foco adoptado |
| --- | --- |
| 1 | Primera declinación (incluidos masculinos), sujeto, CD, genitivo, dativo, vocativo y copulativas con formas verbales dadas, sin preposiciones ni adjetivos. |
| 2 | Segunda declinación, neutros y pluralia tantum, presente de indicativo, ablativo de medio y modo sin adjetivos ni preposiciones. |
| 3 | Adjetivos de primera clase, concordancia, posesivos de primera clase y preposiciones, incluido contraste de lugar/dirección. |
| 4 | Imperfecto activo de las conjugaciones regulares y de sum, contraste con presente. |
| 5 | Tercera declinación sustantiva (consonánticos, temas en -i y neutros), paradigmas especiales, genitivo plural y ablativos, sin adjetivos de tercera. |
| 6 | Perfecto activo y de sum, presente e imperfecto pasivos, agente y causa eficiente. |
| 7 | Adjetivos de tercera declinación y pluscuamperfecto activo y de sum; vetus y dives. |
| 8 | Cuarta y quinta declinaciones, personales y reflexivos; no se anticipan demostrativos ni relativos. |

Criterio conservador: se ha descartado anticipar adjetivos de primera clase en UD2 y de tercera en UD6, aunque aparecen en algunas oraciones del banco de examen vigente. No se han alterado esos ejemplos originales. Las formas de presente de UD1 siguen el modelo existente (formas verbales dadas).

Revisión inicial: se revisó manualmente el reparto curricular, se eliminaron candidatos muy próximos, se sustituyó el irregular offert en UD2 y se revisaron voces pasivas, complementos de agente/causa eficiente, genitivos y pronombres. Se reforzó la cobertura de 2.ª persona singular y plural en imperfecto pasivo, y los reflexivos de UD8. No se han generado oraciones a partir de permutaciones automáticas.

Comprobación reproducible: IDs, ámbito, estado no aprobado, 40 por unidad, reparto B/M/A, ligaduras, colisiones normalizadas y cláusulas repetidas. La comprobación estática realizada sobre el corpus completo no detectó coincidencias con los 450 textos de los bancos latinos de examen ni con las 40 candidatas de Latín I. Los 350 textos griegos pertenecen a otra lengua y sus IDs también se cotejan. Un control complementario de frases de cinco o más palabras con dos ediciones de token y casi todos los vocablos compartidos tampoco detectó candidatos frente a los exámenes latinos.

Pendiente: segunda revisión filológica individual con el cuaderno y el vocabulario exigible (el cotejo estático no demuestra ausencia de toda proximidad semántica ni acredita por sí solo todos los paradigmas); después, habilitar el banco e integrar los estados independientes del selector, glosario, PWA y exportaciones. No se ha ejecutado CI de navegador para esta fase de datos.

## Auditoría editorial del corpus completo de Latín 4.º ESO · 6-12-2026

**320/320 oraciones revisadas** frente a los contenidos del cuaderno docente y las listas exigibles del repositorio. Se mantienen los 40 registros por unidad y las dificultades 10 B / 20 M / 10 A. Frente al primer borrador completo, 108 entradas han cambiado (texto: 104; solo etiquetas: 4). Historial de sustituciones y motivos: `data/review/latin4-audit-changes.json`.

El cuaderno confirma infinitivo en UD2, vocativo e imperativo en UD3 y locativo en UD4. Se han completado esos contenidos, el genitivo de neutros en -i de UD5, la cobertura de personas en pasiva de UD6, la anterioridad temporal de UD7 y la flexión de res, rei y los genitivos pronominales de UD8. Se reserva el vocativo como contenido específico de UD3, aunque el cuaderno y el banco de exámenes contienen ejemplos previos; no se ha tocado el banco de exámenes. Se conservan en UD1 las formas verbales dadas, conforme a los ejercicios del cuaderno.

### Cotejo léxico

Registro interno `data/review/latin4-lexical-audit.json`, vinculado al blob exacto del corpus y de las fuentes. 1736 apariciones de palabras, 810 formas normalizadas distintas, 242 lemas que necesitan glosa en al menos una UD; cada uno tiene propuesta de significado en castellano. 0 apariciones sin asignación editorial; esto no equivale a una certificación automatizada por un analizador independiente. Se identificaron 1252 apariciones con coincidencia lema-forma en el índice docente y 484 sin coincidencia exacta en los índices consultados (resueltas mediante lectura editorial). No se promueven esas lecturas al banco general. Las preposiciones, conectores y pronombres se cuentan por separado; la glosa pendiente de traducción al valenciano no se publica.

| UD | Exigibles | Necesitan glosa | Elementos gramaticales | Pronombres |
| --- | ---: | ---: | ---: | ---: |
| 1 | 121 | 51 | 16 | 0 |
| 2 | 137 | 34 | 17 | 0 |
| 3 | 92 | 102 | 50 | 0 |
| 4 | 101 | 88 | 39 | 0 |
| 5 | 78 | 107 | 37 | 0 |
| 6 | 86 | 80 | 46 | 0 |
| 7 | 123 | 74 | 34 | 0 |
| 8 | 106 | 69 | 27 | 21 |

Se ha reducido la carga léxica de UD1–2: 132 → 51 y 111 → 34 apariciones no exigibles en la clasificación léxica aplicada. El resto del vocabulario no exigible se conserva como apoyo, con glosa; no anticipa por sí mismo un fenómeno gramatical.

### Separación y pruebas

Cotejo de las 320 oraciones contra los 450 textos latinos de examen, las 40 candidatas de Latín I, los demás registros de repaso de 4.º y 122 ejemplos textuales identificados en el cuaderno (incluyendo continuaciones recuperables): 0 colisiones conforme a los cuatro controles. No se afirma que la extracción de ejercicios abarque todo el texto de las 89 páginas o elementos no recuperables. No se han modificado los bancos de examen.

El script `node scripts/test-latin4-review-lexical-audit.cjs` protege la vinculación exacta del informe, la cobertura de apariciones y las glosas, las cuotas y las principales incorporaciones curriculares. Las comprobaciones equivalentes se han hecho sobre los datos mediante ejecución de JavaScript en esta auditoría. El script se incorpora para futuras ejecuciones locales/CI; todavía no se ha ejecutado el proceso de navegador ni validado la exportación de las fichas.

**Estado:** auditoría editorial terminada, corpus todavía no seleccionable. Pendiente integración de ámbitos, glosas en ES/VA y pruebas de la interfaz, Word/PDF, glosario y modo autónomo; no se publica esta rama.

## Latín I — 400 oraciones de repaso y auditoría editorial (6-12-2026)

Se han completado las diez unidades del cuaderno docente (no se cuenta la introducción), 40 por unidad, 10 B / 20 M / 10 A. El corpus permanece no habilitado, con identificadores de ámbito review. Se ha leído el cuadro de contenidos de las diez UD del cuaderno y contrastado con docs/banco-oraciones-latin1.md.

| UD | Foco |
| --- | --- |
| 1 | Primera y segunda declinaciones, presente e infinitivo concertado. |
| 2 | Concordancia adjetival, locativo, ablativo sin preposición, preposiciones e imperfecto. |
| 3 | Personales, sustantivación, pasiva de infectum y agente, imperativo. |
| 4 | Tercera declinación, perfecto y pluscuamperfecto activos, aposición y dativo de aproximación. |
| 5 | Adjetivos de tercera, reflexivo, fórico, predicativo del sujeto y del CD. |
| 6 | Demostrativos, adverbios demostrativos, relativo en los distintos casos y sin antecedente expreso. |
| 7 | Cuarta y quinta declinaciones, futuro activo y pasivo, deponentes de infectum, dativo posesivo. |
| 8 | Idem, ipse, acusativo con infinitivo de presente activo/pasivo y perfecto activo, causal de indicativo con quod. |
| 9 | Comparativos y superlativos adjetivales/adverbiales, perfectum pasivo, perfecto deponente y semideponente. |
| 10 | Participios de presente y perfecto concertados, ablativo absoluto participial y nominal, acusativo de duración/distancia, régimen verbal. |

Se han corregido durante la elaboración las formas y construcciones anticipadas y las variantes demasiado cercanas. Tras el primer corpus completo se han modificado 57 identificadores distintos; el historial está en data/review/latin1-audit-changes.json. No se ha modificado ninguna oración de Latín 4.º ni de examen.

### Revisión léxica

data/review/latin1-lexical-audit.json registra 2570 apariciones (1153 formas), con glosas en castellano para 307 lemas que necesitan apoyo en al menos una UD. 0 pendientes de glosa y de asignación editorial; 1677 coincidencias lema-forma en el índice docente, 5 adicionales en UniMorph y 888 asignaciones editoriales sin coincidencia exacta. La coincidencia no demuestra el análisis contextual; no se presenta como certificación externa. Se han reutilizado glosas del vocabulario docente y del informe de Latín 4.º y completado/corregido acepciones cuando era necesario.

Los bloques léxicos UD9–10 y UD11–12 del programa no son las diez UD gramaticales: no se inventa una división por unidad. Se mantiene la glosa de apoyo para el bloque UD9–10 durante UD9 y se considera completado en UD10. El bloque UD11–12 no se adelanta.

| UD | Exigible | Exigible bloque final | Glosa | Elementos gramaticales | Pronombres | Numerales |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 103 | 0 | 83 | 17 | 0 | 0 |
| 2 | 102 | 0 | 111 | 55 | 0 | 0 |
| 3 | 93 | 0 | 69 | 52 | 27 | 0 |
| 4 | 105 | 0 | 99 | 39 | 0 | 0 |
| 5 | 157 | 0 | 58 | 31 | 26 | 0 |
| 6 | 137 | 0 | 65 | 33 | 54 | 0 |
| 7 | 152 | 0 | 50 | 40 | 14 | 0 |
| 8 | 170 | 0 | 39 | 25 | 30 | 0 |
| 9 | 169 | 0 | 48 | 42 | 17 | 0 |
| 10 | 157 | 12 | 43 | 31 | 3 | 12 |

### Pruebas y alcance

0 coincidencias detectadas con las 450 oraciones latinas de examen, las 320 de repaso de 4.º y el propio banco de Latín I con normalización, reordenación, distancia de un token y cláusula repetida. 0 alertas adicionales de dos ediciones de token con casi todos los vocablos compartidos frente a los otros bancos latinos. Esto no demuestra ausencia de toda proximidad semántica. Los tres blobs de examen y el blob de repaso de 4.º se han cotejado contra sus versiones anteriores y son idénticos.

Se consultó el cuadro de contenidos de las diez unidades del cuaderno original, pero falló el acceso a la copia de biblioteca al intentar extraer exhaustivamente sus oraciones para el cotejo adicional. **No se declara completado ese cotejo de duplicidades con todos los ejemplos del cuaderno.** No hay que reconstruir el corpus; completar esa comprobación si se dispone de la copia.

Se incorporan scripts/test-latin1-review-lexical-audit.cjs y la ampliación de scripts/test-review-sentence-drafts.cjs. Se han ejecutado controles equivalentes sobre los datos mediante JavaScript; no se ha ejecutado Node/CI ni navegador para esta fase. Pendiente completar Griego I y luego integrar y probar la webapp, las glosas ES/VA, selección y almacenamiento de ámbitos independientes y exportaciones. No publicar ni exponer el registro editorial como solucionario.

## Griego I — 560 oraciones de repaso y revisión editorial (6-12-2026)

Catorce UD (sin UD0), 40 candidatas por UD, 10 B/20 M/10 A. Se ha leído el cuadro de contenidos del cuaderno docente y seguido el temario vigente. El artículo se usa como apoyo en UD1–2, tal como hacen los ejemplos del propio cuaderno; su paradigma se exige desde UD3. Los bloques de vocabulario exigible se conservan indivisibles (UD1–4 y UD6–7). No se anticipa la enseñanza de tiempos o de construcciones por el mero hecho de que se haya facilitado una glosa.

| UD | Foco |
| --- | --- |
| 1 | Segunda declinación masculina, copulativas y εἰμί. |
| 2 | Segunda declinación neutra y presente predicativo. |
| 3 | Primera declinación y artículo. |
| 4 | Preposiciones y régimen verbal. |
| 5 | Adjetivos de primera clase, sustantivación, coordinación. |
| 6 | Media/pasiva e infinitivo. |
| 7 | Personales, demostrativos y anafórico. |
| 8 | Interrogativos/indefinidos y tercera declinación. |
| 9 | Relativo. |
| 10 | Participio de presente y genitivo absoluto. |
| 11 | Imperfecto y futuro. |
| 12 | Aoristos sigmáticos y temáticos. |
| 13 | Perfecto y pluscuamperfecto. |
| 14 | Temas en silbante y contractos. |

Se han corregido 43 candidatas tras el borrador completo, con historial en `data/review/greek1-audit-changes.json`. Cotejo normalizado frente a 350 oraciones griegas de examen, 394 ejemplos de la copia corregida del cuaderno en el repositorio y las demás candidatas del mismo idioma: 0 coincidencias conforme a las pruebas. Control complementario de dos ediciones de token contra examen: 0 alertas.

Registro `data/review/greek1-lexical-audit.json`: 4484 apariciones; 207 lemas con glosas propuestas en castellano, 0 asignaciones o significados sin registrar. 1092 apariciones asignadas a partir del índice docente, 450 a partir de la auditoría previa de examen, 787 por lectura editorial y 2155 elementos funcionales. Estas lecturas no equivalen a certificación filológica independiente; deben verificarse las acepciones, la morfología contextual, las tildes y espíritus y las etiquetas genéricas antes de activar la selección. No se convierten las glosas en vocabulario exigible.

## Entrega de los tres bancos

1.280 candidatas: Latín 4.º 320, Latín I 400, Griego I 560. Los 800 registros de examen y los dos blobs latinos de repaso previos a esta fase se conservan idénticos. Cero colisiones según los controles estáticos conjuntos. Se han ejecutado controles equivalentes de estructura, cuotas, duplicidad y registro léxico con JavaScript; se amplía `scripts/test-review-sentence-drafts.cjs` y se añade `scripts/test-greek1-review-lexical-audit.cjs`. No se han ejecutado Node/CI ni pruebas de navegador en esta fase. Siguen pendientes la comprobación adicional de las oraciones del cuaderno de Latín I, cierre filológico contextual y etiquetas específicas de Griego I, glosas y enunciados ES/VA, e integración técnica y pruebas de los tres ámbitos. Todos los borradores conservan approved:false; no se han publicado.

## Cierre e integración

Se incorporan los tres corpus existentes a la selección de **Ficha de repaso**. Cada una de las 32 unidades conserva 40 oraciones, con 10 básicas, 20 medias y 10 avanzadas. Los tres archivos de examen conservan los mismos blobs que el commit de partida `6bfdd0b34fdd5193a3623dd1fc4c71ce4e4ca0b9`.

- **Griego I.** Se precisaron las etiquetas de las 560 oraciones. En UD3 se sustituyeron dos genitivos regidos que anticipaban la UD4. Se desambiguó el interrogativo de UD8 con un destinatario en dativo y un verbo de segunda persona. En UD9 se corrigió `καλή ἐστιν`. El historial registra los textos y etiquetas por identificador. Se actualizaron formas, frecuencias y glosas en el registro léxico. [Smyth, §§ 182–183](https://grammars.alpheios.net/smyth/xhtml/body.1_div1.1_div2.7.html)
- **Latín 4.º ESO y Latín I.** Se conservaron los textos y las etiquetas de los corpus ya auditados. Se releyeron los textos de las 18 unidades frente a la progresión registrada y se verificaron las cuotas y las colisiones entre los bancos. El cotejo íntegro con los ejemplos del cuaderno original de Latín I sigue pendiente de disponer de la copia.
- **Sorteo y estado.** La ficha da prioridad a las unidades marcadas y admite gramática acumulativa hasta la más avanzada. Cada combinación de asignatura, modelo y tipo conserva sus filas, cantidad, dificultad, unidades propias, bloqueos y, en griego, el enunciado de la actividad. Los borradores antiguos sin tipo se recuperan como exámenes. Se puede editar en ambos sentidos y sustituir una fila sin regenerar las otras preguntas.
- **Vocabulario y distribución.** Las glosas revisadas en castellano y valenciano se aplican al contexto de las oraciones de repaso y se pueden editar. Las correcciones del profesor tienen prioridad y se guardan en el borrador. Collatinus y Eulexis siguen disponibles para las consultas y la lematización de las formas pendientes. La web y la PWA cargan los mismos corpus, incorporados también en el HTML autónomo. El empaquetado distribuye las glosas de apoyo y deja fuera los registros editoriales de repaso.

Para reproducir la distribución, ejecutar `node scripts/build-review-sentence-glosses.cjs --check` y `node scripts/build-offline.mjs`. Las pruebas de regresión cubren el agotamiento de un banco, la conservación de enunciados editados al cambiar de tipo, las ediciones del glosario, la recarga, los borradores antiguos y la pertenencia de las oraciones a su corpus en las exportaciones.

Comprobaciones superadas en local

- Cuatro pruebas específicas de corpus y auditorías, con 8.790 apariciones verificadas y cero colisiones según los controles de texto normalizado, reordenación, distancia de un token y cláusula repetida.
- Lote de 91 comprobaciones sin navegador, siete pruebas Python, índice de lematización regenerado sin cambios y HTML autónomo reproducible.
- Regresión de aislamiento en Chromium, tanto en el sitio como en `file://` con la red deshabilitada.
- Word y PDF en Chromium y WebKit para examen y repaso en los tres cursos, tanto en el sitio como en el HTML autónomo. La PWA instalada también sorteó oraciones del banco de repaso sin conexión.
- Consultas reales de Collatinus y Eulexis con los ejemplos del test complementario.
- Matriz local de Chromium completada con 90 ejecuciones, incluidas las reejecuciones de los casos corregidos o que requerían la ruta local de Playwright. La batería de compatibilidad cubrió WebKit, perfiles móviles, exportación y persistencia.
