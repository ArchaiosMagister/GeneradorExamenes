# Consolidación editorial — fase 1 (borrador)

Base: e22ed05a66c4ebb0b0f250a1e33960bb2d0206c8. No modifica bancos ni criterios curriculares.

- Identidad editorial estable por curso, modelo, tipo y posición; los enlaces del DOM siguen usando identificadores de instancia.
- Inclusión de preguntas y alternativas: conservar los apartados existentes y su clave interna por identidad académica, no por número visible. Recuperar las secciones omitidas en la misma configuración.
- Guardar inclusión y secciones omitidas en los borradores; los anteriores siguen siendo legibles.
- Conservar títulos personalizados y no regenerar verbos al borrar un campo.
- Ampliar la batería bidireccional existente para incluir activaciones y borradores.

La estrategia es incremental: el generador sigue siendo responsable de la estructura y la elegibilidad; no se introduce un segundo motor de examen. Los fragmentos omitidos se invalidan cuando cambia la configuración curricular. La validación de navegador y la reproducibilidad de offline.html son necesarias antes de cerrar esta fase. El workflow temporal reconstruyó exclusivamente offline.html en la rama de trabajo y fue retirado. Se conserva la CI obligatoria sin cambios. No fusionar ni publicar desde esta PR.

Las activaciones conservan también los nodos originales de las preguntas no afectadas y su clave interna. Se añade una aserción explícita de identidad DOM, además del contenido.

## Segunda revisión de integridad

- El título, el identificador de versión y el trimestre se actualizan sin regenerar las preguntas. Los nuevos borradores conservan trimestre, versión, filtro de cultura y puntos de apartados omitidos.
- Los filtros de léxico y los parámetros de morfología conservan los demás apartados. Las operaciones de añadir/quitar formas en Griego completo conservan también los elementos supervivientes por identificador del corpus.
- La carga de los bancos no sustituye un documento marcado como editado por el profesor. Se añaden pruebas de regresión para estos recorridos en web y HTML autónomo.

## Tercera revisión de integridad (pendiente de CI)

- Se separa el ámbito curricular de la firma de cada apartado omitido. Un cambio ajeno no debe descartar ediciones ni puntuaciones; las firmas propias invalidan únicamente apartados incompatibles.
- Se asocia el campo de sintagmas a su contexto curricular y se preservan las posiciones vacías. Regresión explícita de transición Latín I a Griego I UD4; contraste de los enunciados con el sustantivo elegible del corpus, sin falsos positivos por subcadenas.
- El idioma conserva los nodos académicos y localiza las etiquetas estructurales y las traducciones de banco no modificadas; mantiene la identidad del sorteo de retroversión.
- Se amplían las pruebas de activación, cambios de cantidad, idioma, puntos y recuperación de apartados omitidos. No se modifican los bancos ni se publica la rama.
