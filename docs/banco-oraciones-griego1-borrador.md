# Banco de oraciones de Griego I — muestra inicial

**Estado: BORRADOR. Sin aprobación docente. No publicable ni integrado en el generador.**

## Fuentes

- Cuaderno de Griego I del profesor (115 páginas), UD0–UD14, ejercicios y vocabulario final (pp. 107–115).
- data/greek1-materials.json y data/greek1-validation.md: temario y exigibilidad léxica ya vigentes.
- data/latin1-sentences.json y docs/banco-oraciones-latin1.md: estructura y selección ya existentes para Latín I.

## Contenido de esta primera muestra

data/greek1-sentences-draft.json contiene 112 oraciones nuevas (8 para cada UD1–UD14), con IDs estables, asignatura, unidad mínima, dificultad relativa (3 B, 3 M, 2 A por unidad), etiquetas descriptivas y approved=false. UD0 es introductoria de alfabeto y lectura, por lo que queda fuera de las oraciones de traducción.

| UD | Contenido que se incorpora |
| --- | --- |
| 1 | Segunda declinación masculina, εἰμί, copulativas |
| 2 | Segunda declinación neutra, presente indicativo, predicativas |
| 3 | Primera declinación y artículo |
| 4 | Preposiciones y complemento de régimen verbal |
| 5 | Adjetivos, sustantivación y coordinación |
| 6 | Voz media/pasiva e infinitivo concertado |
| 7 | Pronombres personales, demostrativos y anafórico |
| 8 | Interrogativas, indefinidos y tercera declinación |
| 9 | Oraciones de relativo |
| 10 | Participios y genitivo absoluto |
| 11 | Futuro e imperfecto |
| 12 | Aoristo sigmático y temático |
| 13 | Perfecto y pluscuamperfecto |
| 14 | Temas en silbante y verbos contractos |

## Controles imprescindibles antes de la aprobación

1. Revisar cada texto frente al cuaderno para evitar reproducciones literales; comprobar caso, régimen, concordancia, formas verbales y sintaxis.
2. Verificar los acentos politónicos en contexto: enclíticas, interrogativos/indefinidos, relativos, graves y contracciones.
3. Cotejar cada lema con el vocabulario final del cuaderno y el banco de vocabulario de la aplicación. Mantener los bloques léxicos existentes; las voces aún no exigibles deben aparecer glosadas, no bloquear arbitrariamente oraciones gramaticalmente adecuadas.
4. Confirmar que no se anticipan contenidos gramaticales. Las etiquetas son descriptores de selección, no un análisis completo y certificado.
5. Una vez revisada la muestra, ampliar hasta 25 por unidad: 350 oraciones, con objetivo de distribución 7 B, 12 M y 6 A en cada UD. Este volumen es una propuesta, aún no autorizada como publicación.
6. Integrar solo las oraciones aprobadas al motor local ya existente, con filtro de UD1–UD14 independiente del vocabulario, selección acumulativa, ediciones, bloqueos, glosario y pruebas ES/VA, HTML autónomo/PWA, Word y PDF.

Esta rama no modifica el código de ejecución ni el HTML autónomo y no activa ninguna oración griega en los exámenes. Toda la muestra requiere una revisión filológica posterior, línea a línea.
