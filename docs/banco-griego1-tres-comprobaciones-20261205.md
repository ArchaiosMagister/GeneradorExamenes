# Tres comprobaciones de Griego I — revisión del 5 de diciembre de 2026

**PR #240 — borrador sin activar ni publicar.** Se mantienen 350 oraciones de UD1–UD14, 25 por unidad (7 B, 12 M y 6 A), todas con `approved: false`.

## 1. Vocabulario y exigibilidad

- Inventario `data/greek1-lexical-audit-draft.json`: **2365 ocurrencias**; 1096 funcionales, 429 asignadas mediante coincidencia con el índice y **840 atribuciones editoriales pendientes de certificación individual**.
- Exigibilidad según `data/lemmas/teacher-forms.json`: 736 ocurrencias elegibles, 326 posteriores a la unidad, 157 con lema indexado pero sin unidad exigible y 50 sin lema indexado; **254 oraciones requieren glosa o decisión**.
- Según la lista exigible predeterminada de `data/greek1-materials.json` (172 entradas): 749 tokens exigibles, 311 introducidos después, 209 no exigibles por defecto y **248 oraciones con glosas**. Las dos fuentes definen políticas diferentes; no deben confundirse.
- El glosario general incrustado contiene 399 entradas. `data/greek1-glossary-coverage-draft.json` enlaza ahora 130 lemas distintos y 1269 ocurrencias no funcionales: 126 lemas presentes en el banco general y 4 cubiertos por suplementos o variantes documentadas; ningún hueco de correspondencia en el inventario.
- Se corrigieron **36 atribuciones semánticas en dos pasadas**: `φιλόσοφος` ≠ `φίλος`, `σοφία` ≠ `σοφός`, `ἥκουσιν` → `ἥκω`, `οὗ` relativo ≠ `οὐ` negativo, `βασιλεύς` ≠ `βασιλεύω`, `διδάσκαλος` ≠ `διδάσκω`, `Ἀθηναία` → `Ἀθηναῖος`, `πόσοι` → `πόσος`, siete relativos (`ἣ`, `ᾗ`, `ὃ`, `οἳ`) que se habían confundido con el artículo `ὁ`, y `διδασκάλου` → `διδάσκαλος`. Se unificaron 29 asignaciones con variantes ortográficas del mismo lema. Se actualizaron **ambos** registros de exigibilidad y el inventario de cobertura.
- **No equiparar «aparece en el vocabulario final», «tiene lema en el banco» y «es exigible en esa UD».** La política conservadora de interpretar `UD 1–4` como exigible desde UD4 permanece intacta. Las configuraciones personalizadas del docente pueden diferir de estos datos iniciales.

## 2. Morfología verbal de UD13

- `data/greek1-ud13-verbal-audit.json` contiene 25 oraciones y 26 formas de perfecto/pluscuamperfecto. La compatibilidad con los paradigmas y el cuaderno NO constituye una certificación externa literal de las 26 formas.
- Entre los casos aún necesitados de cotejo independiente y preciso figuran `πεφύλαχεν`, `πεφυλάχασιν`, `βεβασίλευκεν`, `ἐκεκελεύκει`, `τέθυκεν` y `τεθύκασιν`. Mantener la variante ática aspirada `πεφύλαχα` como referencia y no sustituir por κ automáticamente.

## 3. Semejanza y acentuación

- El cotejo intraundad mediante subsecuencia común máxima (tokens normalizados sin diacríticos) distingue **bloqueantes ≥0,75** de **semejanzas moderadas 0,68–0,75**, que no impiden por sí solas la CI. La pareja `greek1-1.14` / `greek1-1.22` es moderada (~0,71); hay **cero parejas bloqueantes** en la última comprobación.
- Se corrigió el falso fallo de la CI: `scripts/test-greek1-sentence-audits.cjs` bloqueaba desde 0,68, mientras que las demás pruebas y el criterio editorial lo hacían desde 0,75.
- **Rectificación filológica:** `τὰ τείχη τῆς πόλεως μεγάλα ἐστίν.` (UD14.03) **era correcto y se conserva**. `μεγάλα` es paroxítono; ante el enclítico bisílabo `ἐστίν`, este último conserva su acento y la palabra precedente no recibe un segundo acento. La nota anterior que proponía `μεγάλά ἐστιν` era incorrecta; véase Smyth, §§183d y 184, https://grammars.alpheios.net/smyth/xhtml/body.1_div1.1_div2.7.html. La regla es distinta de la aplicada a `χρήματά ἐστιν` (UD8.16), donde `χρήματα` es proparoxítono.
- El cotejo anterior con el cuaderno no halló tras la depuración frases completas ni tramos idénticos de cinco palabras consecutivas; **no garantiza** independencia textual por equivalencia semántica, paráfrasis o diferente partición en renglones.

## Condiciones para integrar

Desde el 5-12-2026 **el corpus dispone ya de integración técnica** en `data/greek1-sentences.json`, `index.html`, `offline.html` y la PWA, sin modificar los bancos latinos. Esta integración **no constituye aprobación filológica automática**: la copia histórica de auditoría conserva 350 × `approved:false`, mientras que la copia de selección de la rama contiene 350 × `approved:true` para permitir las pruebas de la interfaz.

Las pruebas específicas de selección, regeneración, edición, bloqueo, restauración y ES/VA están registradas en `scripts/test-greek1-sentence-integration.cjs`; la verificación de Word/PDF y PWA sigue su propia matriz. Antes de fusionar se exige éxito de **todos los jobs de CI del último SHA**, comprobación de vocabulario efectivo del examen y decisión editorial sobre 254 oraciones con glosas/criterios léxicos por el índice de lemas (248 según la lista exigible inicial), así como comprobación independiente de las formas verbales complejas UD13 donde no hay atestiguación exacta. No confundir distribución estructural con certificación morfosintáctica individual.
