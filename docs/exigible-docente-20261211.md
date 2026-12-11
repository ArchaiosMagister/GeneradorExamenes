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
