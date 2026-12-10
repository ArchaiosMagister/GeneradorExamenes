# Lematización de exámenes sin conexión

El glosario de oraciones y la edición de formas de análisis usan el mismo
vocabulario docente, índice local y respaldo morfológico. Las lecturas
ratificadas de una oración tienen prioridad en su contexto. El reconocimiento
consulta el vocabulario de todo el curso y en latín también el del otro curso.
Los motores amplían la consulta al resto de su léxico. El reconocimiento
queda fuera de los sorteos, los bancos exigibles y las respuestas del examen.

Al editar una palabra en el menú o en la vista previa, el enunciado se
actualiza en ambos sentidos. La consulta en segundo plano se inicia tras
450 ms y descarta resultados si cambian la palabra, el curso, el modelo,
la selección de unidades o el enunciado. Word, la impresión y PDF esperan
las consultas pendientes de las formas editadas. En el glosario, las
decisiones guardadas del profesor prevalecen sobre propuestas posteriores.
Una lectura nueva sin glosa docente queda pendiente de traducción.

En Latín I se muestran las partes del perfecto desde UD4 y en Latín de 4.º
desde UD6. Antes se usa el enunciado de presente con su conjugación.
Las citas latinas conservan ligaduras, cursivas y marcas gramaticales en
redonda. Se respetan las partes defectivas y compuestas documentadas.
El griego conserva los diacríticos y se imprime en redonda. La cita guarda
los genitivos y los artículos necesarios conforme al formato de Griego I.

## Construcción y almacenamiento

La PWA guarda los recursos locales al instalarse. Collatinus y Eulexis
se cargan y ejecutan en trabajadores separados cuando se necesitan. Si el
navegador impide iniciar los trabajadores, se carga el mismo motor en la página.
Eulexis lee los fragmentos de formas y lemas que corresponden a cada
consulta y limita su caché en memoria. Los motores comparten sus consultas
entre el editor y el glosario durante la sesión. El HTML autónomo contiene
los mismos recursos comprimidos y los abre desde `file://`. Para abrir
los recursos gzip, el navegador debe admitir `DecompressionStream`.

