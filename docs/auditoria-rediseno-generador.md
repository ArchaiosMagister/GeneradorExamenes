# Auditoría previa del Generador de exámenes

La base de la auditoría inicial fue `646afa5`, rama `feat/banco-oraciones-repaso`. La entrega se actualizó sobre `85a618c`, que añade 500 oraciones de examen y su rotación y apoyo léxico en Latín I. La referencia examinada es Scrinium 1.0 (`23ef495`) y su copia integrada de Examinator. La rama del rediseño parte de la que contiene los 1.280 registros de repaso ya habilitados, además de los 800 de examen iniciales. La base actualizada contiene 1.300 oraciones de examen y 1.280 de repaso.

## Inventario funcional

| Área | Funciones y dependencias |
| --- | --- |
| Documento | Tres asignaturas, dos tipos de documento, modelos completo, morfología y traducción donde corresponden. Curso, modelo, bloques, acumulatividad, título, trimestre, idioma y semilla alimentan la generación. |
| Preguntas | Tablas de declinación y conjugación, análisis, pronombres, sintagmas, léxico, cultura, tercera declinación, plurilingüismo, alternativas griegas y oraciones. El motor controla la disponibilidad, los umbrales y la optatividad. |
| Edición | Cantidades, cuotas y filtros. Selección de elementos, regeneración global, por pregunta o individual, edición en vista previa y editor, bloqueos y recuperación de preguntas omitidas. Los textos y datos internos acompañan la caché de generación. |
| Oraciones | Sorteo, dificultad, redacción, edición y bloqueos. Los textos y ajustes se guardan por asignatura, modelo y tipo. Los borradores antiguos sin tipo se recuperan como exámenes. |
| Glosario | Detección, vocabulario exigible, filtros por categoría, decisiones manuales, glosas y consultas Collatinus/Eulexis. El vocabulario exigible y el generador de vocabulario son herramientas distintas del banco de oraciones. |
| Presentación | Puntuación editable y total, formato por pregunta, DOCX, PDF e impresión. Los exportadores toman los contenidos públicos de la vista previa. La validación final de evidencias y puntos es opcional. |
| Datos | Borradores locales y JSON, copia unificada y recuperación anterior. El índice morfológico, las decisiones docentes, la evidencia y las importaciones antiguas usan sus propios almacenes. |
| Distribución | PWA, instalación y actualización manual, enlace a ScholaClassica y HTML autónomo reproducible. |

## Referencia y hallazgos

Scrinium y Examinator usan superficies mates, bordes y divisiones discretas, botones compactos, acentos cromáticos, Gentium Book Plus y una zona continua de previsualización. El banco de Scrinium reúne búsqueda, filtros y acciones en la cabecera y mantiene los registros en lista. La interfaz del Generador acumula estilos de distintas revisiones, usa cabecera y navegación de varias filas, duplica formas de configurar las unidades y ofrece puntuación en un panel separado de los editores de pregunta. La navegación a vocabulario y de vuelta dispara un cambio de curso que puede volver a generar. La previsualización móvil y los controles del editor usan puntos de corte diferentes.

El banco integrado es de solo lectura y aplica ámbitos distintos. Latín I maneja diez unidades gramaticales junto con bloques léxicos, entre ellos UD9–10 y UD11–12. La programación existente permite expandir UD9–10 a dos unidades de oraciones. UD11–12 es léxico y por sí solo no fija una etapa gramatical de oraciones. La edición manual se conserva al volver a un tipo de documento salvo indicación distinta en un borrador importado.

Las herramientas académicas contienen paneles de consulta, importación de datos y decisiones que se usan para la generación válida, el control de evidencias y la lematización. La retirada de la sección requiere conservar esos servicios y mantener las decisiones accesibles en el punto de uso pertinente. El DOM interno de análisis sostiene regeneración y restauración. Los exportadores públicos excluyen ese DOM. Las pruebas utilizan ese contenido para verificar que la actividad generada tiene análisis válidos.

El lema y la categoría distinguen algunas lecturas latinas, pero la clasificación actual agrupa varias clases invariables y la agregación griega usa el lema solo. Los casos con categoría explícita preceden a cualquier inferencia. Las lecturas dudosas requieren mantener el selector docente.

## Línea base y cobertura pendiente

Pasaron las comprobaciones estáticas, revisión docente, copia unificada y reproducibilidad del HTML autónomo. El primer intento del test de ámbitos quedó detenido por el permiso de escucha en localhost. El repositorio incluye pruebas de modelos, currículo, preservación de estímulos, exportación, glosas, evidencia, migraciones, PWA y navegadores. Hacen falta regresiones específicas para la capa editable del banco, historial por ámbito, selección manual con los mismos filtros y borradores ante actualizaciones. La inspección visual debe cubrir escritorio, iPad en ambas orientaciones, móvil, temas y campos con teclado.
