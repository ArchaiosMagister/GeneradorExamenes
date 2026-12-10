# Fuente histórica de mantenimiento del índice

El repositorio Vocabula ha sido restituido, por lo que se recuperan **exactamente** los 46 ficheros de la revisión `8f1a7a3985e0bb60231d83daa85e422868c97683` utilizados por el constructor histórico. Se verifica el SHA Git de cada blob y el tamaño: **1.035.004 bytes**. El manifiesto de custodia tiene su hash fijado en el cargador.

La copia reside en `sources/vocabula-historical/`, fuera del sitio publicado. Conserva el vocabulario de origen, los paradigmas, los 40 fragmentos de UniMorph, su manifiesto y su licencia. No es el vocabulario operativo ni amplía la exigibilidad del alumnado. No se publica ni se incorpora a la PWA; tampoco se modifica el índice aprobado ni sus correcciones.

Reconstrucción de un candidato sin red ni otros repositorios:

```sh
node scripts/build-lemma-index.mjs --output /ruta/nueva/candidato
```

La salida se escribe por separado, con informe de diferencias. Cualquier fuente diferente exige parámetros explícitos `--checkout`, `--repository` y `--revision`. La CI normal no descarga Vocabula y la publicación no requiere su existencia. La prueba `node scripts/test-historical-lemma-source.mjs` comprueba la copia y la reconstrucción sin sustituir el índice vigente.
