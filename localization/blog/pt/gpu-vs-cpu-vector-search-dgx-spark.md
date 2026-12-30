---
id: gpu-vs-cpu-vector-search-dgx-spark.md
title: >-
  Uma GPU é Sempre Mais Rápida que uma CPU para Busca Vetorial? Um Benchmark do
  Milvus no DGX Spark
author: Jack Li
date: 2026-12-16T00:00:00.000Z
cover: assets.zilliz.com/search_cover_e2e386c16f.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU vector search, GPU vector search, CAGRA vs HNSW, Milvus GPU index,
  DGX Spark
meta_title: |
  GPU vs CPU Vector Search: Milvus Benchmark on DGX Spark
desc: >-
  Fizemos benchmark de 4 índices Milvus no DGX Spark. O HNSW em CPU venceu em
  latência de consulta única; a força bruta em GPU liderou na busca exata e em
  lotes. Veja o que testar primeiro.
origin: 'https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md'
---
<p>Se o seu <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">pipeline de RAG</a> já executa embeddings e inferência de LLM em uma GPU, a busca vetorial também deve rodar lá?</p>
<p>Dizer sim parece natural, e muitos usuários do Milvus tentam fazer isso. Alguns então se surpreendem: eles mudam para um índice de GPU, continuam enviando uma consulta por vez, e a busca não fica mais rápida, às vezes até mais lenta. Ouvimos uma versão dessa pergunta com frequência na <a href="https://milvus.io/community">comunidade do Milvus</a>: “Já pagamos pela GPU. Um índice de GPU também buscará mais rápido do que um índice de CPU?”</p>
<p>Para responder, executamos benchmarks de quatro índices do Milvus em um <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> com 1 milhão de vetores de 768 dimensões, enviando um vetor de consulta por requisição ou 256 de uma vez. A resposta depende de como suas consultas chegam e de qual índice você usa.</p>
<p>Veja o que testaríamos primeiro para cada carga de trabalho (NQ é o número de vetores de consulta em uma requisição):</p>
<ul>
<li><p><strong>Uma consulta por requisição, resultados aproximados aceitáveis: comece com <a href="https://milvus.io/docs/hnsw.md">HNSW de CPU</a>.</strong> Ele e o <a href="https://milvus.io/docs/gpu-cagra.md">CAGRA de GPU</a> ambos alcançaram cerca de 99,3% de recall, e o HNSW de CPU teve média de 6,6 ms por requisição contra 7,9 ms do CAGRA de GPU.</p></li>
<li><p><strong>Uma consulta por requisição, resultados exatos necessários: comece com <a href="https://milvus.io/docs/gpu-brute-force.md">força bruta de GPU</a> se você tiver uma GPU.</strong> Tanto ela quanto o <a href="https://milvus.io/docs/flat.md">FLAT de CPU</a> retornam o top K exato. A força bruta de GPU teve média de 57,5 ms por requisição contra 102,5 ms do FLAT de CPU.</p></li>
<li><p><strong>Lotes grandes prontos para envio em conjunto (NQ = 256): comece com a força bruta de GPU.</strong> Ela retornou resultados exatos a cerca de 4.495 vetores de consulta por segundo, o maior throughput dos quatro índices. Se resultados aproximados forem suficientes, compare o CAGRA de GPU, que alcançou cerca de 1.748 por segundo.</p></li>
</ul>
<p>Isso levanta uma questão. Com uma consulta por requisição, por que a CPU foi mais rápida com um índice de grafo, enquanto a GPU foi mais rápida com uma varredura completa? Para explicar, precisamos observar quais vetores cada índice compara e quais dessas comparações podem ser executadas ao mesmo tempo. Vamos começar pelos princípios e, em seguida, percorrer o benchmark por trás dessas três conclusões.</p>
<p>Já migrou para um índice de GPU e não viu ganho de velocidade? Pule para <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU"><strong>O que verificar se um índice de GPU não é mais rápido que a CPU</strong></a>.</p>
<h2 id="Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="common-anchor-header">Por que a CPU às vezes é mais rápida do que a GPU na busca vetorial<button data-href="#Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="How-FLAT-IVF-and-graph-indexes-decide-the-work" class="common-anchor-header">Como os índices FLAT, IVF e de grafo determinam o trabalho</h3><p>A <a href="https://zilliz.com/learn/vector-similarity-search">busca vetorial</a> encontra os K vetores mais semelhantes a um vetor de consulta, conhecidos como resultados top-K. O índice decide quais vetores comparar e como; a CPU ou a GPU executa as comparações.</p>
<p>FLAT é a busca de força bruta. Ela compara o vetor de consulta com todos os vetores da coleção e, em seguida, mantém os K mais próximos.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_163eed2f84.png" alt="Figura 1: FLAT compara o vetor de consulta com todos os vetores e mantém os K mais próximos" class="doc-image" id="figure-1:-flat-compares-the-query-vector-with-every-vector,-then-keeps-the-k-closest">
    <span>Figura 1: FLAT compara o vetor de consulta com todos os vetores e mantém os K mais próximos</span>
  </span>
