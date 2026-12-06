# Banco exclusivo de fichas de repaso — trabajo en curso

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
