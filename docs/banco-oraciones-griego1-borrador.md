# Banco de oraciones de Griego I — corpus de 350 en revisión

**Estado actualizado (5-12-2026): la copia curricular está integrada técnicamente en la rama de la PR #240, pero la publicación sigue bloqueada hasta superar CI y cerrar la revisión docente.** Esta ficha documenta también la cronología del borrador; el fichero `data/greek1-sentences-draft.json` mantiene `approved:false`, mientras que `data/greek1-sentences.json` es la copia operativa candidata de 350 entradas con `approved:true`. Esta marca únicamente habilita la selección técnica: no equivale por sí misma a una certificación filológica individual o una decisión editorial del profesor.

## Referencias curriculares

- Cuaderno docente de Griego I (115 páginas), UD0–UD14 y vocabulario final (pp. 107–115).
- data/greek1-materials.json y data/greek1-validation.md, que contienen los requisitos existentes de vocabulario, bloques léxicos y sintaxis.
- data/latin1-sentences.json y docs/banco-oraciones-latin1.md: formato y futuro motor de selección previsto.

## Distribución

El archivo data/greek1-sentences-draft.json contiene **350 oraciones** de elaboración nueva con **25 por cada UD1–UD14**. UD0 es introductoria y no corresponde a una unidad de traducción sintáctica.

Cada unidad tiene **7 oraciones básicas, 12 medias y 6 avanzadas**. La dificultad es relativa a la unidad de incorporación. Cada registro dispone de ID estable, course=greek1, unit, difficulty, text, tags y approved=false.

| UD | Foco | B/M/A |
| --- | --- | --- |
| 1 | Segunda declinación masculina, εἰμί, copulativas | 7/12/6 |
| 2 | Segunda declinación neutra y presente indicativo | 7/12/6 |
| 3 | Primera declinación y artículo | 7/12/6 |
| 4 | Preposiciones y complemento de régimen verbal | 7/12/6 |
| 5 | Adjetivos, sustantivación y coordinación | 7/12/6 |
| 6 | Voz media/pasiva e infinitivo concertado | 7/12/6 |
| 7 | Pronombres personales, demostrativos y anafórico | 7/12/6 |
| 8 | Interrogativas, indefinidos y tercera declinación | 7/12/6 |
| 9 | Oraciones de relativo | 7/12/6 |
| 10 | Participios y genitivo absoluto | 7/12/6 |
| 11 | Futuro e imperfecto | 7/12/6 |
| 12 | Aoristo sigmático y temático | 7/12/6 |
| 13 | Perfecto y pluscuamperfecto | 7/12/6 |
| 14 | Temas en silbante y verbos contractos | 7/12/6 |

## Comprobaciones automáticas y límites

El corpus ha pasado comprobaciones de cantidad por UD, cobertura de dificultades, IDs permanentes, textos íntegros diferentes y ausencia total de aprobación.

Un contraste de las 112 frases iniciales con los ejercicios extraídos del cuaderno no detectó coincidencias textuales exactas en esos 112 casos. **No se ha efectuado todavía ese cotejo íntegro de las 350 frases contra todos los ejercicios**, ni una certificación independiente de cada acento, régimen, forma o acepción.

Se han corregido algunos ejemplos dudosos de aoristo, tiempos de perfecto, pronombres y régimen verbal durante la expansión. Esas correcciones son preliminares, no certificación filológica.

## Pendiente antes de habilitar en el generador

1. Revisar individualmente **las 350 oraciones**, comparándolas con los ejercicios originales y los paradigmas clásicos, comprobando morfología, acentuación politónica contextual, significado natural, sintaxis y régimen verbal. Distinguir las variantes áticas válidas de anomalías.
2. Ejecutar el cotejo completo con el vocabulario de las pp. 107–115 y con las unidades exigibles en la app; el cuaderno mezcla vocablos básicos y otros introducidos mucho más tarde. Dar glosa a voces no exigibles, sin anticipar construcciones gramaticales.
3. Revisar específicamente los perfectos y pluscuamperfectos de UD13 y las formas contractas de UD14 frente al vocabulario y al enfoque del cuaderno; evitar la monotonía de variantes superficiales.
4. Confirmar que no hay copia literal o excesivamente cercana a los ejercicios del cuaderno, que podrían ser conocidos por el alumnado.
5. Solo tras la auditoría y aprobación docente, integrar el banco en el motor local con selección acumulativa UD1–UD14, edición, bloqueos, glosario, regeneración y pruebas de exportación, persistencia, ES/VA, HTML autónomo y PWA.

## Integración técnica posterior a la fase de borrador

- Se ha creado `data/greek1-sentences.json` con los mismos 350 ID, textos, etiquetas y niveles del borrador, exclusivamente habilitados como candidatos del selector. No se han alterado `data/latin4-sentences.json` ni `data/latin1-sentences.json`.
- El motor `index.html` incorpora selección acumulativa UD1–14, 14 casillas gramaticales, ponderación curricular, dificultad B/M/A, edición bidireccional, bloqueos, «Otra», regeneración y restauración de borradores. La configuración de las oraciones no cambia las unidades léxicas exigibles.
- La PWA precarga el nuevo banco y el constructor `scripts/build-offline.mjs` lo incluye en `offline.html`, que ha sido regenerado automáticamente mediante GitHub Actions y sometido al cotejo binario de reproducibilidad.
- `scripts/test-approved-sentences.cjs` verifica los **800 registros conjuntos** (200 de Latín de 4.º, 250 de Latín I y 350 de Griego I), elegibilidad por curso, reparto y selección aislada. `scripts/test-greek1-sentence-integration.cjs` comprueba Griego I en ES/VA, web y HTML autónomo.
- Los inventarios léxicos han corregido 36 atribuciones semánticas y 29 variantes ortográficas y se han sincronizado, sin extrapolar sus 840 lematizaciones editoriales a una certificación individual. Véase `docs/banco-griego1-tres-comprobaciones-20261205.md`.

**Control editorial pendiente:** la aprobación de la copia operativa no debe interpretarse como garantía de 350/350 formas atestiguadas. Es preciso revisar las glosas de vocabulario aún no exigible, los 26 perfectos/pluscuamperfectos registrados y las construcciones complejas antes del cierre filológico. Para publicar se exige además que todos los jobs obligatorios de CI queden en verde en el commit que vaya a fusionarse.

**La integración de esta rama todavía no está publicada en la PWA de producción.**