</p>
<p>Vamos ampliar uma única comparação, entre q e A. Uma distância é calculada dimensão por dimensão e depois somada, portanto até uma única comparação se divide em trabalho que pode ser executado em paralelo.</p>
<p>Comparar com toda a coleção pode significar muita computação. Um <a href="https://milvus.io/docs/ivf-flat.md">índice IVF</a> reduz isso agrupando vetores semelhantes em clusters antecipadamente. Uma consulta normalmente pesquisa apenas os poucos clusters mais próximos, e as comparações dentro deles ainda podem ser executadas em paralelo.</p>
<p>Índices de grafo, incluindo HNSW (<a href="https://arxiv.org/abs/1603.09320">Malkov e Yashunin, 2018</a>) e CAGRA (<a href="https://arxiv.org/abs/2308.15136">Ootomo et al., 2024</a>), buscam seguindo conexões passo a passo. Cada rodada compara um conjunto de vetores candidatos que provavelmente estão próximos da consulta e depois decide para onde ir em seguida. As comparações dentro de uma rodada podem acontecer ao mesmo tempo, mas quais vetores a próxima rodada visita depende dos resultados da rodada atual.</p>
<p>Portanto, o índice determina tanto quais vetores são verificados quanto quanto desse trabalho pode ser executado de uma só vez.</p>
<h3 id="What-CPUs-and-GPUs-are-each-good-at" class="common-anchor-header">No que CPUs e GPUs são boas individualmente</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_102011a14e.png" alt="Figura 2: Como uma CPU e uma GPU processam o mesmo conjunto de comparações de vetores" class="doc-image" id="figure-2:-how-a-cpu-and-a-gpu-handle-the-same-set-of-vector-comparisons">
    <span>Figura 2: Como uma CPU e uma GPU processam o mesmo conjunto de comparações de vetores</span>
  </span>
</p><p>Os núcleos de uso geral de uma CPU lidam com trabalhos que envolvem decisões, como escolher quais vetores visitar em seguida em uma busca em grafo com base nos resultados da rodada anterior. Uma GPU executa o mesmo tipo de operação em muitas unidades de computação ao mesmo tempo, como calcular distâncias para um lote de vetores.</p>
<p>É por isso que o hardware, sozinho, não resolve a questão. O HNSW em uma CPU visita apenas parte da coleção, então pode superar uma GPU que examina todos os vetores. <strong>O índice determina quanto trabalho existe; o processador determina como esse trabalho é feito.</strong></p>
<h3 id="How-batching-gives-the-GPU-more-parallel-work" class="common-anchor-header">Como o agrupamento em lote dá mais trabalho paralelo à GPU</h3><p>Até agora, analisamos um vetor de consulta por vez. Esse é o padrão em Q&amp;A de base de conhecimento: um usuário faz uma pergunta e o sistema executa uma busca. Outras cargas de trabalho já têm um lote de vetores em mãos, como gerar recomendações para um grupo de usuários durante a noite. Esses vetores podem ir para o Milvus juntos em <a href="https://milvus.io/docs/single-vector-search.md">uma única solicitação de busca</a>. NQ é simplesmente o número de vetores que você passa em <code translate="no">data</code>:</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

