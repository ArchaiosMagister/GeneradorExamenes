# Comprobaciones de cierre de Griego I — 5 de diciembre de 2026

**Alcance:** PR #240, 350 oraciones en borrador. **No se ha producido una certificación filológica absoluta ni se ha activado el banco en el generador.**

## 1. Inventario léxico por oración

- Se ha creado `data/greek1-lexical-audit-draft.json`: un registro por cada una de las 350 oraciones, con secuencia de tokens griegos, lema propuesto, criterio de asignación, unidad exigible registrada y necesidades de glosa.
- Referencias: `cuaderno gr1 acabado(1).docx` (vocabulario final, pp. 107–115), `data/greek1-materials.json` (172 entradas requeridas agrupadas) y `data/lemmas/teacher-forms.json` (351 claves de vocabulario de Griego I). Estas tres fuentes no constituyen el mismo inventario ni expresan necesariamente la misma exigibilidad.
- Se han clasificado **2356 tokens** de las 350 oraciones: **1091** funcionales, **430** por coincidencia con lema/índice de formas y **835** mediante regla editorial de lematización. La cobertura de lema propuesto es 2356/2356, **no** significa 2356 formas certificadas morfológicamente.
- En la comparación con la configuración de exigibilidad de `teacher-forms.json`: **756 tokens elegibles**, **314 introducidos después de la UD de la oración**, **141 de lemas presentes pero sin unidad exigible asignada**, **54 cuyos lemas no están indexados** y **1091 funcionales**. Son **ocurrencias**, no lemas distintos; **247 oraciones** necesitan al menos una glosa o decisión léxica según este criterio.
- Ejemplo verificable: en UD1, `ἰατρός` aparece en oraciones mientras que la configuración lo declara en `UD 6–7`; conforme a esta última, debe glosarse hasta UD7. Los bloques `UD 1–4` se consideran exigibles solo desde UD4, según el criterio conservador actual. Si se desea otra interpretación docente, hay que modificar la configuración de exigibilidad, no manipular silenciosamente el texto griego.
- **Límite:** el registro contiene **835 atribuciones editoriales** a lemas; hace falta cotejar las formas homógrafas, irregulares y especialmente las posteriores a UD10 antes de utilizarlo como glosario automático. Las 54 ocurrencias no indexadas no son necesariamente errores ni palabras ajenas al cuaderno. El registro es un instrumento de auditoría, no una aprobación automática.

## 2. Segunda comprobación morfológica de UD13

- Se ha creado `data/greek1-ud13-verbal-audit.json`: **25 oraciones y 26 formas objeto de análisis** en perfecto/pluscuamperfecto de indicativo activo, con lema, persona, número y referencias gramaticales indicadas por registro.
- Revisión de reduplicación, aumento de pluscuamperfecto, marcas del tema de perfecto, desinencias, concordancia del sujeto y acentuación politónica. Se contrastaron además las formas con los paradigmas y ejemplos del cuaderno (especialmente pp. 98–102) y las consultas lexicográficas indicadas en el archivo.
- Se reemplazó el antiguo `τεθεραπεύκασιν` de UD13.03 por `γεγράφασιν` para no basar una pregunta evaluativa en una forma cuya validación independiente exacta no estaba documentada. El cambio está reflejado tanto en el banco como en el inventario léxico.
- Permanecen formas como `πεφύλαχεν`, `πεφυλάχασιν`, `βεβασίλευκεν`, `ἐκεκελεύκει`, `τέθυκεν` y `τεθύκασιν`, registradas con sus lemas y análisis propuestos. Es importante distinguir entre forma morfológicamente regular, forma citada en el cuaderno y **atestiguación exacta de la forma y acentuación en una fuente externa**.
- **Límite decisivo:** el archivo proporciona una auditoría morfológica secundaria, pero **no acredita 26 atestiguaciones externas exactas, independientes y verificadas**. Por tanto no debe anunciarse como '26/26 certificadas por fuentes externas'. Si se exige esa condición, falta cotejar cada forma precisa con un corpus morfológico o una edición de referencia.

## 3. Pseudoduplicados

- Comparación de todas las parejas de oraciones **dentro de cada una de las 14 unidades**, previa normalización de acentos, espíritus y sigma final; semejanza = 2 × longitud de subsecuencia común máxima de tokens / (n.º de tokens de ambas frases).
- Tras distintas sustituciones editoriales, el cotejo más reciente encuentra **cero parejas con semejanza ≥ 0,75** y **una pareja moderadamente similar (0,71)**, las entradas `greek1-1.14` y `greek1-1.22`. Esto no identifica como duplicados casos con distinto orden sintáctico o sinonimia, ni detecta todas las equivalencias de análisis.
- Se sustituyeron formulaciones especialmente repetitivas de UD1 y UD4 conservando el número de registros y la complejidad curricular relativa. No se suprimen las repeticiones gramaticales intencionadas propias de una unidad introductoria.

## Criterios de liberación

Se conservan 350 identificadores y textos únicos, con 25 entradas por unidad (7 B, 12 M, 6 A), y **todos los registros permanecen con `approved: false`**. Para pasar a producción siguen siendo necesarios el visto bueno sobre las glosas/exigibilidad y sobre las 835 lematizaciones editoriales, la validación externa estricta de los paradigmas complejos para las formas que deban certificarse, y las pruebas funcionales de selección, persistencia, glosario, exportaciones y PWA.

**Recomendación de la auditoría:** no fusionar todavía la PR #240. Los tres controles están ejecutados y sus reservas quedan explícitas; no se ha inventado evidencia externa inexistente.
