# Banco por procedencia · 17 de diciembre de 2026

Trabajo privado sobre 7b291a78ed11f39a23ed9067dc747705b528f320. Esta rama contiene el constructor y la prueba. Para continuar, recuperar el archivo privado Continuidad_banco_20261217.zip del proyecto Mejora de los cuadernos de clase, en particular registro.tsv y los dos bancoAAAA-AAAA.json. No incorporar los textos, nombres de documentos ni los HTML privados a Pages. El banco de producción sigue en 1.300 oraciones de examen y 1.280 de repaso.

## Alcance

Se cotejaron los seis bancos de origen por ID y texto con T64. Se usaron 5.106 registros T64, 11 testimonios suplementarios, la política documental C06, las asignaciones A36 recuperadas de C07 y las posiciones A33 del ZIP ratificado v3. La distribución y la elección no consultan Lexicon ni ejecutan sus análisis. Se mantienen los motores de glosario que ya contenía el anfitrión. Las dos compilaciones privadas se abren por separado. No existe aún un selector global de año. La programación de los demás ejercicios permanece en la versión de origen.

| Perfil | Materia | Examen | Repaso |
|---|---|---:|---:|
| 2026–2027 | Latín 4.º | 221 | 552 |
| 2026–2027 | Latín I | 807 | 670 |
| 2026–2027 | Griego I | 443 | 925 |
| 2027–2028 | Latín 4.º | 215 | 554 |
| 2027–2028 | Latín I | 749 | 758 |
| 2027–2028 | Griego I | 368 | 1239 |

Los 3.618 y 3.883 registros son totales alternativos por año. Hay 1.298 y 1.805 altas de candidatas de T64 respectivamente. Se preserva la unidad archivada de los históricos del curso actual. El filtro conserva las proyecciones ordinarias sin cautelas ni bloqueos y aparta los casos no ratificados. Excepción revisada en Latín 4.º UD1 para enunciados con traducción verbal de apoyo ES/VA. En Griego I UD14 del curso futuro pasan cuatro fichas de repaso a examen para cubrir perfecto y pluscuamperfecto. Consultar sortbank.py. Los controles no equivalen a revisión humana individual de las glosas.

Los 63 ejercicios insertados en las 32 unidades de los cuadernos futuros (15, 20, 28) se excluyen de los dos bancos. Las 15 adiciones de 4.º coinciden en ambas lenguas. Se comprobaron los párrafos originales en orden, los textos nuevos y los anclajes. Se excluyeron las coincidencias normalizadas con los cuadernos y apéndices de ambas ediciones, las exposiciones y las custodias. El cotejo literal no detecta todas las paráfrasis. El resto de 2027–2028 (1.171 fichas) se entrega al profesor con las 157 reservas T63, 593 gramaticales T57 y 10 variantes, en tres Word. Las coincidencias son solo para cotejo.

## Selección y pruebas

Libro en azul, material docente o elaboración propia en verde, fuente externa e IA en rojo con rótulos separados. La ficha muestra el código de procedencia. La prioridad documental supera la puntuación curricular máxima una vez filtradas dificultad, unidad, textos ya presentes y restricciones de sustitución. La IA queda para el último recurso. Los filtros y el historial de oraciones se separan por año.

Ejecutar desde la raíz con los insumos privados descomprimidos. Para el curso actual usar offline.html generado mediante node scripts/build-offline.mjs. Para el futuro generar primero el HTML con el perfil privado de 635 asignaciones.

    node scripts/build-perfil-2027.mjs
    node scripts/banco-privado.mjs 2027-2028 GeneradorExamenes-2027-2028.html banco2027-2028.json Generador-2027-2028.html
    node scripts/test-banco-privado.mjs Generador-2027-2028.html banco2027-2028.json
    node scripts/banco-privado.mjs 2026-2027 offline.html banco2026-2027.json Generador-2026-2027.html
    node scripts/test-banco-privado.mjs Generador-2026-2027.html banco2026-2027.json

Pruebas locales de sintaxis, contenido embebido y selección sobre los HTML generados. Pasan 256 combinaciones por año, incluida sustitución independiente. Antes de publicar, resolver la procedencia y permisos de redistribución por fuente, validar glosas, verificar navegadores y exportaciones, revisar maquetación de Word, integrar la vía web y probar actualización PWA. La autorización del profesor para publicar está condicionada a la validación. Evitar la publicación de los bancos privados desde este constructor.