client = MilvusClient(uri=<span class="hljs-string">"http://localhost:19530"</span>)

<span class="hljs-comment"># NQ = 1: one query vector per request</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=[query_vector], limit=<span class="hljs-number">100</span>)

<span class="hljs-comment"># NQ = 256: 256 query vectors in one request, each with its own top 100</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=query_vectors[:<span class="hljs-number">256</span>], limit=<span class="hljs-number">100</span>)
<button class="copy-code-btn"></button></code></pre>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3_f4e4116ac2.png" alt="Figure 3: With NQ = 4, comparisons can also run in parallel across queries. NQ is the number of query vectors in one request." class="doc-image" id="figure-3:-with-nq-=-4,-comparisons-can-also-run-in-parallel-across-queries.-nq-is-the-number-of-query-vectors-in-one-request.">
    <span>Figura 3: Com NQ = 4, as comparações também podem ser executadas em paralelo entre consultas. NQ é o número de vetores de consulta em uma solicitação.</span>
  </span>
</p>
<p>Em uma solicitação em lote, cada consulta ainda encontra seu próprio top K, mas a segunda consulta não precisa esperar a primeira terminar. A solicitação agora contém muito mais cálculos de distância que podem ser executados ao mesmo tempo.</p>
<p>CPUs e GPUs podem usar esse paralelismo extra, mas uma GPU tem muito mais unidades de computação. Quando uma única consulta não consegue mantê-las ocupadas, outras consultas no lote conseguem. Isso sugere uma hipótese: alternar de consultas únicas para lotes deve aumentar mais a taxa de transferência da GPU do que a da CPU.</p>
<p>O agrupamento em lote também distribui o custo de inicialização e agendamento de cada solicitação entre muitas consultas. O problema: se as consultas chegam uma a uma, esperar as seguintes para preencher um lote faz com que os primeiros usuários esperem mais tempo.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">Como Executamos o Benchmark<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Index-pairs-and-recall-targets" class="common-anchor-header">Pares de índices e metas de recall</h3><table>
<thead>
<tr><th>Tipo de busca</th><th>Índice de CPU</th><th>Índice de GPU</th><th>Meta de recall</th></tr>
</thead>
<tbody>
<tr><td>Exato (varredura completa)</td><td>FLAT</td><td>GPU_BRUTE_FORCE</td><td>100%</td></tr>
<tr><td>Aproximado (grafo)</td><td>HNSW</td><td>GPU_CAGRA</td><td>Acima de 99%</td></tr>
</tbody>
</table>
<p>Ambos os índices exatos comparam todos os vetores da coleção. Ambos os índices aproximados buscam em um grafo, embora HNSW e CAGRA usem algoritmos diferentes; por isso, exigimos que ambos excedessem 99% de recall antes de comparar a velocidade. Cada índice foi executado com dois tamanhos de lote, NQ = 1 e NQ = 256, com os mesmos parâmetros de índice nos dois tamanhos e concorrência de 4.</p>
<h3 id="Test-environment" class="common-anchor-header">Ambiente de teste</h3><table>
<thead>
<tr><th>Item</th><th>Configuração</th></tr>
</thead>
<tbody>
<tr><td>Hardware</td><td>NVIDIA DGX Spark (GB10): CPU Arm de 20 núcleos, 128 GB de memória unificada</td></tr>
<tr><td>Software</td><td>Milvus 3.0.5-gpu, PyMilvus 2.6.17</td></tr>
<tr><td>Dados</td><td>1M de vetores indexados, 1.000 vetores de consulta; embeddings Cohere, Float32 de 768 dimensões</td></tr>
<tr><td>Distância</td><td><a href="https://milvus.io/docs/metric.md">distância L2</a>, com todos os vetores normalizados</td></tr>
<tr><td>Pesquisa</td><td>Top K = 100, sem filtro, apenas IDs</td></tr>
<tr><td>Requisições</td><td>NQ = 1 ou 256, concorrência = 4</td></tr>
<tr><td>Limites de recursos</td><td>cota de 12 CPUs, 32 GiB de memória do contêiner, pool de memória GPU de 16 GiB do Milvus</td></tr>
</tbody>
</table>
<p>A cota de CPU limita o tempo de CPU ao equivalente a 12 núcleos totalmente carregados; o sistema operacional decide quais núcleos fazem o trabalho. A CPU e a GPU do DGX Spark compartilham memória física, e o limite do pool de memória da GPU é definido na <a href="https://milvus.io/docs/configure_gpu.md">configuração de GPU do Milvus</a>.</p>
<h3 id="How-we-measured" class="common-anchor-header">Como medimos</h3><ul>
<li><p><strong>Execuções.</strong> Cada configuração foi aquecida primeiro e, em seguida, executou três rodadas cronometradas. Cada rodada durou pelo menos 60 segundos e completou pelo menos 30 requisições bem-sucedidas, percorrendo o mesmo conjunto de vetores de consulta.</p></li>
<li><p><strong>Recall@100.</strong> Medido separadamente das execuções cronometradas: para cada um dos 1.000 vetores de consulta, contamos quantos de seus 100 principais resultados exatos retornaram e calculamos a média.</p></li>
<li><p><strong>Vazão (QPS).</strong> Vetores de consulta processados por segundo. Um lote completo de 256 conta como 256.</p></li>
<li><p><strong>Latência.</strong> Tempo desde o cliente chamando a API de busca até receber e processar o resultado completo, com o cliente na mesma máquina. Em NQ = 256, este é o tempo para o lote inteiro.</p></li>
</ul>
<p>Todos os quatro índices usaram os mesmos dados, limites de recursos e programa cliente.</p>
<h2 id="Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="common-anchor-header">Resultados do Benchmark: Vazão e Latência CPU vs. GPU<button data-href="#Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>As Figuras 4 e 5 mostram a vazão média das três rodadas. As barras de erro marcam a rodada mais baixa e a mais alta.</p>
<h3 id="Exact-search-GPU-brute-force-is-faster-at-both-batch-sizes" class="common-anchor-header">Busca exata: força bruta na GPU é mais rápida em ambos os tamanhos de lote</h3><p>A CPU FLAT e a força bruta na GPU retornaram exatamente os 100 principais resultados para todos os 1.000 vetores de consulta, com 100% de recall.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/4_7e7a9466f5.png" alt="Figure 4: Query vectors per second, CPU FLAT vs. GPU brute force, at NQ = 1 and NQ = 256" class="doc-image" id="figure-4:-query-vectors-per-second,-cpu-flat-vs.-gpu-brute-force,-at-nq-=-1-and-nq-=-256">
    <span>Figura 4: Vetores de consulta por segundo, CPU FLAT vs. força bruta na GPU, em NQ = 1 e NQ = 256</span>
  </span>
