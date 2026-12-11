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

## Gestor de altas y Word (avance para integrar con Codex)

Se añade búsqueda explícita por lema o forma flexionada desde el gestor, sin filtrar por antigua unidad léxica: lectores locales Collatinus/Eulexis enriquecidos por Lexicon, consulta del diccionario privado instalado mediante su API y reutilización del selector de acepciones/instalación/traducción de Lexicon. Los resultados son propuestas: el profesor elige lectura, revisa enunciado y significado, y confirma el alta en curso/unidad. La identidad de la lectura se conserva cuando está disponible, pero la migración canónica y los homógrafos siguen pendientes de completar en el núcleo. El formulario no modifica las otras preguntas ni el diccionario al buscar.

El gestor ofrece unidades programadas (también vacías) y bloques de los documentos docentes, sin utilizar vocab.unit. En Latín las UD9–10 y el bloque UD8–9 se marcan como reserva para la exportación; el profesor puede incluirlos explícitamente. Esta opción es exclusiva del gestor, no habilita unidades de examen.

Exportación DOCX real, offline, independiente de la vista del examen: A4, Palatino Linotype 10,5, márgenes laterales de 3 cm y verticales 2,5 cm, títulos y bloques en una columna y vocabulario en dos columnas de Word (secciones continuas, separación 1,25 cm), orden alfabético por bloque, notas gramaticales en redonda, latín en cursiva y griego sin cursiva. Latín I incluye numeración PAGE | NUMPAGES. Las traducciones pendientes se advierten antes de exportar. Los DOCX originales no se suben al repositorio. La maquetación está basada en la inspección de sus propiedades OOXML, no se ha validado visualmente el documento generado todavía; Codex debe exportar, abrir y cotejar los tres Word reales, corregir paginación y comprobar el comportamiento en WebKit/iPad.

Pendiente: conectar el buscador a la API canónica común definitiva, cubrir homógrafos y acepciones sin depender de examKey, preservar identidades en copias/importaciones, comprobar campos editados durante búsquedas asíncronas, actualizar offline.html y ejecutar toda la CI sin publicar.

Se ha extraído la consulta a ExaminaLexicon.searchPicker (adaptador de integración), con búsqueda morfológica local, artículos instalados y sugerencias de prefijo cuando la distribución lo admite. El gestor usa la asignatura elegida también para clasificar candidatos. Los resultados tardíos no sobrescriben automáticamente los campos si se han editado durante la consulta. En la exportación se han comprobado programáticamente 117/104/172 fichas sin reserva latina y 127 de Latín 4.º al incluirla; no se ha ejecutado Word ni el navegador.
