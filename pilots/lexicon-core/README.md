# Piloto de Lexicon Core 0.1.0 (no desplegable)

Rama aislada basada en 6b76b29426380e396341be294bc80dd941a3dd07. El lector actual ya admite subjuntivos, participios, perífrasis, enunciados escolares, contexto y vocabulario docente; no se sustituye. El piloto compara una forma con ambos motores y conserva todos los candidatos y etiquetas. Los pares representan únicamente coincidencias de grafía normalizada, no equivalencia de homógrafos ni certificación. No hay escrituras en datos docentes, ni incorporación a preguntas, ni cambio en index.html, offline.html, service worker de producción o flujo de publicación.

## Ejecutar localmente
1. Descomprimir el ZIP verificado de Lexicon Core 0.1.0 (37 archivos y manifiesto) en una carpeta local.
2. Desde esta rama: `node pilots/lexicon-core/stage.mjs /ruta/core /ruta/fuera-del-repo/pilot-site`.
3. Servir esa carpeta mediante localhost, por ejemplo `python3 -m http.server 8765 --directory /ruta/fuera-del-repo/pilot-site`. No usar file://. Usar perfil de navegador de pruebas.
4. Preparar caché, instalar Collatinus e importar opcionalmente el paquete Eulexis privado y verificado de Lexicon Classicum. El ZIP de código no contiene dicho paquete. Recargar y comparar.
5. Probar desconexión y reinicio; casos: oppugnent, oppugnarent, duxissent, essem, afficerentur, profectus, ἀπολιπεῖν, ἐπέβαλον, κατέστη, θριξί, δερμάτοιν. No introducir datos de alumnos. No publicar la carpeta generada: contiene datos de prueba copiados de la aplicación local. La licencia/atribución del paquete Core se copia intacta. El manifiesto anfitrión verifica los recursos de ambos lectores y se copian también su NOTICE y licencias GPL/CC BY-SA. La salida local no es un paquete redistribuible.

`node --test pilots/lexicon-core/compare.test.mjs` prueba el adaptador puro. La prueba real del piloto necesita los archivos locales, Chromium y WebKit. En fases siguientes, conectar consultas en sombra al editor con identificador de solicitud y descartar respuestas obsoletas; no trasladar citas escolares de forma automática, conservar la política de unidades y los recursos léxicos existentes; probar las perífrasis del lector actual antes de considerar cualquier sustitución.

Prueba automatizada del sitio ya preparado (Playwright instalado): `node pilots/lexicon-core/browser-smoke.mjs /ruta/pilot-site chromium /ruta/eulexis-local.json`, y repetir con `webkit`. Sin el tercer archivo sólo prueba latín. El servidor de prueba no entrega ningún archivo durante el reinicio offline; no se envían consultas externas. La CI de rama prueba exclusivamente el adaptador puro, sin recuperar código de otro repositorio ni datos privados.