</p>
<p>A força bruta na GPU já era mais rápida com consultas únicas (69,4 vs. 39,0 QPS), e a diferença aumentou bastante com lotes (4.495,1 vs. 66,0 QPS). Em NQ = 256, os logs de execução mostram a CPU FLAT usando quase toda a cota de CPU do contêiner, e a limitação de CPU foi acionada durante o teste.</p>
<h3 id="Graph-search-CPU-HNSW-wins-single-queries-GPU-CAGRA-wins-batches" class="common-anchor-header">Busca em grafo: HNSW na CPU vence em consultas únicas, CAGRA na GPU vence em lotes</h3><p>O HNSW na CPU atingiu 99,255% de recall em ambos os tamanhos de lote, e o CAGRA na GPU cerca de 99,28%. Com recall tão próximo, comparar suas vazões é justo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/5_8fad28653b.png" alt="Figure 5: Query vectors per second, CPU HNSW vs. GPU CAGRA, at NQ = 1 and NQ = 256" class="doc-image" id="figure-5:-query-vectors-per-second,-cpu-hnsw-vs.-gpu-cagra,-at-nq-=-1-and-nq-=-256">
    <span>Figura 5: Vetores de consulta por segundo, HNSW na CPU vs. CAGRA na GPU, em NQ = 1 e NQ = 256</span>
  </span>
