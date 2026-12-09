---
id: how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
title: >-
  Cómo Woodpecker mantiene las escrituras WAL rápidas y la retención económica
  en Milvus 3.0
author: Zhenyuan Wei
date: 2026-9-2
cover: assets.zilliz.com/cms-cn/woodpecker_milvus_3_cover_17ea8f9006.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus 3.0, Woodpecker, write-ahead log, cloud-native database, vector
  database costs
meta_title: |
  Milvus 3.0 Woodpecker Service Mode for Low Latency WAL
desc: >-
  Explora cómo el modo Woodpecker Service en Milvus 3.0 separa las escrituras
  WAL rápidas de la retención de registros con replicación directa, lecturas
  locales y almacenamiento de objetos.
origin: >-
  https://milvus.io/blog/how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
---
<p>El registro de escritura anticipada (WAL, por sus siglas en inglés) siempre ha sido un acto de equilibrio entre tres objetivos: durabilidad, latencia y costo.</p>
<p>Los sistemas de registro distribuido tradicionales, como Kafka, Pulsar y BookKeeper, se han convertido en componentes fundamentales para bases de datos y plataformas de streaming. Proporcionan replicación confiable y persistencia escalable, pero muchos de estos sistemas se diseñaron en torno a supuestos de la era de los centros de datos. Aunque han evolucionado para admitir despliegues en la nube, el tráfico de replicación, la retención local y la recuperación siguen siendo factores de costo significativos.</p>
<p>Los entornos de nube introducen un conjunto diferente de restricciones. Una base de datos que se ejecuta entre zonas de disponibilidad debe considerar algo más que la corrección de la replicación. El tráfico de red entre AZ afecta directamente los costos operativos. La capacidad SSD local es costosa en comparación con el almacenamiento de objetos. La recuperación y el escalado deben funcionar de manera eficiente en entornos donde los nodos pueden reemplazarse dinámicamente.</p>
<p>Este problema nos llevó a desarrollar <strong>Woodpecker</strong>, el servicio WAL nativo de Milvus diseñado para despliegues en la nube. Desde RocksMQ en despliegues independientes hasta Kafka y Pulsar en clústeres distribuidos, Milvus ha evolucionado continuamente su arquitectura WAL. Woodpecker toma lecciones de sistemas de registro distribuido como BookKeeper, pero rediseña la ruta de datos en torno al almacenamiento y las redes en la nube.</p>
<p>Milvus admite dos modos de Woodpecker:</p>
<ul>
<li><strong>Modo integrado (disponible en Milvus 2.6+):</strong> optimizado para una sobrecarga mínima de infraestructura.</li>
<li><strong>Modo servicio (disponible en Milvus 3.0+):</strong> diseñado para ofrecer baja latencia mientras mantiene bajos los costos de infraestructura.</li>
</ul>
<p>Este artículo comienza con la ruta de escritura integrada y luego examina cómo el modo servicio reduce la latencia de escritura y controla los costos de almacenamiento y de red entre AZ.</p>
<h2 id="Embedded-mode-writes-directly-to-object-storage" class="common-anchor-header">El modo integrado escribe directamente en el almacenamiento de objetos<button data-href="#Embedded-mode-writes-directly-to-object-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La ruta integrada es deliberadamente pequeña. Un cliente de Woodpecker dentro de Milvus acumula escrituras en memoria y envía un lote al almacenamiento de objetos. Etcd contiene los metadatos del registro. No hay servidores de registro dedicados entre el cliente y el almacenamiento.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_1_c3d01c8a9e.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Figura 1. El modo integrado almacena en búfer las escrituras dentro de Milvus y envía lotes directamente al almacenamiento de objetos.</em></p>
<p>Para cargas de trabajo que valoran más el rendimiento que la latencia de una escritura individual, esta es una disposición económica. Elimina el costo computacional y operativo de un clúster de mensajería independiente. El WAL sigue consumiendo memoria y genera cargos de almacenamiento y solicitudes, pero hay muy poca infraestructura adicional que operar.</p>
<p>La ventana de agrupación en lotes establece el límite. Una escritura no puede completarse hasta que su lote llega al almacenamiento de objetos. Reducir esa espera requiere un lugar diferente donde confirmar la escritura, y eso es lo que ofrece el <strong>modo servicio de Woodpecker</strong>.</p>
<h2 id="Service-mode-completes-writes-on-replicated-LogStores" class="common-anchor-header">El modo servicio completa las escrituras en LogStores replicados<button data-href="#Service-mode-completes-writes-on-replicated-LogStores" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>El modo servicio coloca réplicas de LogStore entre el cliente de Woodpecker y el almacenamiento de objetos. El cliente escribe en las réplicas, espera un quórum y puede completar la escritura antes de que el registro se haya subido al almacenamiento de objetos. Así, la subida al almacenamiento de objetos queda fuera de la ruta de confirmación de la escritura.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_2_454b2f4476.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Figura 2. Las réplicas de LogStore confirman las escrituras nuevas; los segmentos completados se suben al almacenamiento de objetos compartido.</em></p>
<p>Agregar réplicas genera sus propios costos. Woodpecker los limita al permitir que el cliente coordine la replicación directamente, elija réplicas cercanas para las lecturas y traslade puntualmente los segmentos completados fuera de los discos locales.</p>
<h3 id="The-client-coordinates-replication-in-one-round-trip" class="common-anchor-header">El cliente coordina la replicación en un solo viaje de ida y vuelta</h3><p>En una ruta de escritura mediada por un broker, el cliente primero envía la carga útil a un broker o líder. Ese nodo la reenvía a las réplicas y espera las confirmaciones requeridas. El primer salto ocurre antes del trabajo de replicación y puede cruzar por sí mismo el límite de una zona de disponibilidad.</p>
<p>Woodpecker utiliza replicación dirigida por el cliente. Su cliente envía la carga útil directamente a las réplicas en paralelo y recopila sus confirmaciones. La replicación por quórum toma un solo viaje de ida y vuelta de red (RTT), evitando el paso adicional de reenvío a través de un broker o líder.</p>
<p>Con tres réplicas en tres zonas de disponibilidad (AZ) y el cliente en una de esas zonas, dos copias de la carga útil cruzan los límites entre AZ. Una ruta mediada por broker puede incurrir en esas mismas transferencias de replicación más la transferencia inicial del cliente al broker. La replicación directa elimina ese salto adicional sin reducir el número de réplicas.</p>
<h3 id="Readers-choose-a-nearby-replica-and-access-it-directly" class="common-anchor-header">Los lectores eligen una réplica cercana y acceden a ella directamente</h3><p>Una vez que el registro tiene réplicas en distintas AZ, un lector a menudo tiene cerca los datos que necesita. Enviar la solicitud a través de un broker remoto agrega un salto de red y potencialmente un cargo entre AZ, incluso cuando una réplica local podría atenderla.</p>
<p>El cliente de Woodpecker utiliza información de topología para elegir la réplica disponible más cercana y leer desde ella directamente. Cuando hay una réplica elegible en la AZ del lector, la lectura permanece local. El cliente puede recurrir a una réplica remota cuando la réplica local no puede atender la solicitud.</p>
<h3 id="Segment-rolling-keeps-retained-history-off-local-disks" class="common-anchor-header">La rotación de segmentos mantiene el historial retenido fuera de los discos locales</h3><p>Las réplicas de LogStore proporcionan un lugar rápido para aceptar escrituras. Mantener allí horas o días de datos del registro recrearía el costo de almacenamiento que el almacenamiento de objetos busca evitar.</p>
<p>Woodpecker divide un flujo de registro en segmentos y realiza un seguimiento del ciclo de vida de cada segmento, incluido si sus datos se almacenan localmente o en el almacenamiento de objetos. Cuando un segmento rota, se puede subir el segmento completado como una unidad. Su estado identifica dónde viven los datos, de modo que moverlos al almacenamiento de objetos es parte del ciclo de vida normal del registro.</p>
<p>Esto difiere de agregar un nivel remoto debajo de un registro administrado principalmente en discos locales. Ese diseño debe mantener asignaciones y metadatos entre los dos almacenamientos. Woodpecker administra la ubicación a nivel de segmento y sube los segmentos rotados con prontitud, dejando que los discos locales contengan las escrituras recientes y los segmentos cuyas subidas aún no se han completado.</p>
<p>La ventana de retención importa incluso con un alto rendimiento. A 1 GB/s, retrasar las subidas solo una hora deja 3.6 TB de datos lógicos en los discos locales antes de la replicación, usando unidades decimales. Rotar los segmentos de forma continua permite que las subidas sigan el ritmo de la ingesta. El rendimiento de subida sigue importando: si las subidas se retrasan, los segmentos pendientes continúan ocupando espacio local.</p>
<h3 id="A-failed-node-does-not-require-copying-its-entire-log-history" class="common-anchor-header">Un nodo fallido no requiere copiar todo su historial de registro</h3><p>Cuando un nodo posee un registro retenido grande, reemplazarlo puede requerir copiar ese historial desde los nodos supervivientes. Ese trabajo compite por su ancho de banda de disco y red, y puede generar cargos entre AZ. Reemplazar muchos nodos a la vez crea una operación de copia mucho mayor, lo cual es especialmente arriesgado cuando las instancias spot pueden ser reclamadas.</p>
<p>Woodpecker mantiene los segmentos retenidos en el almacenamiento de objetos compartido. Durante la conmutación por error, las réplicas supervivientes pueden subir los datos de registro pendientes para que la recuperación de réplicas pueda continuar sin esperar a copiar el historial completo del registro de un nodo a un reemplazo.</p>
<p>Por lo tanto, el almacenamiento retenido escala mediante el almacenamiento de objetos, y la recuperación evita el cuello de botella de ancho de banda que supone reconstruir historiales completos mediante copias de nodo a nodo. Los reemplazos grandes de nodos también evitan los picos de disco y red causados por volver a copiar esos historiales. Las réplicas locales siguen siendo responsables de las escrituras recientes; sus discos no tienen que cargar con todo el período de retención.</p>
<h2 id="Millisecond-writes-with-lower-network-and-retention-costs" class="common-anchor-header">Escrituras en milisegundos con menores costos de red y retención<button data-href="#Millisecond-writes-with-lower-network-and-retention-costs" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>En un despliegue representativo de tres réplicas entre AZ, el modo servicio mantiene la latencia de escritura en el rango de milisegundos en hardware equivalente, comparable en orden de magnitud a un WAL tradicional con tres réplicas en disco local. Los ahorros provienen de los bytes que ya no necesitan un salto de red adicional ni almacenamiento a largo plazo en discos replicados.</p>
<h3 id="Cross-AZ-traffic" class="common-anchor-header">Tráfico entre AZ</h3><p>Considere un despliegue de tres AZ con una réplica por AZ y un cliente en una de esas zonas. Si el broker o líder tiene la misma probabilidad de estar en cualquier AZ, el salto inicial de escritura cruza un límite de AZ con probabilidad 2/3. La replicación agrega entonces dos copias de carga útil entre AZ. Para las lecturas, la comparación asume una selección de réplica sin preferencia por la AZ del lector.</p>
<table>
<thead>
<tr><th><strong>Operación</strong></th><th><strong>Caso base con broker</strong></th><th><strong>Modo servicio de Woodpecker</strong></th></tr>
</thead>
<tbody>
<tr><td>Escritura</td><td>2 + 2/3 copias de carga útil entre AZ en promedio</td><td>2 copias de carga útil entre AZ</td></tr>
<tr><td>Lectura</td><td>2/3 de las lecturas cruzan AZ en promedio</td><td>Lecturas locales cuando hay una réplica elegible en la misma AZ</td></tr>
</tbody>
</table>
<p>La ruta de escritura ahorra un esperado 2/3 de una transferencia de carga útil, es decir, el 25 % del tráfico de carga útil entre AZ del caso base. En la ruta de lectura, la localidad evita las transferencias que incurrirían las lecturas remotas del caso base.</p>
<p>A un ritmo constante de 20 MB/s, un mes de 30 días contiene 51,840 GB de escrituras (unidades decimales). Con un cargo de transferencia supuesto de $0.01/GB en cada extremo de una transferencia entre AZ, el ahorro en la ruta de escritura es:</p>
<p>51,840 GB × <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.02</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>×</mo><mn>2</mn><mi mathvariant="normal">/</mi><mn>3</mn><mo>=</mo></mrow><annotation encoding="application/x-tex">0.02/GB × 2/3 =</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.02/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">×</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">2/3</span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span></span></span></span>691.20 por mes</p>
<p>Si las lecturas también mantienen 20 MB/s y todas pueden usar réplicas locales, el mismo cálculo produce otros $691.20 por mes en tráfico de lectura evitado. Estas cifras describen la topología y los supuestos de enrutamiento especificados; otras ubicaciones de réplicas y políticas de enrutamiento cambian la comparación.</p>
<h3 id="Retained-storage" class="common-anchor-header">Almacenamiento retenido</h3><p>Un ritmo constante de 20 MB/s produce 5,184 GB de datos lógicos de registro en 72 horas. Retener ese volumen en tres réplicas gp3 requiere 15,552 GB de capacidad aprovisionada. Retener el mismo historial en S3 Standard se factura como una copia lógica. Usando tarifas ilustrativas de <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.12</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>−</mo><mi>m</mi><mi>o</mi><mi>n</mi><mi>t</mi><mi>h</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>g</mi><mi>p</mi><mn>3</mn><mi>a</mi><mi>n</mi><mi>d</mi></mrow><annotation encoding="application/x-tex">0.12/GB-month for gp3 and</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.12/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">−</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord mathnormal">m</span><span class="mord mathnormal">o</span><span class="mord mathnormal">n</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.03588em;">g</span><span class="mord mathnormal">p</span><span class="mord">3</span><span class="mord mathnormal">an</span><span class="mord mathnormal">d</span></span></span></span>0.023/GB-month para S3 Standard da:</p>
<table>
<thead>
<tr><th><strong>Enfoque de almacenamiento</strong></th><th><strong>Volumen de almacenamiento retenido</strong></th><th><strong>Costo mensual de capacidad</strong></th></tr>
</thead>
<tbody>
<tr><td>Tres réplicas gp3</td><td>15,552 GB</td><td>$1,866.24</td></tr>
<tr><td>Una copia lógica en S3 Standard</td><td>5,184 GB</td><td>$119.23</td></tr>
</tbody>
</table>
<p>A esas tarifas, la diferencia en el costo de capacidad es de aproximadamente $1,747 al mes, y tres réplicas gp3 cuestan unas 15.7 veces más por GB lógico. Las tarifas son ilustrativas y no constituyen una cotización actual de AWS; los precios reales dependen de la región y la fecha.</p><p>El volumen retenido depende de la ingesta, la configuración de retención y el progreso del consumidor. El modo de servicio también necesita capacidad de cómputo de LogStore, capacidad local para los datos recientes y las cargas pendientes, y solicitudes al almacenamiento de objetos. La tabla aísla el costo de retener el mismo historial en los dos medios de almacenamiento.</p>
<h2 id="Deploy-Service-mode-with-the-Milvus-Helm-chart" class="common-anchor-header">Implementar el modo de servicio con el gráfico Helm de Milvus<button data-href="#Deploy-Service-mode-with-the-Milvus-Helm-chart" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>El modo de servicio se ejecuta como pods dedicados en una implementación distribuida de Milvus y puede escalar de forma independiente de otros componentes de Milvus. Con el repositorio Helm de Milvus configurado, el siguiente comando lo habilita:</p>
<pre><code translate="no" class="language-bash">helm upgrade -i my-release zilliztech/milvus \
  --<span class="hljs-built_in">set</span> image.all.tag=v3.0.3 \
  --<span class="hljs-built_in">set</span> streaming.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> streaming.woodpecker.embedded=<span class="hljs-literal">false</span> \
  --<span class="hljs-built_in">set</span> woodpecker.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> woodpecker.image.tag=v0.1.46
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">streaming.woodpecker.embedded=false</code> cambia Milvus desde la ruta integrada, y <code translate="no">woodpecker.enabled=true</code> le indica al gráfico que implemente el servicio dedicado. El par de imágenes anterior sigue la recomendación de la <a href="https://milvus.io/docs/woodpecker.md">guía de implementación de Woodpecker</a>.</p>
<p>El gráfico implementa el servicio WAL junto con Milvus, eliminando la necesidad de instalar y mantener un clúster separado de Kafka o Pulsar. La capacidad de LogStore se puede ajustar entonces a la carga de escritura de forma independiente de los otros componentes de Milvus.</p>
<custom-h1>Pruebe Woodpecker en su carga de escritura</custom-h1><p>Los dos modos de Woodpecker colocan el reconocimiento de escritura en lugares diferentes. El modo integrado espera a que un lote llegue al almacenamiento de objetos y mantiene la infraestructura WAL dedicada al mínimo. El modo de servicio reconoce las escrituras a través de réplicas y luego utiliza el almacenamiento de objetos para la retención y la recuperación. La replicación directa y las lecturas locales evitan que el servicio adicional introduzca saltos de red innecesarios.</p>
<p>Si su carga de trabajo necesita baja latencia de escritura entre zonas de disponibilidad (AZ), pruebe el modo de servicio Woodpecker en Milvus 3.0. La <a href="https://milvus.io/docs/woodpecker.md">documentación de Woodpecker</a> cubre la implementación y el ajuste, y las <a href="https://milvus.io/docs/release_notes.md">notas de la versión de Milvus 3.0</a> cubren la versión completa. Para analizar su tasa de ingesta, sus requisitos de latencia o la topología de implementación con el equipo, únase a la <a href="https://discord.com/invite/8uyFbECzPX">comunidad de Milvus en Discord</a>.</p>
<custom-h1></custom-h1>
