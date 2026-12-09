---
id: jevs-cheap-decisions-make-semantic-caching-worth-another-try.md
title: >-
  Las decisiones económicas de Jev hacen que el caché semántico merezca otro
  intento
author: 'James Luan, CTO of Zilliz'
date: 2026-10-12T00:00:00.000Z
cover: assets.zilliz.com/jevs_cheap_decisions_semantic_caching_cover_08494007d4.jpg
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Jev, GPTCache, semantic caching, LLM caching'
meta_title: |
  Jev’s Cheap Decisions Make Semantic Caching Worth Another Try
desc: >-
  El CTO de Zilliz, James Luan, revisita GPTCache con Jev, probando si las
  verificaciones de bajo costo de respuestas pueden reducir los falsos aciertos
  de caché y hacer que el caché semántico merezca otro intento.
origin: >-
  https://milvus.io/blog/jevs-cheap-decisions-make-semantic-caching-worth-another-try.md
---
<p>Cuando TypeSafe AI lanzó <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> el 15 de septiembre, pensé en un proyecto que nuestro equipo había comenzado en 2023: GPTCache.</p>
<p>Jev toma un cuerpo de información y un conjunto de preguntas definidas, y devuelve decisiones estructuradas: un sí o un no, una opción, o una puntuación, con probabilidades. Su <a href="https://docs.typesafe.ai/models">precio publicado</a> es de $0.042 por millón de tokens de entrada, sin cargo por los de salida.</p>
<p>Construimos <a href="https://github.com/zilliztech/GPTCache">GPTCache</a> para encontrar una pregunta ya respondida que fuera semánticamente similar a una nueva solicitud y, en lugar de volver a llamar a un modelo de lenguaje grande, reutilizar la respuesta. El proyecto atrajo más de 8.200 estrellas en GitHub, pero también nos dejó un problema difícil: dos preguntas pueden ser lo bastante similares como para recuperarse juntas y, aun así, requerir respuestas diferentes.</p>
<p>Habíamos considerado usar otro modelo para verificar cada respuesta en caché antes de devolverla. El problema era la economía. Una caché existe para evitar llamadas costosas al modelo. Añadir una llamada costosa para validar cada acierto podría consumir gran parte del ahorro.</p>
<p>Jev hizo que valiera la pena volver a probar ese equilibrio. Quería ver si una verificación de reutilización económica podía detectar los errores que la búsqueda por similitud no detectaba.</p>
<custom-h1>Los desafíos que enfrenta GPTCache</custom-h1><p>A principios de 2023, casi todo nuestro equipo usaba GPT. Dos patrones se hicieron evidentes rápidamente: las llamadas eran costosas y muchas preguntas se repetían.</p>
<p>«¿Cómo restablezco mi contraseña?» y «¿Qué debo hacer si olvidé mi contraseña?» son claves de caché diferentes, pero a menudo necesitan la misma respuesta. Lo mismo ocurre con muchas preguntas frecuentes. Como equipo que construye bases de datos vectoriales, ya sabíamos cómo encontrar contenido semánticamente similar. ¿Por qué no usar esa capacidad para evitar generar la misma respuesta una y otra vez?</p>
<p>Comenzamos GPTCache en marzo. Para abril, ya estaba en <a href="https://news.ycombinator.com/item?id=35471071">Hacker News</a> con el titular «Reduce tus costos de API de LLM en 10x», y pronto se integró en LangChain.</p>
<p>A medida que las cargas de trabajo se volvieron más variadas, los límites de la similitud fueron más difíciles de ignorar:</p>
<ul>
<li>Un usuario pide solo código, pero la respuesta en caché incluye dos párrafos de explicación. Un programa downstream puede no poder analizarlo.</li>
<li>Un usuario pide diez oraciones que terminen en «Gaming», pero la respuesta en caché termina cada oración con «gaming» en minúsculas. El significado es cercano; el resultado solicitado sigue siendo incorrecto.</li>
<li>Una pregunta sobre medicamentos para la presión arterial disponibles en el Reino Unido se parece a una pregunta general sobre esos medicamentos, pero la restricción regional cambia lo que debe incluir la respuesta.</li>
<li>Dos solicitudes son idénticas, pero la respuesta en caché se detiene en «Estos son los pasos». Una coincidencia exacta no puede hacer que una respuesta incompleta sea útil.</li>
</ul>
<p>Intentamos añadir un reranker para puntuar la relación entre las solicitudes. Pero una comparación de pregunta a pregunta no verifica si la respuesta está completa, sigue el formato requerido, coincide con la región o versión correspondiente, o sigue siendo actual. Nuestro <a href="https://github.com/zilliztech/GPTCache#-how-does-it-work">README</a> reconoce que los aciertos de caché semántica pueden producir falsos positivos.</p>
<p>Necesitábamos decidir si esa respuesta concreta podía satisfacer la solicitud que teníamos delante.</p>
<custom-h1>¿Podemos verificar la respuesta antes de reutilizarla?</custom-h1><p>Para este experimento, mantuve el proceso de recuperación y añadí un paso de decisión justo antes de devolver una respuesta en caché. Jev recibió la solicitud actual, la solicitud en caché, la respuesta en caché y la información de tiempo disponible. Le pedí que evaluara cinco dimensiones:</p>
<ul>
<li><strong>Tarea:</strong> ¿La respuesta resuelve la tarea que el usuario está solicitando ahora? Una solución factible no satisface una solicitud de la solución óptima.</li>
<li><strong>Restricciones:</strong> ¿Condiciones como región, versión y cantidad siguen coincidiendo? Una solicitud de cadenas que contengan una frase es diferente de una de cadenas que comiencen con ella.</li>
<li><strong>Salida:</strong> ¿La respuesta está completa y cumple los requisitos de idioma, formato, mayúsculas y salida solo de código?</li>
<li><strong>Actualidad:</strong> ¿La respuesta depende de información que puede haber cambiado? La traducción generalmente no; un precio actual sí.</li>
<li><strong>Contexto:</strong> ¿Está disponible la información necesaria para responder a la solicitud? Si un usuario pide modificar «el código anterior» y ese código falta, una respuesta de otra conversación no puede llenar ese vacío.</li>
</ul>
<p>Usé la puntuación más baja de las cinco para decidir si permitir la reutilización. Una puntuación alta de alineación con la tarea no puede compensar un requisito de salida incumplido. La respuesta va directamente al usuario, por lo que toda condición esencial debe cumplirse.</p>
<p>La verificación evalúa solo la reutilización; no verifica de forma independiente los hechos, los cálculos ni el código de la respuesta en caché.</p>
<custom-h1>Poniendo a prueba a Jev</custom-h1><p>Usé 1.536 ejemplos extraídos de los conjuntos de datos <a href="https://huggingface.co/datasets/vCache/SemBenchmarkLmArena">LmArena</a> y <a href="https://huggingface.co/datasets/vCache/SemBenchmarkSearchQueries">SearchQueries</a> de vCache. Cada ejemplo contenía una solicitud actual, una solicitud en caché y una respuesta en caché. Reservé 384 ejemplos para la selección del umbral y 1.152 para la prueba reservada. La caché permaneció fija durante todo el proceso: sin nuevas entradas y sin desalojos.</p>
<p>La comparación incluyó a Jev, <a href="https://huggingface.co/convaiinnovations/laya">Laya</a> y la línea base del reranker de GPTCache. Laya es un modelo abierto con 421 millones de parámetros, construido sobre ModernBERT-large.</p>
<p>Jev y Laya evaluaron las mismas cinco dimensiones y pudieron inspeccionar la respuesta y la información de tiempo. Tuve que acortar sustancialmente las instrucciones de Laya para obtener resultados utilizables. El reranker recibió solo las solicitudes actual y en caché y usó un cross-encoder para puntuar su relevancia. Comparé la similitud entre solicitudes mientras también verificaba la respuesta en sí.</p>
<p>En la primera ronda, usé umbrales fijos de 0.70 para Jev, 0.60 para Laya y 0.80 para el reranker. Excluí cuatro ejemplos con etiquetas inciertas de los cálculos de precisión y recall.</p>
<table>
<thead>
<tr><th><strong>Método</strong></th><th><strong>Reutilización correcta</strong></th><th><strong>Reutilización incorrecta</strong></th><th><strong>Respuestas reutilizables no detectadas</strong></th><th><strong>Precisión</strong></th><th><strong>Recall</strong></th></tr>
</thead>
<tbody>
<tr><td>Jev</td><td>364</td><td>1</td><td>141</td><td>99.7%</td><td>72.1%</td></tr>
<tr><td>Laya</td><td>318</td><td>361</td><td>187</td><td>46.8%</td><td>63.0%</td></tr>
<tr><td>Reranker</td><td>401</td><td>477</td><td>104</td><td>45.7%</td><td>79.4%</td></tr>
</tbody>
</table>
<p>Aquí, la precisión es la proporción de respuestas aceptadas que eran reutilizables; el recall es la proporción de respuestas reutilizables que el método aceptó.</p>
<p>El reranker recuperó la mayor cantidad de respuestas reutilizables, pero también permitió 477 reutilizaciones incorrectas. La similitud por sí sola no distinguía las respuestas que cumplían con la solicitud actual de las que no.</p>
<p>Laya redujo las reutilizaciones incorrectas a 361 después de que se le diera acceso a la respuesta, pero su precisión seguía siendo solo del 46.8%. Jev aceptó 364 respuestas reutilizables y solo una reutilización incorrecta, mientras rechazaba 141 respuestas que podrían haberse reutilizado.</p>
<p>Para una caché, ese es un equilibrio que estoy dispuesto a aceptar. Un fallo significa pagar por otra generación. Un acierto incorrecto significa dar al usuario una respuesta que no se ajusta a la solicitud.</p>
<p>Aún necesitaba saber si el umbral se mantendría con solicitudes nuevas. Un modelo puede reducir sus errores simplemente rechazando más respuestas. Para que esto sea útil en un sistema en funcionamiento, necesitaba que un umbral seleccionado en un conjunto de ejemplos funcionara en otro.</p>
<p>Para la segunda ronda, usé solo los 384 ejemplos de calibración para seleccionar umbrales que apuntaran a al menos un 99% de precisión de reutilización. Luego apliqué esos umbrales a los 1.152 ejemplos restantes sin ajustarlos.</p>
<table>
<thead>
<tr><th><strong>Método</strong></th><th><strong>Selección de umbral en 384 ejemplos</strong></th><th><strong>Reutilización correcta en el conjunto de prueba</strong></th><th><strong>Reutilización incorrecta en el conjunto de prueba</strong></th></tr>
</thead>
<tbody>
<tr><td>Jev</td><td>Umbral seleccionado de 0.80</td><td>227</td><td>0</td></tr>
<tr><td>Laya</td><td>El umbral seleccionado aceptó 3 respuestas, todas correctas</td><td>10</td><td>6</td></tr>
<tr><td>Reranker</td><td>Ningún umbral cumplió el objetivo aceptando ejemplos</td><td>0</td><td>0</td></tr>
</tbody>
</table>
<p>El umbral seleccionado de Jev se mantuvo en la prueba reservada: 227 reutilizaciones correctas y ninguna reutilización incorrecta observada. El de Laya no. Su precisión perfecta en solo tres ejemplos de calibración se convirtió en diez reutilizaciones correctas y seis incorrectas en el conjunto de prueba. El reranker solo podía cumplir el objetivo rechazándolo todo.</p>
<p>Ese es el comportamiento que necesito de una caché: un umbral elegido con ejemplos pasados tiene que seguir siendo útil con solicitudes nuevas. Jev hizo eso en estas dos particiones. No interpretaría una puntuación de 0.80 como una probabilidad universal del 80% de corrección, ni asumiría que las cargas de trabajo futuras no tendrían falsos aciertos de caché.</p>
<custom-h1>Cambiar la regla sin reentrenar</custom-h1><p>Un ejemplo me enseñó tanto como los resultados agregados.</p>
<p>Mi primera regla de actualidad trataba la falta de información de tiempo como un riesgo. Eso tiene sentido para precios, noticias o inventario. Sin saber cuándo se produjo una respuesta, puede ser difícil juzgar si sigue siendo vigente.</p>
<p>Pero la regla también rechazó una pregunta hipotética: «Si pudieras convertir cualquier objeto en oro, ¿qué elegirías para maximizar su valor?» La pregunta no dependía de la fecha de hoy ni de eventos recientes. Sin embargo, sin una marca de tiempo, era fácil recibir una puntuación baja de actualidad.</p>
<p>El error estaba en mi regla. La falta de información de tiempo no significa que la información de tiempo sea necesaria.</p>
<p>Cambié la verificación para preguntar primero si la respuesta depende de hechos externos que cambian con el tiempo. Solo entonces debería evaluar si la información es lo bastante reciente. Si la tarea es independiente del tiempo, la verificación de actualidad se supera. Con la regla revisada, el ejemplo hipotético obtuvo una puntuación de 0.92 y fue aceptado para reutilización.</p>
<p>No añadí datos de entrenamiento ni reentrené el modelo. Cambié la regla, y la decisión cambió con ella.</p>
<p>Los criterios de reutilización cambian con la solicitud. Una solución factible puede volverse inaceptable cuando el usuario pide una óptima. «Contiene» y «comienza con» pueden parecer similares, pero requieren salidas diferentes. Una consulta puede necesitar información actual; otra puede funcionar con una respuesta de hace meses.</p>
<p>Con un clasificador convencional, cambiar los criterios de decisión a menudo significa recopilar ejemplos y reentrenar o ajustar. Aquí, pude cambiar la regla escrita y probar el nuevo comportamiento contra contraejemplos.</p>
<p>Laya tuvo dificultades con las instrucciones completas en mi configuración. Ninguno de los 48 ejemplos estratificados alcanzó una puntuación de 0.70. Incluso una solicitud de traducción con la respuesta candidata «Bonjour.» podía fallar la verificación de actualidad, aunque las reglas decían explícitamente que la traducción generalmente no requiere información actual. Acortar las instrucciones produjo los resultados principales anteriores, pero el umbral aún no conservó su precisión del conjunto de calibración en los datos reservados.</p>
<p>Para la reutilización de caché, necesito una aplicación coherente de las reglas detrás de la puntuación.</p>
<custom-h1>¿Vale la pena la verificación adicional?</custom-h1><p>También medí la latencia de decisión. La API remota de Jev tuvo una latencia mediana de 0.79 segundos en mis pruebas, incluyendo red y tiempo de cola. Laya se ejecutó localmente en una M4 Pro con una mediana de 0.27 segundos. Ejecuté el reranker en lotes de CPU, por lo que su tiempo no era directamente comparable.</p>
<p>0.79 segundos adicionales importan en la ruta de la solicitud. Lo sopesaría contra el costo y la latencia de la generación que evita. Una respuesta corta de un modelo rápido ofrece un equilibrio diferente al de una tarea de razonamiento que produce miles de tokens.</p>
<custom-h1>Dónde probaría a continuación las decisiones económicas de Jev</custom-h1><p>Cuando construimos GPTCache en 2023, queríamos evitar una llamada innecesaria al modelo. Con los modelos de razonamiento y los agentes, el trabajo innecesario puede costar mucho más. Una respuesta de razonamiento puede generar miles o decenas de miles de tokens. Un agente puede hacer muchas llamadas al modelo para completar una tarea.</p>
<p>La terminación anticipada es otro lugar donde lo probaría. Después de que un modelo de razonamiento ha generado 3.000 tokens, un paso de decisión podría evaluar si tiene suficiente información para terminar o si se ha desviado. Anteriormente, verificar si continuar podía requerir en sí mismo una llamada costosa al modelo. Una verificación económica hace que valga la pena probar la terminación anticipada.</p>
<p>Veo una oportunidad similar en las operaciones. La autoescalabilidad suele depender de la utilización de CPU, las consultas por segundo y la longitud de la cola. Esas señales no describen todo sobre la carga de trabajo. Un lote de búsquedas híbridas costosas difiere de las búsquedas puntuales simples. Los errores causados por un nodo no saludable difieren de los errores causados por malos parámetros del cliente. El ticket de soporte de un cliente sobre un evento la próxima semana puede ser una razón para preparar capacidad con anticipación.</p>
<p>Para esos casos, le pediría al modelo que leyera las solicitudes, los registros o los tickets y devolviera una decisión sobre la que el sistema pudiera actuar. Estas tareas a menudo no requieren generar un informe de análisis.</p>
<p>Los permisos, los límites de recursos y las reglas de seguridad siguen perteneciendo al código. La parte que requiere interpretar contenido es donde consideraría un modelo de decisión más económico.</p>
<p>Revisé GPTCache porque verificar una respuesta se había vuelto lo bastante económica como para probarlo. Los experimentos me dieron un equilibrio mucho más claro: Jev redujo drásticamente las reutilizaciones incorrectas en estas pruebas, pero rechazó algunos aciertos válidos y añadió latencia. Ese es un punto de partida útil para un diseño con el que habíamos luchado para que funcionara.</p>
<p>A medida que crecen las cargas de trabajo de razonamiento y agentes, espero que esa decisión se vuelva más valiosa: saber cuándo una llamada costosa al modelo es realmente necesaria.</p>
