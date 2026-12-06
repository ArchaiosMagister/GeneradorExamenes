# Ampliación del banco de examen de Latín I: primera fase
Fecha: 6 de diciembre de 2026. Base de trabajo: main ea3ff4fdf5e6c89253297b6e123b8f3e4a4f67d5 (publicación satisfactoria, Actions 47645512072).

## Inventario y reproducción
- 250 oraciones de examen, 25/UD; 400 de repaso, 40/UD. El examen conserva 65 entradas con æ/œ y el corpus embebido en offline.html coincide exactamente con el JSON. No se hallaron secuencias ae/oe sin ligadura fuera de los hiatos de poeta en ese banco.
- El selector asigna hasta decenas de puntos por unidad, cobertura, dificultad y novedad y solo añade random() (<1) al total. No conserva historial entre generaciones.
- Prueba del selector real: 100 generaciones independientes de 5 filas por UD. Distintas oraciones observadas UD1–10: 11, 8, 7, 5, 8, 7, 8, 5, 5, 9. UD4/8/9: una sola combinación por unidad; ninguna ligadura en las cinco elegidas en UD8. Esto explica los dos síntomas en UD8 sin demostrar una pérdida de caracteres en otros escenarios. Falta prueba de navegador, caché y exportaciones del nuevo cambio.

## Corpus UD1
- ud1-draft.json: 50 nuevas candidatas (13 B, 23 M, 14 A), con IDs 26–75, scope exam, approved false. No están incorporadas al JSON activo ni al constructor offline.
- Vocabularios general y exigible de UD1: 50 entradas cada uno. Se anotan por palabra lema, unidad de procedencia en ambas fuentes y glosa contextual cuando procede. 157 apariciones exigibles, 73 de apoyo con propuesta de glosa ES, 5 de apoyo gramatical, 21 elementos gramaticales. Las glosas no se han certificado en valenciano y las anotaciones son exclusivamente editoriales.
- Se han cotejado 1.170 registros latinos (examen/repaso, Latín I/4.º) más las propias candidatas; cero colisiones de forma normalizada, permutación, distancia de edición de un token, cláusulas exactas de tres o más palabras y distancia de dos tokens entre oraciones de al menos cinco palabras. 27 candidatas contienen ligaduras. El cotejo mecánico no reemplaza la auditoría filológica ni la semántica. Quedan las UD2–10 (450 candidatas).
- Criterio: contenido gramatical según el cuaderno y precedentes aprobados; prioridad del léxico exigible acumulativo y del banco general, glosa contextual para lo no exigible, variedad de situaciones y colocaciones reales. En UD9 se mantiene glosa de apoyo para el bloque exigible indivisible UD9–10 según la auditoría de repaso vigente. No se anticipa gramática por usar léxico de apoyo.

## Rotación
- apply-rotation.mjs contiene un parche candidato de index.html y las regresiones propuestas. No se ha aplicado al código activo. Mantiene historial local de IDs exclusivamente para Latín I examen, compartido entre modelos y filtros, sin afectar a repaso ni otros cursos. Prioriza inéditas compatibles y, cuando se agotan, las de uso más antiguo. La cobertura de la unidad y la cobertura curricular/dificultad imprescindible prevalecen cuando los huecos restantes lo requieren; por ello puede repetirse una oración si de otro modo se pierde cobertura. Las ediciones y filas no solicitadas permanecen intactas.
- Primera variante rechazada: la rotación simple daba 25 avisos de cobertura en 30 regeneraciones de UD8. Variante ajustada: 30 regeneraciones, 78 oraciones distintas, 22 exámenes con ligaduras, sin avisos de cobertura ni desequilibrio. Regresiones del parche ejecutadas sobre el bloque real de selección en memoria: satisfactorias.
- 10 generaciones sucesivas de 5 filas por UD, azar fijo: distintas oraciones UD1–10: 25,43,40,38,38,43,33,38,38,39. Distintas combinaciones: 7 en UD1 y 10 en cada una de las otras. En las 100 pruebas: sin duplicados internos, sin insuficiencia, sin avisos de cobertura ni de dificultad. No equivale a CI completa.
- No se ha modificado main ni publicado. Antes de activar: aplicar el parche, reconstruir offline.html con el constructor oficial, ajustar pruebas de tamaño al ampliar el corpus, revisar integración/edición, realizar CI, comprobar ligaduras en web, autónomo, Word, PDF y PWA.