La versión servida por web ejecuta esos mismos motores. Los formularios
oficiales de Biblissima ofrecen resultados HTML y sus respuestas no
autorizan CORS ni para el origen de GitHub Pages ni para `file://`.
Una consulta automática directa a esos servicios necesitaría un
intermediario desplegado en el origen de la aplicación.
[Collatinus-web](https://outils.biblissima.fr/fr/collatinus-web/).
[Eulexis-web](https://outils.biblissima.fr/fr/eulexis-web/).

Los datos distribuidos se construyen y verifican con Node sin acceder a
los repositorios de los lectores ni al de Vocabula. El mantenimiento usa la
instantánea conservada de Vocabula y los dos motores locales. El índice
aprobado se valida por huella y la reconstrucción genera un candidato aparte.
[Vocabula e inventario de custodia](custodia-fuente-vocabula.md).

```sh
node scripts/test-historical-lemma-source.mjs
node scripts/validate-lemma-index.mjs
node scripts/test-morphology-engines.mjs
node scripts/build-offline.mjs
node scripts/test-offline.mjs
```

La prueba de navegador `scripts/test-autonomous-morphology-browser.cjs`
bloquea orígenes externos, inhabilita el servidor local tras preparar la
PWA y abre el HTML autónomo sin red. Usa Collatinus y Eulexis reales y
comprueba el glosario, la edición, los cambios de unidad y Word y PDF.

## Cobertura y límites

Collatinus reconoce el infectum y el perfectum en indicativo y subjuntivo,
formas del imperativo, infinitivos, participios, supinos, gerundios y
gerundivos que cubren sus modelos. Eulexis aporta las formas de su corpus,
incluidos optativos, aoristos segundos, verbos en -μι, contractos,
reduplicaciones, flexión supletiva y variantes dialectales. El editor
conserva los homógrafos con evidencia y deja sin enunciado las entradas
que carecen de análisis. El glosario deja las ambigüedades para revisión.

Las formas compuestas requieren concordancia documentada cuando corresponde.
Se admiten combinaciones latinas de participio, gerundivo o supino con
el auxiliar adecuado y el imperativo de `nolo` con infinitivo. En griego
se comprueban las perífrasis de perfecto activo, medio o pasivo con
`εἰμί`. Admiten hasta dos partículas o adverbios intercalados de un
conjunto explícito, como `oppugnatus iam erat` y `γεγραμμένοι γὰρ εἰσίν`.
En una oración se conserva también la lectura de palabras independientes.
La desambiguación sintáctica general y otras separaciones quedan fuera.

El modelo docente reconoce los subjuntivos regulares de verbos con
conjugación expresa, como `oppugnent` y `duxissent`, y los subjuntivos de
`sum`, como `essem` y `fuissem`. En `essem` conserva las lecturas `sum` y
`edo` documentadas por Collatinus. Los perfectos requieren un tema indicado
en el enunciado y se conservan las restricciones de la pasiva.
El índice docente reconoce `Sophoclae` y los duales griegos documentados.
El cotejo griego admite grafías con marcas de cantidad diferentes, como
`δερμάτοιν` frente a `δερμᾰ́τοιν`, y conserva los acentos, los espíritus y
la iota suscrita. La referencia de oraciones también reconoce `ausim`.
[Allen y Greenough §183.3](https://dcc.dickinson.edu/grammar/latin/peculiarities).

Persisten lagunas en formas literarias, dialectales y tardías que falten
en el índice y en los motores. Eulexis puede dar varias lecturas legítimas o
discutibles según edición y corpus. Cuando falta un enunciado completo
se conserva el lema documentado y la ficha queda abierta a revisión.
Los datos integrados contienen análisis morfológico sin sus glosas ni régimen.

La batería de motores reales comprueba 114 formas positivas, además de
homógrafos y falsos positivos. En una muestra sistemática de 160 pares
forma–lema documentados por idioma, Collatinus devolvió el lema del índice
en 151 casos y Eulexis en 140. Parte de las diferencias corresponde a otra
clasificación léxica, como adjetivo frente a participio. También se
detectaron lagunas en varios duales griegos y en grafías como `Sophoclae`.
Estas cifras describen el respaldo por sí solo. El sistema integrado da
prioridad al banco docente y al índice local.

## Cantidades del glosario latino

Las cantidades del glosario latino se completan a partir de un extracto local
de Collatinus distribuido con Examinator. El extracto conserva solo formas de
cita y sus cantidades, bajo GPL v3. La cabecera de
`data/lemmas/latin-gloss-quantity-data.js` identifica los archivos de origen
por su huella SHA-256. Se puede reconstruir con
`node scripts/import-latin-gloss-quantities.cjs /ruta/a/vendor/examinator`,
usando el paquete de Examinator que incluye Scrinium en la revisión
`23ef49569d0b99a99ca06a1634888d584b8672e6`. La aplicación consume
el extracto versionado y conserva las marcas de la cita docente cuando
discrepan de las del extracto. Si Collatinus anota a la vez macrón y breve,
el extracto deja esa vocal sin marcar.

## Revisión interactiva de Griego I (tarjetas)

La webapp incorpora el módulo `greek-review.js` para resolver análisis incompatibles
de una misma forma. Detecta las **ambigüedades internas** del índice docente publicado
(sin elegir automáticamente ninguna) y, cuando se le facilita un índice Eulexis
local, antepone las discrepancias que involucran esa fuente.

El docente puede escoger un análisis, conservar todas las interpretaciones
(ambiguas), excluir la forma o saltar a la tarjeta siguiente. La tarjeta
desaparece inmediatamente después de elegir. Cuando una forma aparece en
alguna oración de Griego I, se muestra el contexto con la palabra destacada.
Las decisiones se guardan en `localStorage` y pueden exportarse/importarse
como JSON, útil para pasar del ordenador al iPad.

«Excluir» guarda una preferencia para las tarjetas. La aprobación de
formas para sorteos y preguntas sigue su propio circuito docente.
El componente distingue las propuestas documentadas de las candidatas;
ninguna selección convierte automáticamente una forma en «verificada».

El botón de preparación lee los fragmentos de Eulexis incluidos en la
aplicación y guarda en IndexedDB el extracto de Griego I. También se puede
generar ese extracto con `node scripts/export-eulexis-review.mjs`, que
lee los activos locales y produce `private/eulexis-review.json`. El
importador JSON queda disponible para consultar un extracto durante
la sesión. Las decisiones docentes se guardan por separado.

Formato abierto de intercambio (de elaboración local):

```json
{
  "schema": "examina-eulexis-review/v1",
  "rows": [
    {"form": "λόγος", "lemma": "λόγος", "analysis": "masculino nominativo singular"}
  ]
}
```

Ejemplo del esquema de intercambio.
Se rechazan archivos mal formados, demasiado grandes o con formas no griegas.
Las voces fuera del vocabulario de Griego I no se incorporan al generador.

## Procedencia

La adaptación de Collatinus y Eulexis de genuensis se conserva con sus
revisiones y huellas en el manifiesto local. Se mantienen los créditos
de Yves Ouvrard, Philippe Verkerk, Biblissima, Peter J. Heslin y Perseus.
La autorización del autor de los lectores cubre su implementación. Los
análisis griegos se contrastaron con la tabla de Eulexis de escritorio y
conservan la atribución y la licencia CC BY-SA 3.0 Estados Unidos de Morpheus.
[Avisos y procedencia](../vendor/morphology/NOTICE.md).
