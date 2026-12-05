# Consolidación editorial — fase 1 (borrador)

Base: e22ed05a66c4ebb0b0f250a1e33960bb2d0206c8. No modifica bancos ni criterios curriculares.

- Identidad editorial estable por curso, modelo, tipo y posición; los enlaces del DOM siguen usando identificadores de instancia.
- Inclusión de preguntas y alternativas: conservar los apartados existentes y su clave interna por identidad académica, no por número visible. Recuperar las secciones omitidas en la misma configuración.
- Guardar inclusión y secciones omitidas en los borradores; los anteriores siguen siendo legibles.
- Conservar títulos personalizados y no regenerar verbos al borrar un campo.
- Ampliar la batería bidireccional existente para incluir activaciones y borradores.

La estrategia es incremental: el generador sigue siendo responsable de la estructura y la elegibilidad; no se introduce un segundo motor de examen. Los fragmentos omitidos se invalidan cuando cambia la configuración curricular. La validación de navegador y la reproducibilidad de offline.html son necesarias antes de cerrar esta fase. El workflow temporal reconstruye exclusivamente offline.html en la rama de trabajo y se retirará antes de la revisión. No fusionar ni publicar desde esta PR.