## Segunda fase: las diez unidades completas
Estado: 500 candidatas inéditas, 50 por UD, en ud1-draft.json … ud10-draft.json. La segunda revisión editorial se registra en revisions-20261206.json (33 cambios). Los bancos activos de examen y repaso no se han modificado. La sección anterior documenta el estado inicial de UD1, no el estado actual.

- Distribución adicional por UD: 13 B, 23 M, 14 A; total previsto de examen: 75/UD, 750 en conjunto.
- 3.323 apariciones anotadas: 2.169 exigibles, 482 con glosa española de apoyo, 406 gramaticales, 266 de apoyo gramatical. Entre los elementos léxicos exigibles o glosados, 81,8 % exigibles. La proporción no es una tasa de exactitud lingüística.
- 136 nuevas oraciones con æ/œ. Cero colisiones según overlaps del validador del repositorio y cero coincidencias exactas de bolsas de lemas (longitud ≥3) entre las nuevas o con el banco de repaso de Latín I. No equivale a garantía de corrección filológica.
- Las frases con al menos la mitad de sus apariciones léxicas no exigibles se redujeron de 43 a 27 mediante revisión editorial.
- Se cotejaron 1.170 registros latinos de examen y repaso de Latín I y 4.º ESO, y las 500 nuevas entre sí.
- No se añaden respuestas ni solucionarios; las anotaciones son material editorial.

### Prueba reproducible del corpus ampliado
Ejecutar desde la raíz: `node docs/latin1-exam-expansion/audit-expansion.cjs`. Usa los datos actuales y el selector real con el parche aplicado exclusivamente en memoria. Las 500 candidatas se consideran elegibles únicamente en las copias temporales de la prueba; el atributo approved sigue siendo false en los archivos editoriales.
Resultado observado con semilla fija: 200 generaciones de cinco oraciones, 20 por UD; cero duplicados internos, insuficiencias, faltas de cobertura o desequilibrios. Distintas oraciones por UD1–10: 75, 92, 94, 87, 93, 97, 82, 87, 95, 95. De los 200 exámenes, 170 contienen al menos una ligadura. Se verificó la acumulatividad y la presencia de la UD seleccionada. Ejecución del núcleo de la auditoría en memoria; no se ha ejecutado la CLI ni la CI de navegador.
Pendiente: última revisión filológica y glosas ES/VA, lematizador en el contexto de la aplicación, activación del corpus, aplicación del parche, ajuste de aserciones de tamaño, reconstrucción offline y validación de interfaz, exportaciones y caché PWA. No se ha publicado ni fusionado.

## Cierre editorial e integración

Se revisaron las 500 candidatas frente a la progresión aprobada y se completó el vocabulario de apoyo ES/VA. El registro `final-audit.json` conserva la última revisión, las 17 correcciones finales, las procedencias y las glosas. Las diez unidades tienen 75 entradas (20 B, 35 M, 20 A); los 250 originales y las 400 frases de repaso no se modifican. Se conserva el historial editorial de los borradores; no volver a ejecutar `apply-rotation.mjs`, que documenta la primera propuesta. La comprobación de la integración se ejecuta con `node scripts/test-latin1-exam-expansion.cjs`. Las glosas de examen solo se aplican al texto íntegro reconocido, conservan las decisiones docentes y no se añaden al índice morfológico ni al repaso. La revisión es editorial, no una ratificación externa. La publicación exige CI completa y autorización separada.
