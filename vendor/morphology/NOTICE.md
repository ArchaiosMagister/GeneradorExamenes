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

[Biblissima](https://outils.biblissima.fr/en/eulexis/) distribuye Eulexis de
escritorio bajo GNU GPL v3. Su [documentación de lematización](https://outils.biblissima.fr/fr/eulexis/doc/class_lemmat.html)
identifica la tabla `analyses_gr.txt` como derivada de Diogenes y Perseus.
Las formas y análisis de [Morpheus, Perseus Digital Library](https://github.com/PerseusDL/morpheus#readme)
conservan la licencia [CC BY-SA 3.0 Estados Unidos](https://creativecommons.org/licenses/by-sa/3.0/us/).
Se aplica la misma licencia a la adaptación de esos datos morfológicos.
Los enunciados de `lector-griego` se conservan con permiso de su autor.

El cotejo abarcó las 1.405.346 combinaciones distintas de forma, lema y
análisis tras normalizar los diacríticos de beta code. Todas figuran en
[la tabla `analyses_gr.txt` de Eulexis de escritorio](https://github.com/PhVerkerk/Eulexis_off_line/blob/0da9fba1123ea991401abfb49ea0631ea3958879/Eulexis_data/analyses_gr.txt),
con SHA-256 `69ad918d2d3599c966badd7d03906f601621d1838971895176747f43c49588dc`.
El cotejo admite la forma de entrada o su desarrollo consignado en la
fuente y conserva los preverbios que integran el lema. La adaptación añade
identificadores y enunciados. La distribución contiene los datos de análisis
por fragmentos comprimidos y omite glosas, régimen y diccionarios.

`manifest.json` identifica cada archivo original y cada copia local mediante
SHA-256. Los datos comprimidos se pueden leer con gzip. La transformación está
en `scripts/import-morphology-readers.mjs`, y el código de integración en
`morphology-engine.js` y `morphology-readers.js`. Estos archivos y los avisos
se conservan con el código fuente del [GeneradorExamenes](https://github.com/ArchaiosMagister/GeneradorExamenes).
El texto GPL v3 está en `THIRD_PARTY_LICENSES/GPL-3.0.txt`.

