# Lexicon Classicum en el glosario

GeneradorExamenes incorpora una copia de Lexicon Classicum 1.0.0 estable.
Paquete verificado en la ejecución de distribución 48655807738 de MagisterGaffiot,
árbol aprobado en main 1b675d14d7f633f537ee0174e5fd812d15330d7f.
SHA-256 del ZIP: 24cbb2852e1f9bbe149761a019fcf511f9155386786aeedb5dc850aea9e3ad2f.
Primero aplica las decisiones, correcciones y glosas del profesor. Para las
lecturas latinas identificadas por Collatinus, aprovecha después su glosa
castellana en formato escolar. El catálogo se coteja con la clave, el modelo
y la cabecera con cantidades del análisis, conservando los homógrafos. Una
coincidencia múltiple sigue requiriendo decisión cuando el lector carece de
evidencia contextual suficiente. El glosario mantiene los enunciados escolares
y el tratamiento vigente de las formas compuestas.

El menú de la entrada permite editar y restablecer el enunciado y el significado,
y consultar Gaffiot o Bailly aunque haya una glosa previa. Los diccionarios
requieren el JSON verificado aportado por el usuario. En la PWA se guardan en el
navegador. En el HTML autónomo se cargan en memoria durante la sesión. Las
acepciones francesas se muestran con su idioma. El profesor puede elegir una
acepción y escribir su traducción, o pedir una propuesta a un traductor local
disponible o a Apertium. En valenciano, el botón Apertium de Collatinus usa el
par castellano–valenciano. Solo envía la glosa al pulsarlo y la propuesta debe
revisarse antes de guardar. En griego, Eulexis aporta el análisis y Bailly
la consulta lexicográfica.

El registro de correcciones es independiente de los bancos y del vocabulario
exigible. El documento guarda una copia de las glosas que utiliza. La copia
unificada conserva las correcciones reutilizables. La omisión de la traducción
del vocabulario exigible sigue activa por defecto.

## Actualización del paquete local

El instalador comprueba la huella y el manifiesto. Para actualizar desde una
versión estable posterior, descarga sus dos archivos del repositorio de
Lexicon y ejecuta estos comandos desde el repositorio de GeneradorExamenes.

```sh
python3 scripts/lexicon-distribution.py install lexicon-core-VERSION.zip lexicon-core-VERSION.zip.sha256 lexicon-core --tag lexicon-vVERSION
node scripts/refresh-lexicon-shell.mjs
npm run offline:build
npm run offline:test
node scripts/test-exam-collatinus-gloss.cjs
```

La plantilla de actualización en `docs/lexicon-consumer-update.example.yml`
se deja desactivada. Incluye la reconstrucción del HTML autónomo y del shell.
Cada aplicación conserva su propia copia y no utiliza Lexicon como servicio.
El paquete incluye la licencia y atribución de los datos de Collatinus.
Los archivos de diccionarios, modelos y recursos privados se aportan aparte.

La futura elección entre los tres formatos de enunciado verbal de
GeneradorExamenes queda pendiente de una intervención específica.
