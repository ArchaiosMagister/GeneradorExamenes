# Rectificación del vocabulario exigible (11/12/2026)

Fuente normativa: los tres documentos de VOCABULARIO PARA EXAMEN entregados por el profesor el 11/12/2026, no los documentos de vocabulario general.

- Latín I: 117 registros en UD1–UD7. No inferir UD8–UD10.
- Latín 4.º: 127 registros, incluido bloque UD8–9 (17) y UD10 (6). Los bloques conjuntos se exigen al completar su última unidad. No habilitar unidades de reserva en el generador de exámenes.
- Griego I: 172 registros; Básicas 11, Preposiciones 11, UDs1–4 29, UD5 39, UDs6–7 28, UD8 30, UD9 14, UD10 10. Se mantienen los enunciados griegos con las correcciones filológicas ya incorporadas; se restituyen las acepciones de διά y ἔτι de los documentos. Las repeticiones por bloque son intencionadas.

La fuente de datos es required-latin-units.js (nombre histórico, contiene las tres asignaturas). La siembra anterior se sustituye una sola vez, guardando el valor anterior de examina_required_v9 en examina_required_antes_20261211; examina_required_docente_20261211 registra la revisión. Las ediciones y vaciados posteriores deben sobrevivir. No se toca el vocabulario general ni las oraciones.

Caso de aceptación Latín I UD4: bos, probus, rex, civis, corpus, silva, peto, porta no son exigibles; dux, consul, miles, hostis, urbs, castra y vinco sí lo son. Civis, corpus y silva se incorporan en UD6.

Pendiente de integrar con las correcciones locales de Codex: reconstrucción de offline.html, actualización de caché, prueba de migración y restauración en navegador, política de restauración de copias antiguas sin reintroducir la antigua siembra (conservar datos personales y mostrar conflictos), revisión de identidad de homógrafos y pruebas de glosario. No publicar esta rama por separado. Los documentos originales quedan fuera del repositorio.

## Aclaración docente: léxico general sin adscripción a unidades

El 11/12/2026 el profesor precisó que sus repertorios generales se entregaron como fuentes para lematizar y traducir, no como listas curriculares. El gestor exigible ya no ofrece la importación masiva del banco general por unidad; sus selectores derivan exclusivamente de las unidades de las listas de examen y asignaciones explícitas del profesor. Se mantienen los bloques conjuntos.

La integración definitiva debe retirar la adscripción por unidad de los repertorios generales y sustituir sus consumidores por el núcleo local de Lexicon, con las aportaciones docentes sin unidad. Las unidades de la programación gramatical, la elegibilidad de formas morfológicas y las unidades del banco de oraciones se mantienen: no son listas de vocabulario exigible. No borrar las glosas, paradigmas ni el historial de correcciones. No habilitar un lema como exigible por estar presente en Lexicon ni por aparecer en un banco de oraciones. Esta rama todavía conserva los campos y usos históricos de vocab.unit para no romper los ejercicios mientras Codex completa la refactorización coordinada.

## Intervención curricular independiente (14/12/2026)

Se parte de los dos primeros commits de la rectificación, sin trasladar el buscador Lexicon ni la exportación Word experimental. Se preserva la lista previa íntegra en almacenamiento local y se ofrece descargarla desde el gestor. No se reactivan automáticamente altas antiguas: no existe procedencia inequívoca que permita distinguir una alta docente del banco general erróneo. Las tres rutas de copia (JSON del gestor, copia de datos, copia unificada) distinguen la revisión curricular; las listas anteriores se archivan para revisión sin alterar el exigible activo. Las nuevas copias llevan requiredRevision. La recuperación de listados archivados exige revisión individual.

Pruebas actualizadas: 117/127/172 registros, bos y dux en Latín I UD4, civis desde UD6, bloques latinos y griegos, conservación de una retirada tras recarga, importación de copias antiguas y altas posteriores. No se modifica la programación de ejercicios, los bancos, los motores ni los perfiles privados de 2027–2028. Pendiente reconstrucción reproducible de offline.html y CI completa antes de publicar.


### Reconstrucción autónoma (14/12/2026)

Se regeneró `offline.html` con Node 22 y `scripts/build-offline.mjs` en GitHub Actions, fuera de main. Commit derivado `768fa34477f69a0c2a5f8bdcae6afbca4693045f`, único archivo modificado `offline.html` (blob `e921d348532749c0464543ea582b6ad9706d4cce`). La comprobación de reproducibilidad y la batería obligatoria siguen intactas.

### Conciliación de las pruebas históricas

La CI del primer HTML autónomo superó reproducibilidad, WebKit y dos grupos Chromium, pero detectó 13 pruebas incompatibles con la nueva fuente curricular, incluida una comparación de objetos de distintos contextos VM. El exigible dispone ahora de una matriz independiente con sus 416 identidades y unidades exactas. Se corrigen 33 enunciados del documento que conservaban grafías anteriores a decisiones filológicas ya incorporadas, sin modificar lemas, unidades ni glosas. Las comprobaciones de las ubicaciones históricas se mantienen sobre el banco general efectivo, no sobre un listado exigible inferido de este. No se suprime ninguna prueba ni se modifica la CI.

Se comprobó independientemente que las 416 identidades y unidades coinciden con la matriz normativa (0 discrepancias), que ninguna corrección del registro editorial reaparece como variante antigua (0 regresiones exactas) y que el banco latino conserva 1106/541 registros. La reconstrucción autónoma posterior está en `f1da09daec649f2a6259144cc87feea11f43a38b` (ejecución 49335848684, satisfactoria).