</p>
<p>O HNSW na CPU foi mais rápido com consultas únicas (598,4 vs. 499,1 QPS), e o CAGRA na GPU foi mais rápido com lotes de 256 (1.748,2 vs. 905,8 QPS). Ainda assim, em NQ = 256, a força bruta na GPU processou cerca de 4.495 vetores de consulta por segundo, bem acima dos 1.748 do CAGRA na GPU.</p>
<h3 id="Request-latency-how-long-each-request-takes" class="common-anchor-header">Latência de requisição: quanto tempo cada requisição leva</h3><p>O uso de lotes aumenta a vazão. Mas, para um usuário esperando pelos resultados, quanto tempo leva uma requisição?</p>
<p><strong>Latência média de requisição (ms), calculada como média das três rodadas</strong></p>
<table>
<thead>
<tr><th>Índice</th><th>NQ = 1</th><th>NQ = 256 (lote inteiro)</th></tr>
</thead>
<tbody>
<tr><td>CPU FLAT</td><td>102.5</td><td>15,256.6</td></tr>
<tr><td>Força bruta na GPU</td><td>57.5</td><td>227.3</td></tr>
<tr><td>CPU HNSW</td><td>6.6</td><td>1,130.3</td></tr>
<tr><td>GPU CAGRA</td><td>7.9</td><td>584.6</td></tr>
</tbody>
</table>
<p>Se um serviço online precisar primeiro coletar as requisições em um lote, os usuários também esperam o lote encher, além desses tempos.</p>
<h2 id="What-the-Results-Mean" class="common-anchor-header">O que os Resultados Significam<button data-href="#What-the-Results-Mean" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>De NQ = 1 para NQ = 256, a vazão da GPU aumentou mais do que a da CPU em ambos os pares, como a hipótese previa.</p>
<p>Consultas únicas dependem do índice. Mesmo com um único vetor de consulta, uma varredura completa faz um milhão de comparações de vetores, trabalho paralelo suficiente para a GPU valer a pena. Com um índice de grafo, cada rodada entrega à GPU apenas um pequeno conjunto de comparações antes do próximo passo, e o HNSW na CPU foi mais rápido para consultas únicas.</p>
<p>Neste DGX Spark, o contêiner do Milvus pôde usar tempo de CPU equivalente a 12 núcleos totalmente carregados. Dentro desse orçamento, a força bruta na GPU entregou cerca de 68.1× a vazão da CPU FLAT em NQ = 256.</p><p>Por que a busca por força bruta superou a CAGRA na mesma GPU quando as consultas foram processadas em lote? A força bruta repete o mesmo cálculo de distância várias vezes. Quando um bloco de vetores do conjunto de dados é carregado, todas as consultas do lote podem usá-lo. A CAGRA calcula menos distâncias, mas a cada etapa lê vetores vizinhos do grafo e depois filtra os próximos candidatos. Neste teste com 1 milhão de vetores, essa sobrecarga superou a economia de calcular menos distâncias. O trabalho da força bruta cresce com o tamanho da coleção, portanto não presuma o mesmo resultado em escalas muito maiores.</p>
<p>Uma observação sobre o escopo: estes são tempos de requisição ponta a ponta do Milvus com concorrência 4 em um GB10 de classe desktop. Em GPUs em nuvem (NVIDIA T4 e A10G), <a href="https://zilliz.com/blog/Milvus-introduces-GPU-index-CAGRA">testes anteriores do Milvus</a> descobriram que a CAGRA saía na frente mesmo com tamanho de lote 1, portanto teste no seu próprio hardware e tráfego.</p>
<h2 id="How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="common-anchor-header">Como Escolher Entre Índices de CPU e GPU no Milvus<button data-href="#How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Match-the-index-to-your-query-pattern" class="common-anchor-header">Combine o índice ao seu padrão de consulta</h3><p>Para consultas individuais, comece com uma pergunta: se um dos 10 vetores mais próximos sumir dos resultados, sua aplicação aceita isso? Se não, você precisa de busca exata.</p>
<ol>
<li><p><strong>Consultas individuais, resultados aproximados aceitáveis.</strong> Exemplo: Q&amp;A de base de conhecimento, em que cada pergunta do usuário aciona uma busca. Comece com HNSW de CPU e verifique se ele retorna documentos relevantes em quantidade suficiente e a tempo no pico de tráfego. Isso também deixa a GPU livre para embeddings e inferência de LLM.</p></li>
<li><p><strong>Consultas individuais, resultados exatos obrigatórios.</strong> Exemplo: encontrar as 10 imagens mais próximas de uma consulta pela distância vetorial, sem que nenhuma falte. Se você tiver uma GPU, comece com a força bruta em GPU e use CPU FLAT como base.</p></li>
<li><p><strong>Grandes lotes de consultas.</strong> Exemplo: gerar candidatos de recomendação durante a noite, com todos os vetores de consulta prontos. Comece com força bruta em GPU. Neste teste com 1 milhão de vetores, ela retornou resultados exatos com o maior throughput dos quatro índices. Se resultados aproximados forem aceitáveis, compare com GPU CAGRA.</p></li>
</ol>
<table>
<thead>
<tr><th>Padrão de consulta</th><th>Índice a testar primeiro</th></tr>
</thead>
<tbody>
<tr><td>Consultas individuais, aproximação aceitável</td><td>CPU HNSW</td></tr>
<tr><td>Consultas individuais, exato obrigatório</td><td>Força bruta em GPU (base: CPU FLAT)</td></tr>
<tr><td>Lotes grandes</td><td>Força bruta em GPU (se resultados aproximados forem aceitáveis, teste também GPU CAGRA)</td></tr>
</tbody>
</table>
<h3 id="Size-memory-and-GPU-memory" class="common-anchor-header">Dimensione a memória e a memória da GPU</h3><p>Comece pelos vetores brutos. Um milhão de vetores Float32 de 768 dimensões, com 4 bytes por dimensão, ocupam cerca de 3,07 GB. Em seguida, deixe espaço para estruturas de índice, memória temporária de consulta e o próprio Milvus; não dimensione uma máquina apenas com base nos vetores brutos. Para índices de GPU, a <a href="https://milvus.io/docs/gpu_index.md">documentação do Milvus</a> estima GPU_CAGRA em cerca de 1,8× o tamanho dos dados brutos e GPU_BRUTE_FORCE em cerca do tamanho dos dados brutos.</p>
<p>Em um DGX Spark, a CPU e a GPU compartilham a mesma memória física. Com uma GPU discreta, reserve a memória dela separadamente.</p>
<p>Se a mesma GPU também executar seu <a href="https://zilliz.com/glossary/vector-embeddings">modelo de embeddings</a> ou LLM, teste o modelo e a busca juntos, pois eles compartilham computação e memória. Se você já possui a GPU, vale a pena tentar, mas avalie pelo fato de a aplicação inteira responder mais rápido. Este benchmark não cobriu modelos e busca rodando em conjunto.</p>
<h3 id="Validate-on-your-own-workload" class="common-anchor-header">Valide na sua própria carga de trabalho</h3><p>Depois de pré-selecionar os índices e confirmar que você tem memória suficiente, teste com seus próprios dados e requisições:</p>
<ul>
<li><p><strong>Recall.</strong> Use seus vetores de consulta reais, o top K e as <a href="https://milvus.io/docs/filtered-search.md">condições de filtro</a> e verifique se os resultados atendem aos seus requisitos.</p></li>
<li><p><strong>Latência e throughput.</strong> Para consultas individuais, observe os tempos de espera e as taxas de sucesso das requisições no pico. Para trabalhos em lote, observe também o tempo total do lote e os vetores de consulta por segundo. Se o seu serviço agrupa requisições em lotes, inclua o tempo gasto para preencher um lote.</p></li>
<li><p><strong>Custo.</strong> Se CPU e GPU atenderem aos seus requisitos, compare o custo total com o tráfego esperado.</p></li>
</ul>
<h2 id="What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="common-anchor-header">O Que Verificar Se um Índice de GPU Não For Mais Rápido Que a CPU<button data-href="#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Se você migrou do HNSW para um índice de GPU e a busca com consulta única não ficou mais rápida, está vendo o mesmo padrão deste benchmark. Com um vetor de consulta por requisição e apenas algumas requisições em andamento, uma busca em grafo não consegue dar à GPU trabalho paralelo suficiente. A <a href="https://milvus.io/docs/gpu_index.md">documentação do índice de GPU do Milvus</a> diz o mesmo: um índice de GPU não reduzirá necessariamente a latência em comparação com um índice de CPU, e o pico de throughput da GPU exige alta pressão de requisições ou muitos vetores de consulta.</p>
<p>Antes de ajustar os parâmetros do índice, verifique quatro coisas:</p>
<ol>
<li><p><strong>Você pode enviar vetores de consulta em lotes?</strong> Se suas consultas estão prontas juntas, como em um job offline ou em uma execução de avaliação, envie-as em uma única chamada de <code translate="no">search</code>. Neste teste, aumentar o NQ de 1 para 256 elevou o throughput do GPU CAGRA em cerca de 3,5× e o throughput do GPU brute-force em cerca de 65×.</p></li>
<li><p><strong>Quantas requisições estão em andamento simultaneamente?</strong> Requisições concorrentes também dão mais trabalho à GPU. Mantivemos a concorrência em 4. Se seu tráfego de produção for muito maior, faça um benchmark nessa carga antes de decidir.</p></li>
<li><p><strong>Você precisa de resultados exatos?</strong> Nesse caso, a GPU pode ajudar até mesmo em consultas únicas. O GPU brute force respondeu consultas exatas únicas em 57,5 ms, contra 102,5 ms do CPU FLAT.</p></li>
<li><p><strong>Se nenhum desses casos se aplica, atenda com CPU HNSW e use a GPU em outras tarefas.</strong> Ela pode executar seu modelo de embeddings ou LLM, ou construir o índice: o Milvus pode <a href="https://milvus.io/blog/faster-index-builds-and-scalable-queries-with-gpu-cagra-in-milvus.md">construir um índice GPU_CAGRA na GPU e atender buscas na CPU</a> por meio da opção <code translate="no">adapt_for_cpu</code>. Não testamos esse modo aqui.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">Conclusão<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Executamos testes básicos de dois índices GPU do Milvus, GPU_BRUTE_FORCE e GPU_CAGRA, contra seus equivalentes de CPU em um único DGX Spark. Se a GPU leva vantagem depende de quantos vetores de consulta cada requisição carrega e do índice: a CPU HNSW atendeu consultas aproximadas únicas mais rapidamente, enquanto o GPU brute force liderou na busca exata e no throughput em lote com 1 milhão de vetores.</p>
<p>O Milvus também oferece o <a href="https://milvus.io/docs/gpu-ivf-flat.md">índice GPU_IVF_FLAT</a> e o <a href="https://milvus.io/docs/gpu-ivf-pq.md">índice GPU_IVF_PQ</a>, cada um com seus próprios trade-offs. O tamanho dos dados, o NQ, a concorrência e as metas de recall variam demais para cobrir todos os casos em um único post. Ao longo dos últimos sete anos, ajudamos muitas equipes a executar o Milvus em produção. Se você tiver uma carga de trabalho ou pergunta específica, adoraríamos ouvir de você.</p>
<h2 id="Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="common-anchor-header">Compare índices de CPU e GPU com seus próprios dados<button data-href="#Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/install_standalone-docker-compose-gpu.md">Execute a versão GPU do Milvus</a>. Como neste benchmark, ela executa tanto índices de CPU quanto de GPU, então você pode testar HNSW, FLAT, GPU_CAGRA e GPU_BRUTE_FORCE na mesma configuração com suas próprias consultas.</p></li>
<li><p>Participe da <a href="https://milvus.io/slack">comunidade do Milvus no Slack</a> para fazer perguntas e comparar notas de benchmark com outros desenvolvedores.</p></li>
<li><p><a href="https://milvus.io/office-hours">Agende uma sessão gratuita do Milvus Office Hours</a> para revisar sua carga de trabalho com nossos engenheiros.</p></li>
</ul>
