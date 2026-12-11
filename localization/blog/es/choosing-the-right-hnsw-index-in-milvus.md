---
id: choosing-the-right-hnsw-index-in-milvus.md
title: Eligiendo el Índice HNSW Adecuado en Milvus
author: Jack Li
date: 2026-11-1
cover: >-
  assets.zilliz.com/cms-cn/Choosing_the_Right_HNSW_Index_in_Milvus_cover_image_aa502ff741.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus HNSW, HNSW quantization, vector index benchmark, vector search
  performance, HNSW refinement
meta_title: |
  Milvus HNSW Index Comparison: SQ, PQ, PRQ, and Refinement
desc: >-
  Comparativa de benchmarks de Milvus HNSW, SQ, PQ y PRQ para equilibrar recall,
  latencia, throughput, memoria y costos de refinamiento.
origin: 'https://milvus.io/blog/choosing-the-right-hnsw-index-in-milvus.md'
---
<p>Milvus ofrece HNSW, HNSW_SQ, HNSW_PQ y HNSW_PRQ para la búsqueda vectorial basada en grafos. Los cuatro utilizan un grafo jerárquico para encontrar vectores cercanos, pero almacenan y comparan esos vectores de manera diferente. Esas diferencias afectan la recuperación (recall), el rendimiento de las consultas, el uso de memoria y el costo de construcción del índice.</p>
<p>La elección entre ellos comienza con lo que la etapa de recuperación necesita entregar. Un índice que devuelve resultados directamente a una aplicación tiene requisitos diferentes de uno que genera un conjunto de candidatos más amplio para un reranker posterior. Los límites de memoria y la frecuencia con la que se reconstruye el índice también influyen en la decisión. El refinamiento opcional añade otra consideración: un índice comprimido puede usar una representación de mayor precisión para reclasificar sus candidatos, mejorando la recuperación a un costo adicional.</p>
<p>Para comparar estas opciones, evaluamos los cuatro tipos de índice en <strong>Milvus 2.6.17</strong> con el conjunto de datos <strong>VectorDBBench Cohere 1M</strong>. Medimos recuperación, rendimiento, latencia, memoria y costo de construcción; luego variamos la precisión de la cuantización, la amplitud de búsqueda y el refinamiento. Los resultados muestran dónde funcionó bien cada configuración probada y qué ajustes valieron la pena cuando la recuperación no alcanzaba el nivel esperado.</p>
<h2 id="How-the-four-HNSW-index-types-differ" class="common-anchor-header">En qué se diferencian los cuatro tipos de índice HNSW<button data-href="#How-the-four-HNSW-index-types-differ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>HNSW organiza los vectores en un grafo de proximidad jerárquico. La búsqueda comienza en las capas superiores dispersas, avanza hacia una región prometedora y expande los candidatos en la capa inferior. Las variantes de HNSW de Milvus comparten este marco de búsqueda; la diferencia principal es la representación vectorial utilizada para la construcción del grafo y los cálculos de distancia.</p>
<table>
<thead>
<tr><th><strong>Índice</strong></th><th><strong>Representación vectorial</strong></th><th><strong>Cuándo evaluarlo</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>Vectores FP32 de precisión completa</td><td>Establecer una referencia sin cuantización vectorial.</td></tr>
<tr><td>HNSW_SQ</td><td>Menos bits por dimensión</td><td>Reducir la memoria de vectores y comparar la pérdida de recuperación a distintas anchuras de bits.</td></tr>
<tr><td>HNSW_PQ</td><td>Índices de libro de códigos para grupos de dimensiones</td><td>Evaluar una compresión más fuerte con una longitud de código configurable.</td></tr>
<tr><td>HNSW_PRQ</td><td>Aproximación PQ más códigos residuales</td><td>Evaluar etapas adicionales de codificación cuando una aproximación PQ pierde demasiada información.</td></tr>
</tbody>
</table>
<p>Estos son puntos de partida para la evaluación. Dentro de cada tipo de índice cuantizado, los parámetros de codificación y los ajustes opcionales de refinamiento pueden cambiar sustancialmente el resultado.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/HNSW_index_variants_in_Milvus_d2a7ab87a8.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 1. Las variantes de índice HNSW de Milvus comparten el mismo marco de búsqueda en grafo mientras usan diferentes representaciones vectoriales. El refinamiento opcional se aplica a las variantes cuantizadas; sus conexiones de grafo no necesitan coincidir con las de HNSW FP32.</p>
<h3 id="HNSW-keeps-the-full-vector-representation" class="common-anchor-header">HNSW conserva la representación vectorial completa</h3><p>Nuestra configuración estándar de HNSW usa vectores FP32, sin cuantización vectorial. Proporciona una referencia para medir qué cambia la compresión: la diferencia en recuperación, el rendimiento de las consultas, el uso de memoria y el tiempo de construcción.</p>
<p>Los vectores de precisión completa no hacen que la búsqueda HNSW sea exacta. El recorrido del grafo sigue determinando qué candidatos se encuentran. Por lo tanto, establecer una referencia FP32 incluye ajustar la búsqueda en el grafo, en lugar de asumir que un índice sin cuantizar devolverá todos los vecinos verdaderos.</p>
<h3 id="HNSWSQ-reduces-precision-dimension-by-dimension" class="common-anchor-header">HNSW_SQ reduce la precisión dimensión por dimensión</h3><p>La <strong>cuantización escalar (SQ)</strong> representa cada dimensión con menos bits. SQ8 y SQ6 usan 8 y 6 bits por dimensión, respectivamente, con rangos estimados por separado para cada dimensión. Conservan la estructura dimensional del vector mientras reducen la precisión de los valores individuales.</p>
<p>SQ4U, disponible en Milvus 2.6.8 y versiones posteriores, usa valores sin signo de 4 bits con un rango global compartido. Ese rango compartido lo hace más adecuado para vectores normalizados o conjuntos de datos con distribuciones de valores similares entre dimensiones. Una representación más pequeña puede ahorrar más espacio, pero su efecto en la recuperación y el rendimiento debe medirse; reducir la anchura de bits no garantiza una mejora útil de rendimiento.</p>
<h3 id="HNSWPQ-compresses-groups-of-dimensions" class="common-anchor-header">HNSW_PQ comprime grupos de dimensiones</h3><p>La <strong>cuantización de producto (PQ)</strong> divide un vector en m subvectores y representa cada uno con un índice en un libro de códigos aprendido. El parámetro nbits determina el número de bits usados para cada índice del libro de códigos. Juntos, m y nbits controlan la longitud del código y el presupuesto de aproximación.</p>
<p>Para nuestros vectores de 768 dimensiones, m=96 da ocho dimensiones por subvector. Con nbits=8, cada índice del libro de códigos ocupa un byte, lo que produce un código de 96 bytes por vector. Esto es mucho más pequeño que la representación SQ8 de 768 bytes en la misma prueba, pero también es un presupuesto de compresión diferente. Comparar ambos requiere considerar la recuperación resultante, no solo el tamaño del índice.</p>
<h3 id="HNSWPRQ-also-encodes-the-remaining-approximation-error" class="common-anchor-header">HNSW_PRQ también codifica el error de aproximación restante</h3><p>La <strong>cuantización de producto residual (PRQ)</strong> usa etapas adicionales para codificar el error dejado por aproximaciones anteriores. Después de una primera aproximación PQ, otra etapa codifica su residual. Más etapas retienen información adicional y añaden trabajo de codificación, entrenamiento y búsqueda.</p>
<p>Nuestra configuración PRQ usó m=96, nbits=8 y nrq=2, es decir, dos etapas de cuantización y un código de 192 bytes por vector. Su comparación con la configuración PQ de 96 bytes mide, por lo tanto, el efecto tanto de la codificación residual como de un presupuesto de código mayor. No es una comparación con la misma tasa de compresión.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/Compression_Granularity_sq_vs_pq_vs_prq_e8c93fc8f7.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 2. SQ cuantiza dimensiones individuales, PQ codifica grupos de dimensiones y PRQ añade etapas para codificar el error residual. Las longitudes de código teóricas excluyen el grafo, el libro de códigos, los metadatos y la sobrecarga de refinamiento.</p>
<p>Las representaciones utilizadas en esta evaluación comparativa tenían los siguientes tamaños teóricos de carga útil:</p>
<table>
<thead>
<tr><th><strong>Índice</strong></th><th><strong>Representación probada</strong></th><th><strong>Bytes por vector</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>FP32</td><td>3,072</td></tr>
<tr><td>HNSW_SQ</td><td>SQ8 / SQ6 / SQ4U</td><td>768 / 576 / 384</td></tr>
<tr><td>HNSW_PQ</td><td>m=96, nbits=8</td><td>96</td></tr>
<tr><td>HNSW_PRQ</td><td>m=96, nbits=8, nrq=2</td><td>192</td></tr>
</tbody>
</table>
<p>Para PQ, la longitud del código es m × nbits / 8 bytes; PRQ multiplica ese presupuesto por nrq. Estos tamaños de carga útil excluyen el grafo HNSW, los libros de códigos, los metadatos y los datos opcionales de refinamiento. Los archivos de índice reales y la memoria en tiempo de ejecución son mayores.</p>
<p>La representación vectorial también puede afectar al propio grafo. El error de cuantización puede cambiar la selección de vecinos durante la construcción y el orden de los candidatos durante la búsqueda, por lo que usar los mismos parámetros de grafo no garantiza conexiones idénticas entre tipos de índice.</p>
<h2 id="Where-refinement-fits-into-the-choice" class="common-anchor-header">Dónde encaja el refinamiento en la elección<button data-href="#Where-refinement-fits-into-the-choice" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La cuantización afecta a las distancias utilizadas para encontrar y clasificar candidatos. El <strong>refinamiento</strong> le da a un índice cuantizado otra representación para el paso de clasificación final: el índice base recupera candidatos, Milvus recalcula sus distancias usando refine_type, y la búsqueda devuelve los mejores resultados TopK después de la reclasificación.</p>
<p>Esta distinción importa al seleccionar un índice. Una codificación base puede ser lo bastante pequeña para tu presupuesto de memoria, pero la representación retenida para el refinamiento puede hacer que la configuración completa sea mucho más grande.</p>
<table>
<thead>
<tr><th><strong>Parámetro</strong></th><th><strong>Se establece durante</strong></th><th><strong>Propósito</strong></th></tr>
</thead>
<tbody>
<tr><td>refine</td><td>Construcción del índice</td><td>Habilitar el refinamiento y retener los datos de refinamiento.</td></tr>
<tr><td>refine_type</td><td>Construcción del índice</td><td>Elegir la representación utilizada para la reclasificación.</td></tr>
<tr><td>ef</td><td>Búsqueda</td><td>Controlar la amplitud de la búsqueda en el grafo.</td></tr>
<tr><td>refine_k</td><td>Búsqueda</td><td>Solicitar un número de candidatos de TopK multiplicado por refine_k para el refinamiento.</td></tr>
</tbody>
</table>
<p>Para HNSW_SQ, la representación de refinamiento debe ser más precisa que el sq_type base. Por ejemplo, SQ6 puede usar refinamiento SQ8 o FP32; SQ8 puede usar refinamiento BF16, FP16 o FP32. FP32 proporciona una reclasificación de precisión completa, mientras que el refinamiento SQ8 aún introduce error de representación.</p>
<p>refine_k establece el número de candidatos relativo al TopK. Con TopK=100 y refine_k=4, a la búsqueda base se le piden hasta 400 candidatos, que se reclasifican para devolver 100 resultados. Un conjunto de candidatos más grande le da al refinamiento más oportunidades de recuperar vecinos verdaderos clasificados por debajo de los 100 primeros iniciales. También añade costos de recuperación, cálculo de distancias y acceso a memoria. Un vecino ausente del conjunto de candidatos sigue sin estar disponible para el reclasificador.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/quantized_hnsw_search_with_refinement_4818df763b.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 3. Flujo de trabajo conceptual para la recuperación HNSW cuantizada con refinamiento de mayor precisión. La búsqueda base solicita TopK multiplicado por refine_k candidatos, los reclasifica usando refine_type y devuelve los resultados TopK.</p>
<p>ef y refine_k abordan diferentes partes de este proceso. Aumentar ef amplía la búsqueda en el grafo; aumentar refine_k le pide al índice base más candidatos para reclasificar. Sus efectos deben medirse juntos, incluido el costo de encontrar el conjunto de candidatos expandido.</p>
<p>La representación de refinamiento retenida añade costos de almacenamiento de índice y memoria en tiempo de ejecución. El refinamiento FP32 requiere acceso a vectores de precisión completa, aunque su residencia física en memoria depende del mapeo de memoria, la caché de páginas, el comportamiento de carga y los patrones de acceso.</p>
<h2 id="What-we-benchmarked" class="common-anchor-header">Qué evaluamos<button data-href="#What-we-benchmarked" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Utilizamos el mismo conjunto de datos y los mismos parámetros de construcción del grafo para comparar configuraciones seleccionadas en los cuatro tipos de índice. Las pruebas examinaron tanto los índices base como el costo de recuperar la calidad mediante el refinamiento.</p>
<table>
<thead>
<tr><th><strong>Elemento</strong></th><th><strong>Configuración</strong></th></tr>
</thead>
<tbody>
<tr><td>Servidor y cliente</td><td>Milvus milvusdb/milvus:v2.6.17, Docker Standalone; PyMilvus 2.6.15; cliente y servidor en la misma máquina</td></tr>
<tr><td>Hardware</td><td>Máquina virtual KVM; Intel Xeon Gold 6226R @ 2.90 GHz; 16 vCPUs; 64 GB de RAM; un nodo NUMA; soporte AVX2 y AVX-512</td></tr>
<tr><td>Sistema y almacenamiento</td><td>Ubuntu 20.04.6 LTS; Linux 5.15.0-139-generic; dispositivo de bloque virtual QEMU; ext4; Docker 26.1.3; sin límites adicionales de CPU, memoria o cpuset</td></tr>
<tr><td>Conjunto de datos</td><td>VectorDBBench Cohere 1M; 1 millón de vectores almacenados; 1,000 vectores de consulta; 768 dimensiones</td></tr>
<tr><td>Recuperación</td><td>COSINE; TopK=100; ef=128/256/512; refine_k=1/2/4/8 cuando el refinamiento estaba habilitado</td></tr>
<tr><td>Configuraciones de índice</td><td>M=16, efConstruction=200; SQ8, SQ6 y SQ4U; PQ: m=96, nbits=8; PRQ: los mismos parámetros más nrq=2</td></tr>
</tbody>
</table>
<p>M controla la conectividad del grafo, y efConstruction controla la amplitud de candidatos durante la construcción. Los fijamos en 16 y 200 en lugar de optimizar el grafo de forma independiente para cada representación.</p>
<p>Calculamos <strong>Recall@100</strong> para cada consulta como la fracción de IDs de vectores devueltos que también están presentes en los 100 principales reales según COSINE, y luego promediamos los resultados en 1,000 consultas. La <strong>latencia en serie</strong> proviene de ejecutar esas consultas secuencialmente. El <strong>QPS máximo</strong> es el mayor rendimiento observado en pruebas de carga concurrente; su P95 correspondiente proviene de esa misma prueba concurrente, por separado del P95 en serie.</p>
<p>Las configuraciones clave se probaron con niveles de concurrencia de 8, 16 y 32 y se ejecutaron tres veces, y la comparación principal generalmente informa la mediana de QPS y latencia. Los barridos de parámetros usaron niveles de concurrencia de 8 y 16 y fueron series de medición separadas. Por lo tanto, los valores para la misma configuración pueden diferir entre la comparación principal y los barridos.</p>
<p>Las mediciones de recursos usan estas definiciones:</p>
<ul>
<li><p><strong>Memoria</strong> es el aumento de memoria del contenedor antes y después de cargar la colección, medido con docker stats --no-stream. Incluye efectos como el comportamiento de asignación, los metadatos de segmentos, la caché de páginas y el mapeo de memoria; no es el RSS estricto del proceso de Milvus.</p></li>
<li><p><strong>Artefactos de índice</strong> estiman los archivos de índice adicionales producidos durante la construcción, excluyendo el resto del uso de disco de la instancia.</p></li>
<li><p><strong>Tiempo de construcción</strong> va desde create_index hasta que la construcción se completa, excluyendo la ingesta de datos.</p></li>
</ul>
<p>El cliente y Milvus compartieron una misma máquina virtual y compitieron por recursos de CPU. Los resultados excluyen la latencia de red entre hosts. Estas mediciones comparan configuraciones dentro de este entorno y no deben usarse directamente para dimensionar otra implementación.</p><h2 id="What-the-index-comparison-shows" class="common-anchor-header">Lo que muestra la comparación de índices<button data-href="#What-the-index-comparison-shows" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La comparación principal utilizó un ef configurado de 256. Las configuraciones refinadas usaron FP32 y refine_k=4. Igualar el ef configurado no hace que la consulta funcione de la misma manera: el refinamiento solicita a la búsqueda base un conjunto de candidatos más grande y luego vuelve a calcular las distancias.</p>
<p>En las tablas, <strong>+ FP32</strong> o <strong>+ SQ8</strong> identifican la precisión del refinamiento. Un nombre de índice cuantizado por sí solo significa que el refinamiento está deshabilitado.</p>
<table>
<thead>
<tr><th><strong>Configuración</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS máximo</strong></th><th><strong>Concurrencia</strong></th><th><strong>P95 en serie</strong><br><strong>(ms)</strong></th><th><strong>P95 en el pico</strong><br><strong>(ms)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0.9807</td><td>614.8</td><td>32</td><td>8.3</td><td>96.7</td></tr>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>16</td><td>7.4</td><td>76.8</td></tr>
<tr><td>SQ8 + FP32</td><td>0.9881</td><td>653.6</td><td>32</td><td>9.3</td><td>89.7</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1,042.9</td><td>16</td><td>4.9</td><td>26.1</td></tr>
<tr><td>PQ</td><td>0.6083</td><td>1,001.4</td><td>16</td><td>6.1</td><td>26.5</td></tr>
<tr><td>PQ + FP32</td><td>0.9667</td><td>748.2</td><td>32</td><td>8.4</td><td>80.5</td></tr>
<tr><td>PRQ</td><td>0.7869</td><td>570.4</td><td>16</td><td>11.7</td><td>39.7</td></tr>
<tr><td>PRQ + FP32</td><td>0.9869</td><td>420.4</td><td>32</td><td>16.2</td><td>109.5</td></tr>
</tbody>
</table>
<p>Tabla 1. Recall y rendimiento de consultas con ef configurado de 256. Cada valor de QPS máximo tiene su propia concurrencia y latencia P95 correspondiente.</p>
<table>
<thead>
<tr><th><strong>Configuración</strong></th><th><strong>Memoria</strong><br><strong>(MB)</strong></th><th><strong>Artefactos del índice</strong><br><strong>(MB)</strong></th><th><strong>Tiempo de construcción</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>3,217</td><td>3,071</td><td>284.7</td></tr>
<tr><td>SQ8</td><td>1,006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ8 + FP32</td><td>3,975</td><td>3,804</td><td>193.7</td></tr>
<tr><td>SQ4U</td><td>608</td><td>508</td><td>170.7</td></tr>
<tr><td>PQ</td><td>446</td><td>236</td><td>363.3</td></tr>
<tr><td>PQ + FP32</td><td>3,422</td><td>3,166</td><td>393.9</td></tr>
<tr><td>PRQ</td><td>516</td><td>337</td><td>5,378.4</td></tr>
<tr><td>PRQ + FP32</td><td>3,508</td><td>3,266</td><td>5,337.1</td></tr>
</tbody>
</table>
<p>Tabla 2. Mediciones de recursos para las mismas configuraciones. La memoria y los artefactos del índice son incrementos medidos como se definió anteriormente.</p>
<h3 id="SQ8-was-a-strong-first-compression-option" class="common-anchor-header">SQ8 fue una opción de compresión inicial sólida</h3><p>SQ8 sin refinamiento mantuvo el recall cerca de la referencia FP32: 0.9761 frente a 0.9807, una diferencia de <strong>0.46 puntos porcentuales</strong>. Su rendimiento máximo fue de 793.1 QPS frente a 614.8 QPS, aproximadamente 1.29 veces mayor, aunque los picos ocurrieron en diferentes niveles de concurrencia.</p>
<p>El incremento de memoria después de la carga se redujo de 3,217 MB a 1,006 MB, <strong>el 31.3% de la referencia FP32</strong>, o una reducción de aproximadamente el 68.7%. Los artefactos del índice se redujeron de 3,071 MB a 874 MB, y el tiempo de construcción cayó de 284.7 segundos a 161.5 segundos. Para una carga de trabajo que pueda aceptar la diferencia de recall, SQ8 es una primera configuración útil para evaluar.</p>
<p>Los anchos de bits SQ más bajos desplazaron aún más el equilibrio:</p>
<table>
<thead>
<tr><th><strong>Tipo de SQ</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS máximo</strong></th><th><strong>P95 / P99</strong><br><strong>(ms)</strong></th><th><strong>Memoria</strong><br><strong>(MB)</strong></th><th><strong>Artefactos</strong><br><strong>(MB)</strong></th><th><strong>Construcción</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>7.4 / 12.7</td><td>1,006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ6</td><td>0.9563</td><td>794.9</td><td>7.9 / 15.6</td><td>828</td><td>691</td><td>182.1</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1,042.9</td><td>4.9 / 6.1</td><td>608</td><td>508</td><td>170.7</td></tr>
</tbody>
</table>
<p>Tabla 3. Configuraciones SQ sin refinamiento con ef=256. La latencia es en serie; la memoria y los tamaños de los artefactos están en MB.</p>
<p>SQ6 ahorró otros 178 MB de memoria en comparación con SQ8, mientras que el recall cayó aproximadamente 2.0 puntos porcentuales y el rendimiento máximo se mantuvo casi sin cambios. SQ4U ofreció mayor rendimiento y menor uso de memoria, con un recall de 0.8861. Las configuraciones de menor ancho de bits ofrecen compresión adicional, pero necesitan un requisito de calidad que justifique esa pérdida o una forma de recuperarla.</p>
<h3 id="PQ-and-PRQ-made-different-compromises-for-smaller-codes" class="common-anchor-header">PQ y PRQ hicieron diferentes concesiones para códigos más pequeños</h3><p>Sin refinamiento, la configuración PQ probada tuvo el incremento de memoria más pequeño, 446 MB, con un Recall@100 de 0.6083. El presupuesto de código más grande de PRQ mejoró el recall a 0.7869 y utilizó 516 MB. Ambos fueron sustancialmente más pequeños que SQ8 en esta configuración, con un recall mucho menor en el TopK probado.</p>
<p>El costo de construcción los separó aún más. PQ tardó 363.3 segundos en construirse; PRQ tardó 5,378.4 segundos, aproximadamente 89.6 minutos. Las etapas adicionales de PRQ recuperaron algo de información, pero fueron costosas de construir en esta prueba. Ese costo importa cuando un índice necesita reconstrucciones frecuentes o debe ajustarse a una ventana de implementación corta.</p>
<p>Los resultados describen estos presupuestos de código particulares. No establecen un techo de recall fijo para PQ ni un tiempo de construcción inherente para PRQ. Cambiar m, nbits o nrq puede alterar la comparación.</p>
<h3 id="FP32-refinement-changed-the-resource-comparison" class="common-anchor-header">El refinamiento FP32 cambió la comparación de recursos</h3><p>Con refine_k=4, SQ8 más refinamiento FP32 alcanzó 0.9881 de Recall@100, pero su incremento de memoria subió a 3,975 MB, por encima de la referencia de 3,217 MB de FP32 HNSW. PQ alcanzó 0.9667 con 3,422 MB, y PRQ alcanzó 0.9869 con 3,508 MB.</p>
<p>PRQ también conservó su largo tiempo de construcción y mayor latencia de consulta. Con refinamiento, entregó 420.4 QPS máximo y 109.5 ms de P95 en ese punto de operación. El refinamiento hizo posible un mayor recall, pero comparar solo los códigos base subestimaría sustancialmente el costo de la configuración resultante.</p>
<h2 id="Which-adjustments-recovered-recall" class="common-anchor-header">Qué ajustes recuperaron el recall<button data-href="#Which-adjustments-recovered-recall" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La comparación base identifica las compensaciones en un conjunto de parámetros de búsqueda. Los siguientes barridos prueban qué cambiar cuando una configuración no alcanza el recall requerido.</p>
<h3 id="Widening-graph-search-helped-SQ8-more-than-the-tested-PQ-encoding" class="common-anchor-header">Ampliar la búsqueda en el grafo ayudó a SQ8 más que a la codificación PQ probada</h3><table>
<thead>
<tr><th><strong>Configuración</strong></th><th><strong>ef=128</strong></th><th><strong>ef=256</strong></th><th><strong>ef=512</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0.9599</td><td>0.9812</td><td>0.9903</td></tr>
<tr><td>SQ8</td><td>0.9567</td><td>0.9762</td><td>0.9844</td></tr>
<tr><td>SQ8 + FP32</td><td>0.9874</td><td>0.9874</td><td>0.9903</td></tr>
<tr><td>SQ4U</td><td>0.8755</td><td>0.8861</td><td>0.8911</td></tr>
<tr><td>PQ</td><td>0.6068</td><td>0.6083</td><td>0.6088</td></tr>
<tr><td>PQ + FP32</td><td>0.9668</td><td>0.9668</td><td>0.9697</td></tr>
<tr><td>PRQ</td><td>0.7816</td><td>0.7869</td><td>0.7896</td></tr>
<tr><td>PRQ + FP32</td><td>0.9873</td><td>0.9873</td><td>0.9899</td></tr>
</tbody>
</table>
<p>Tabla 4. Recall@100 a medida que aumenta el ef configurado. Las configuraciones refinadas usan FP32 y refine_k=4.</p>
<p>Las configuraciones refinadas solicitaron 400 candidatos para el reordenamiento en cada punto de este barrido. El valor de ef configurado por sí solo no describe el costo completo de recuperación y reordenamiento.</p>
<p>FP32 HNSW y SQ8 sin refinamiento continuaron ganando recall a medida que aumentaba ef. <strong>SQ8 alcanzó 0.9844 con ef=512 sin refinamiento</strong>, lo que convierte una búsqueda más amplia en una opción para superar el recall de 0.98 en esta carga de trabajo.</p>
<p>La configuración PQ probada mejoró solo de 0.6068 a 0.6088, mientras que PRQ mejoró de 0.7816 a 0.7896. Para esas configuraciones sin refinar, una búsqueda más amplia en este rango produjo poco recall adicional. Ese estancamiento es una razón para evaluar otro presupuesto de codificación o refinamiento. No aísla una sola causa para toda la pérdida de recall.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_ef_55ebf7c35c.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 4. QPS máximo versus ef configurado del barrido de parámetros separado. Las configuraciones refinadas usan FP32 y refine_k=4.</p>
<p>Una búsqueda más amplia generalmente redujo el rendimiento. Un aumento de ef es útil cuando la ganancia de recall resultante vale su costo de latencia y rendimiento.</p>
<h3 id="More-refinement-candidates-improved-recall-and-reduced-throughput" class="common-anchor-header">Más candidatos de refinamiento mejoraron el recall y redujeron el rendimiento</h3><p>Con el refinamiento FP32 habilitado y ef configurado de 256, aumentar refine_k produjo estos resultados de recall:</p>
<table>
<thead>
<tr><th><strong>Configuración</strong></th><th><strong>refine_k=1</strong></th><th><strong>refine_k=2</strong></th><th><strong>refine_k=4</strong></th><th><strong>refine_k=8</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9807</td><td>0.9807</td><td>0.9881</td><td>0.9940</td></tr>
<tr><td>PQ + FP32</td><td>0.8629</td><td>0.9322</td><td>0.9667</td><td>0.9848</td></tr>
<tr><td>PRQ + FP32</td><td>0.9704</td><td>0.9779</td><td>0.9869</td><td>0.9931</td></tr>
</tbody>
</table>
<p>Tabla 5. Recall@100 con diferentes valores de refine_k con refinamiento FP32.</p>
<p>PQ mostró la mayor ganancia, subiendo de 0.8629 con refine_k=1 a 0.9848 con 8. Pasar más candidatos al refinamiento FP32 mejoró sustancialmente el resultado final para esta codificación.</p>
<p>PRQ mejoró de 0.9704 a 0.9931, mientras que el QPS máximo cayó de 560.1 a 270.9 y el P95 en serie subió de 12.3 ms a 24.5 ms. SQ8 registró 0.9807 tanto con refine_k=1 como con 2, y luego alcanzó 0.9940 con 8; el QPS máximo cayó de 768.6 a 443.0 a lo largo del barrido.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_refine_k_43455a2244.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 5. QPS máximo versus refine_k con ef configurado de 256 del barrido de parámetros separado. Las tres configuraciones usan refinamiento FP32.</p>
<p>El refinamiento FP32 también redujo la brecha de recall entre los anchos de bits SQ. Con refine_k=4 y 8, respectivamente, el Recall@100 fue:</p>
<ul>
<li><p><strong>SQ4U:</strong> 0.9830 y 0.9899.</p></li>
<li><p><strong>SQ6:</strong> 0.9875 y 0.9936.</p></li>
<li><p><strong>SQ8:</strong> 0.9881 y 0.9940.</p></li>
</ul>
<p>Esas configuraciones alcanzaron un recall similar, pero conservar los datos FP32 seguía siendo costoso. El incremento de memoria de SQ4U subió de 608 MB sin refinamiento a 3,564 MB con refinamiento FP32. La menor precisión en el índice base no preservó la misma ventaja de memoria una vez que se incluyeron los datos de refinamiento de precisión completa.</p>
<p>El barrido de parámetros SQ también mostró que las codificaciones base de menor ancho de bits podían conservar una ventaja de rendimiento con el refinamiento FP32. Con ef configurado de 256 y refine_k=8, las configuraciones medidas fueron:</p>
<table>
<thead>
<tr><th><strong>Configuración</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS máximo</strong></th><th><strong>Memoria (MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9940</td><td>443.0</td><td>3,975</td></tr>
<tr><td>SQ6 + FP32</td><td>0.9936</td><td>460.9</td><td>3,764</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9899</td><td>613.5</td><td>3,564</td></tr>
</tbody>
</table>
<p>Tabla 6. Configuraciones SQ con refinamiento FP32 con ef configurado de 256 y refine_k=8. Los valores de QPS provienen del barrido de parámetros SQ; la memoria es el incremento del contenedor después de la carga.</p>
<p>SQ4U conservó una ventaja de rendimiento, pero su recall de 0.9899 no alcanzó un mínimo estricto de 0.99. Estos son puntos de recall cercanos, no una comparación de igualdad de recall. SQ de menor ancho de bits sigue valiendo la pena evaluar cuando el rendimiento importa, incluso si el refinamiento FP32 absorbe gran parte del ahorro de memoria.</p>
<h3 id="Refinement-precision-offered-another-way-to-control-cost" class="common-anchor-header">La precisión del refinamiento ofreció otra forma de controlar el costo</h3><p>FP32 es una opción de representación de refinamiento. Con ef=256 y refine_k=4, también probamos el refinamiento SQ8 para SQ6 y SQ4U:</p>
<table>
<thead>
<tr><th><strong>Base + refinamiento</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS máximo</strong></th><th><strong>P95</strong><br><strong>(ms)</strong></th><th><strong>Memoria</strong><br><strong>(MB)</strong></th><th><strong>Artefactos</strong><br><strong>(MB)</strong></th><th><strong>Construcción</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ6 + FP32</td><td>0.9875</td><td>656.2</td><td>9.1</td><td>3,764</td><td>3,621</td><td>216.2</td></tr>
<tr><td>SQ6 + SQ8</td><td>0.9818</td><td>661.9</td><td>9.6</td><td>1,555</td><td>1,423</td><td>192.5</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9830</td><td>810.3</td><td>7.5</td><td>3,564</td><td>3,438</td><td>204.3</td></tr>
<tr><td>SQ4U + SQ8</td><td>0.9779</td><td>839.2</td><td>7.3</td><td>1,381</td><td>1,240</td><td>176.3</td></tr>
</tbody>
</table>
<p>Tabla 7. Comparación de precisión del refinamiento. P95 es la latencia en serie; la memoria y los tamaños de los artefactos están en MB.</p>
<p>Para SQ6, cambiar el refinamiento de FP32 a SQ8 redujo el incremento de memoria de 3,764 MB a <strong>1,555 MB</strong>, mientras que el recall cayó de 0.9875 a <strong>0.9818</strong>, una diferencia de 0.57 puntos porcentuales. El QPS máximo fue similar en estas mediciones. Esta configuración cumplió con un umbral de recall de 0.98 mientras conservaba sustancialmente más del ahorro de memoria.</p>
<p>SQ4U con refinamiento SQ8 usó 1,381 MB y alcanzó un recall de 0.9779. Puede ser útil cuando ese recall es suficiente, pero no cumplió con un umbral estricto de 0.98 en estos ajustes. Seleccione la precisión del refinamiento y el número de candidatos juntos; la representación de mayor precisión puede exceder lo que la aplicación necesita y puede permitirse.</p>
<h3 id="What-these-experiments-do-not-establish" class="common-anchor-header">Lo que estos experimentos no establecen</h3><p>El benchmark cubre los vectores de 768 dimensiones de Cohere 1M, COSINE y TopK=100. No barrimos M, efConstruction, m, nbits o nrq, ni probamos las codificaciones BF16 y FP16. La VM exponía un dispositivo de bloque virtual QEMU, por lo que el tipo de almacenamiento físico y la contención de E/S a nivel de host no fueron observables.</p><p>Los experimentos también excluyeron filtros escalares, recuperación híbrida, inserciones y eliminaciones en curso, compactación, implementaciones en clúster y contención multiusuario. Diferentes distribuciones de vectores, dimensiones, métricas, valores TopK y hardware pueden cambiar los resultados. Las mediciones acotan las configuraciones que vale la pena probar; no determinan un mejor índice universal.</p>
<h2 id="Matching-an-index-to-your-workload" class="common-anchor-header">Cómo ajustar un índice a tu carga de trabajo<button data-href="#Matching-an-index-to-your-workload" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La primera decisión es la calidad mínima aceptable de los resultados en el TopK que tu aplicación realmente utiliza. Después de eso, compara las configuraciones completas con los requisitos de rendimiento, latencia concurrente, memoria, almacenamiento del índice y ventana de construcción.</p>
<h3 id="For-a-full-precision-reference-start-with-HNSW" class="common-anchor-header">Para una referencia de precisión completa, comienza con HNSW</h3><p>Usa HNSW con FP32 para establecer el recall y la latencia antes de la cuantización, barriendo ef con M y efConstruction fijos. Esto te da una referencia para decidir si una configuración cuantizada ahorra suficientes recursos para justificar su pérdida de recall o el trabajo adicional de refinamiento.</p>
<p>Si la memoria lo permite y el requisito de recall es exigente, conserva esa referencia en la comparación final. Una configuración cuantizada con refinamiento que supera un punto de recall de FP32 puede estar realizando más trabajo de recuperación y reordenamiento de candidatos; compara también el rendimiento de servicio resultante.</p>
<h3 id="For-balanced-recall-and-resource-usage-evaluate-SQ8-first" class="common-anchor-header">Para un equilibrio entre recall y uso de recursos, evalúa SQ8 primero</h3><p>SQ8 sin refinamiento es un primer candidato de compresión útil según este punto de referencia. Si cumple con el recall requerido, sus ahorros de memoria y tiempo de construcción pueden hacer que la configuración sea sencilla de adoptar. Si el recall no alcanza, compara una búsqueda más amplia con refinamiento antes de elegir una codificación más compleja.</p>
<p>Las siguientes configuraciones medidas se sitúan cerca de 0.98 Recall@100 con ef=256. Abarcan diferentes niveles de recall y series de medición, por lo que esta es una comparación en torno a un objetivo, no un punto de referencia de recall igual.</p>
<table>
<thead>
<tr><th><strong>Configuración</strong></th><th><strong>refine_k</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS máximo</strong></th><th><strong>Memoria</strong><br><strong>(MB)</strong></th><th><strong>Artefactos</strong><br><strong>(MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW FP32</td><td>—</td><td>0.9807</td><td>614.8</td><td>3,217</td><td>3,071</td></tr>
<tr><td>SQ8</td><td>—</td><td>0.9761</td><td>793.1</td><td>1,006</td><td>874</td></tr>
<tr><td>SQ8 + FP32</td><td>1</td><td>0.9807</td><td>768.6</td><td>3,975</td><td>3,804</td></tr>
<tr><td>SQ6 + SQ8</td><td>4</td><td>0.9818</td><td>661.9</td><td>1,555</td><td>1,423</td></tr>
<tr><td>PQ + FP32</td><td>8</td><td>0.9848</td><td>553.3</td><td>3,422</td><td>3,166</td></tr>
<tr><td>PRQ + FP32</td><td>2</td><td>0.9779</td><td>533.1</td><td>3,508</td><td>3,266</td></tr>
</tbody>
</table>
<p>Tabla 8. Configuraciones medidas en torno a 0.98 Recall@100 con ef=256. Los tamaños de memoria y artefactos están en MB; los valores de QPS provienen de la serie de mediciones correspondiente.</p>
<p>Si <strong>0.9761 es suficiente</strong>, SQ8 sin refinamiento ofreció ahorros sustanciales y un mayor rendimiento máximo que la referencia FP32. Para un <strong>mínimo estricto de 0.98</strong>, esa fila y PRQ con refine_k=2 no califican. SQ6 con refinamiento SQ8 es otro candidato: alcanzó 0.9818 usando sustancialmente menos memoria que las configuraciones que conservan datos de refinamiento FP32.</p>
<p>También incluye <strong>SQ8 sin refinamiento con ef=512</strong>, que alcanzó 0.9844 en el barrido anterior. El ef=256 fijo de la tabla no implica que el refinamiento sea necesario para superar 0.98. Compara la búsqueda más amplia y el refinamiento con el recall y la latencia concurrente requeridos.</p>
<h3 id="For-tighter-memory-limits-test-the-cost-of-more-compression" class="common-anchor-header">Para límites de memoria más estrictos, prueba el costo de más compresión</h3><p>SQ6, SQ4U, PQ y PRQ ofrecen opciones adicionales para reducir la representación base. Elige candidatos según el recall que puedas aceptar y luego mide si se necesita una búsqueda más amplia o refinamiento. Incluye los datos de refinamiento retenidos en el presupuesto de memoria y almacenamiento.</p>
<p>Para una etapa de recuperación que alimenta un reordenador posterior, prueba la cobertura de candidatos con el tamaño de lista corta que realmente se pasa a ese modelo y evalúa el pipeline completo. Estos resultados de Recall@100 no establecen qué tan bien funcionará una lista corta mucho más grande. Un modelo posterior puede reordenar los candidatos recuperados, pero no puede recuperar un elemento relevante omitido por la recuperación.</p>
<h3 id="For-frequent-rebuilds-include-construction-cost-in-the-decision" class="common-anchor-header">Para reconstrucciones frecuentes, incluye el costo de construcción en la decisión</h3><p>Si las reconstrucciones del índice son frecuentes, el costo fuera de línea de una configuración puede descartarla incluso cuando el rendimiento de las consultas es aceptable. La construcción de PRQ probada tomó aproximadamente 89.6 minutos sin refinamiento, en comparación con segundos o pocos minutos para las configuraciones SQ y PQ en este entorno. Incluye los presupuestos de SQ y PQ alternativos en la comparación y verifica que cualquier configuración de PRQ se ajuste a la ventana de construcción real.</p>
<p>Una vez que tengas una lista corta, ajusta ef, refine_type y refine_k según el recall requerido. Para PQ y PRQ, prueba también los parámetros de codificación en lugar de tratar los valores de este punto de referencia como valores predeterminados. Registra el QPS con su concurrencia y los P95/P99 correspondientes, luego verifica la memoria, los artefactos del índice y el tiempo de construcción en el entorno objetivo.</p>
<p>Las variantes de HNSW te ofrecen diferentes formas de equilibrar la precisión de los vectores y el costo de búsqueda. Selecciona la configuración cuya ruta de recuperación completa cumpla con los requisitos de calidad y recursos de la carga de trabajo, usando estos resultados para elegir los experimentos que vale la pena ejecutar primero.</p>
<h3 id="Experiment-code-and-reference-documentation" class="common-anchor-header">Código del experimento y documentación de referencia</h3><ul>
<li><p>Scripts y resultados del experimento: <a href="https://github.com/JackLCL/milvus-hnsw-quantization-cohere-1m-experiments">milvus-hnsw-quantization-cohere-1m-experiments</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw.md">HNSW</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-sq.md">HNSW_SQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-pq.md">HNSW_PQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-prq.md">HNSW_PRQ</a></p></li>
</ul>
