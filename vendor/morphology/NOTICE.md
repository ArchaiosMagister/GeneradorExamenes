# Procedencia de los motores morfológicos

Collatinus 11 es obra de Yves Ouvrard y Philippe Verkerk y se distribuye bajo
GNU GPL v3. La adaptación JavaScript y la preparación de los datos son de
genuensis, `lector-latino`, revisión `6e3a05c55dfd0514d1bd507a246172f103b49e92`.
El código JavaScript se conserva íntegro. Se han retirado glosas y régimen
y se han comprimido los datos. [Collatinus original](https://github.com/biblissima/collatinus).

Eulexis es obra de Philippe Verkerk y usa análisis de Diogenes (Peter J.
Heslin) y Perseus (Tufts University). La adaptación JavaScript y los fragmentos
proceden de genuensis, `lector-griego`, revisión
`e3ca505b0e028af68a800673f5dc4565b0b05104`, con permiso del autor.
El JavaScript se conserva íntegro. Los fragmentos conservan las formas,
identificadores, etiquetas y datos de enunciado. Se han retirado las
glosas y el régimen y se han comprimido los datos.

[Biblissima](https://outils.biblissima.fr/en/eulexis/) documenta la
licencia GPL v3 de la versión de escritorio. Su [adaptación PHP histórica](https://github.com/biblissima/eulexis)
se publicó bajo CC BY-NC 4.0. El [Morpheus de Perseus](https://github.com/PerseusDL/morpheus)
declara CC BY-SA 3.0 US salvo indicación contraria.
Los [datos precompilados de Diogenes](https://github.com/pjheslin/diogenes-prebuilt-data)
remiten a Diogenes para su construcción. Estos avisos no asignan una
licencia nueva a las tablas de terceros. La autorización del autor de los lectores
cubre su implementación. Queda por documentar la cadena de licencias de los
fragmentos exactos de Eulexis antes de distribuir públicamente esta preparación.

`manifest.json` identifica cada archivo original y cada copia local mediante
SHA-256. Los datos comprimidos se pueden leer con gzip. La transformación está
en `scripts/import-morphology-readers.mjs`, y el código de integración en
`morphology-engine.js` y `morphology-readers.js`. Estos archivos y los avisos
se conservan con el código fuente del [GeneradorExamenes](https://github.com/ArchaiosMagister/GeneradorExamenes).
El texto GPL v3 está en `THIRD_PARTY_LICENSES/GPL-3.0.txt`.

