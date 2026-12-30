---
id: gpu-vs-cpu-embedding-benchmark-dgx-spark.md
title: >-
  Quanto Mais Rápida é uma GPU do que uma CPU para Embeddings? Um Benchmark DGX
  Spark
author: Jack Li
date: 2026-12-17T00:00:00.000Z
cover: assets.zilliz.com/embedding_cover_9ecd59fa56.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU embedding, embedding benchmark, dynamic batching, BF16 embedding,
  DGX Spark
meta_title: |
  GPU vs CPU for Embedding: Benchmark on DGX Spark
desc: >-
  No DGX Spark, os dados incorporados em BF16 na GPU foram 18–24× mais rápidos
  que na CPU e sustentaram 24–51× o QPS sob um orçamento de P95 de 50 ms.
origin: 'https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md'
---
<p><em>Este é o segundo post da nossa série sobre escolha de hardware para um pipeline de busca vetorial. <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">Parte 1</a> comparou índices de CPU e GPU para busca vetorial no Milvus. Este post cobre a etapa que vem antes da busca: transformar documentos, imagens e consultas de usuários em embeddings.</em></p>
<p>Se você hospeda um modelo de embedding open-source por conta própria, a questão de hardware aparece duas vezes. Durante a ingestão, você gera embeddings de milhares ou milhões de itens, e o tempo total de execução é o que importa. Durante o serviço online, cada consulta de usuário precisa ser transformada em embedding dentro de um orçamento de latência, e a questão se torna quantas requisições uma máquina consegue processar. Será que uma GPU vale a pena para cada uma dessas tarefas? E se você mudar para BF16 para ir mais rápido, a qualidade da recuperação sofre?</p>
<p>Para descobrir, executamos um modelo de texto, <a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE-base-en-v1.5</a>, e um modelo de imagem, <a href="https://huggingface.co/openai/clip-vit-base-patch32">CLIP ViT-B/32</a>, em um <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> em três configurações: CPU FP32, GPU FP32 e GPU BF16. Aqui está o que faríamos com base nos resultados:</p>
<ul>
<li><p><strong>Ingestão em massa: gere embeddings em uma GPU e ajuste o tamanho do lote.</strong> A geração de embeddings dos conjuntos de dados completos foi cerca de 7× mais rápida em GPU FP32 e 19–24× mais rápida em GPU BF16 do que em CPU FP32. O tamanho de lote mais rápido mudou com o modelo e a precisão, então maior não é automaticamente melhor.</p></li>
<li><p><strong>Serviço online com tráfego constante: use uma GPU com agregação dinâmica de lotes.</strong> Com um orçamento de latência P95 de 50 ms, a GPU BF16 atendeu 51× o número de requisições por segundo da CPU para texto e 24× para imagens. Para texto, a agregação dinâmica de lotes sozinha elevou a taxa de transferência da GPU BF16 em 7,8× em comparação com o processamento de requisições uma a uma.</p></li>
<li><p><strong>Tráfego leve: meça sua CPU primeiro.</strong> Dentro de um orçamento P95 de 50 ms, a CPU sustentou cerca de 48 requisições de texto por segundo e 26 requisições de imagem por segundo. Se o seu tráfego permanecer nessa faixa, uma CPU pode já ser suficiente.</p></li>
<li><p><strong>BF16: valide com seus próprios dados, mas espere pouca mudança.</strong> Os vetores BF16 diferem numericamente dos FP32, mas o Recall@10 do SciFact foi idêntico nas três configurações, e a precisão do Imagenette diferiu em uma imagem em 3.925.</p></li>
</ul>
<p>Já está gerando embeddings em uma GPU e não vendo muito ganho? Vá direto para <a href="https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster">O Que Verificar se a Geração de Embeddings na GPU Não Está Muito Mais Rápida</a>.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">Como Executamos o Benchmark<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Testamos duas cargas de trabalho comuns de geração de embeddings no mesmo DGX Spark:</p>
<ul>
<li><p><strong>Geração de embeddings de texto com <code translate="no">BGE-base-en-v1.5</code>.</strong> Ela produz vetores de 768 dimensões, com entradas truncadas em 512 tokens. As execuções offline geraram embeddings dos títulos e resumos de 5.183 artigos do conjunto de dados <a href="https://huggingface.co/datasets/BeIR/scifact">SciFact</a>. As execuções online usaram consultas curtas extraídas das 300 consultas de teste do SciFact.</p></li>
<li><p><strong>Geração de embeddings de imagem com <code translate="no">CLIP ViT-B/32</code>.</strong> Ela produz vetores de 512 dimensões. As execuções offline geraram embeddings das 3.925 imagens JPEG na divisão de validação do <a href="https://github.com/fastai/imagenette">Imagenette</a> (160px v2). As execuções online enviaram um JPEG comprimido por requisição, decodificado e redimensionado para a entrada de 224×224 do modelo durante o teste.</p></li>
</ul>
<p>Comparamos três configurações:</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Configuração</th><th>Executa em</th><th>Precisão</th><th>Papel na comparação</th></tr>
</thead>
<tbody>
<tr><td>CPU FP32</td><td>CPU</td><td>Ponto flutuante de 32 bits</td><td>Referência de CPU</td></tr>
<tr><td>GPU FP32</td><td>GPU</td><td>Ponto flutuante de 32 bits (TF32 desativado)</td><td>CPU vs. GPU na mesma precisão</td></tr>
<tr><td>GPU BF16</td><td>GPU</td><td>bfloat16</td><td>Ganho de velocidade com precisão menor e seu efeito na qualidade</td></tr>
</tbody>
</table>
</div>
<p>Todas as três configurações executaram uma cópia residente do modelo e usaram os mesmos 10 núcleos de CPU no lado da inferência. Aquecemos cada modelo antes da medição de tempo, desativamos o TF32 para GPU FP32 e fizemos todas as configurações retornarem vetores FP32 normalizados.</p>
<p>Testamos o BF16 separadamente porque a matemática de 16 bits é mais rápida em GPUs que a suportam, mas a menor precisão altera ligeiramente os valores dos vetores. Isso torna válido verificar se os resultados da recuperação também mudam.</p>
<p>O benchmark cobre dois cenários:</p>
<ul>
<li><p><strong>Ingestão offline.</strong> O chamador agrupa itens em lotes. Medimos a latência de item único e o tempo para gerar embeddings de um conjunto de dados completo.</p></li>
<li><p><strong>Serviço online.</strong> Cada requisição carrega um item. Testamos o servidor processando requisições uma a uma e com agregação dinâmica de lotes no lado do servidor.</p></li>
</ul>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3f959be9_d72c_49d8_ae39_445011787039_0ba1ce7391.png" alt="Figura 1: A ingestão offline envia lotes preparados pelo chamador. O serviço online recebe requisições de item único, que o servidor pode agrupar em lotes." class="doc-image" id="figure-1:-offline-ingestion-sends-batches-the-caller-prepares.-online-serving-receives-single-item-requests,-which-the-server-can-group-into-batches.">
    <span>Figura 1: A ingestão offline envia lotes preparados pelo chamador. O serviço online recebe requisições de item único, que o servidor pode agrupar em lotes.</span>
  </span>
</p>
<p>Uma nota sobre o escopo: todos os testes foram executados em um DGX Spark (GB10), cuja CPU e GPU compartilham 128 GB de memória. A referência de CPU usou 10 de seus 20 núcleos Arm, e ambos os modelos são de tamanho base. Uma CPU diferente, uma GPU diferente ou um modelo maior alterarão as proporções, portanto trate-as como um ponto de referência e não como uma constante.</p>
<h2 id="Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="common-anchor-header">Ingestão Offline: Quanto Tempo uma GPU Economiza<button data-href="#Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Single-item-latency-already-favors-the-GPU" class="common-anchor-header">A latência de item único já favorece a GPU</h3><p>Pegamos 300 amostras de texto e 300 amostras de imagem e executamos cinco rodadas por configuração, um item por vez: cada item começava somente após o anterior retornar. Reportamos a mediana (P50) e o percentil 95 (P95), que mostra a latência de cauda.</p>
<p><strong>Latência de item único, P50 / P95 (ms)</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modelo</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (texto)</td><td>66,95 / 103,32</td><td>10,45 / 13,28</td><td>3,47 / 4,75</td></tr>
<tr><td>CLIP ViT-B/32 (imagem)</td><td>16,28 / 17,14</td><td>6,65 / 7,76</td><td>3,07 / 3,64</td></tr>
</tbody>
</table>
</div>
<p>Para texto, a latência mediana caiu de cerca de 67 ms na CPU FP32 para pouco mais de 10 ms na GPU FP32 e cerca de 3,5 ms na GPU BF16. Para imagens, caiu de 16,28 ms para 6,65 ms e 3,07 ms. Mesmo um item por vez, a GPU é claramente mais rápida.</p>
<p>Porém, trabalhos reais de ingestão não executam um item por vez. Eles agrupam itens em lotes, que é onde o paralelismo da GPU tem mais espaço para compensar.</p>
<h3 id="Full-dataset-runtime" class="common-anchor-header">Tempo de execução do conjunto de dados completo</h3><p>O tamanho do lote é o número de itens que o modelo processa em uma única chamada de inferência. Um lote pequeno demais deixa o processamento ocioso. Um lote grande demais encontra limites como memória da GPU, comprimento da entrada e a velocidade com que o pré-processamento consegue alimentar o modelo. Por isso, testamos tamanhos de lote de 1, 8, 32 e 64. Cada configuração processou o conjunto de dados completo na mesma ordem, três rodadas por tamanho de lote. Escolhemos o tamanho de lote com o menor tempo mediano de execução e depois executamos mais três rodadas com ele para confirmar. A medição de tempo inclui o lote parcial final.</p>
<p>As execuções offline usaram quatro trabalhadores persistentes de pré-processamento e uma instância de modelo. A medição de tempo das imagens começou a partir de JPEGs comprimidos na memória e cobriu decodificação, pré-processamento, inferência, transferência de dados e normalização, terminando quando todos os vetores estavam legíveis na memória da CPU. E/S de disco, carregamento do modelo, inserção de vetores e construção de índice não foram incluídos.</p>
<p><strong>Tempo para gerar embeddings do conjunto de dados completo</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modelo (tamanho do conjunto de dados)</th><th>Configuração</th><th>Menor tamanho de lote testado</th><th>Tempo do conjunto de dados completo</th><th>Speedup vs. CPU</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (5.183 itens)</td><td>CPU FP32</td><td>1</td><td>370,76 s</td><td>1,00×</td></tr>
<tr><td>BGE-base-en-v1.5 (5.183 itens)</td><td>GPU FP32</td><td>8</td><td>51,33 s</td><td>7,22×</td></tr>
<tr><td>BGE-base-en-v1.5 (5.183 itens)</td><td>GPU BF16</td><td>8</td><td>15,68 s</td><td>23,64×</td></tr>
<tr><td>CLIP ViT-B/32 (3.925 imagens)</td><td>CPU FP32</td><td>64</td><td>36,62 s</td><td>1,00×</td></tr>
<tr><td>CLIP ViT-B/32 (3.925 imagens)</td><td>GPU FP32</td><td>64</td><td>5,35 s</td><td>6,85×</td></tr>
<tr><td>CLIP ViT-B/32 (3.925 imagens)</td><td>GPU BF16</td><td>32</td><td>1,96 s</td><td>18,65×</td></tr>
</tbody>
</table>
</div>
<p>Para 5.183 itens de texto, a GPU FP32 reduziu o tempo total de 370,76 s para 51,33 s (7,22×), e a GPU BF16 reduziu para 15,68 s (23,64×). Para 3.925 imagens, a GPU FP32 reduziu de 36,62 s para 5,35 s (6,85×), e a GPU BF16 para 1,96 s (18,65×), ou aproximadamente 2.000 imagens por segundo.</p>
<h3 id="Why-a-bigger-batch-isnt-always-faster" class="common-anchor-header">Por que um lote maior nem sempre é mais rápido</h3><p>O melhor tamanho de lote variou conforme o modelo e a configuração:</p>
<ul>
<li><p>No <code translate="no">CLIP ViT-B/32</code> com GPU BF16, ir do tamanho de lote 8 para 32 reduziu o tempo total de 2,57 s para 1,99 s, mas ir para 64 o aumentou levemente, para 2,02 s.</p></li>
<li><p>No <code translate="no">BGE-base-en-v1.5</code> com GPU BF16, os tamanhos de lote 8 e 64 terminaram em quase o mesmo tempo: 15,81 s e 15,82 s.</p></li>
<li><p>No <code translate="no">BGE-base-en-v1.5</code> com CPU FP32, o tamanho de lote 1 foi a configuração mais rápida que testamos.</p></li>
</ul>
<p>Não existe um único melhor tamanho de lote entre modelos, comprimentos de entrada, hardwares e pipelines. Teste alguns tamanhos com suas próprias entradas antes de definir uma configuração de ingestão.</p>
<h2 id="Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="common-anchor-header">Serviço Online: Quantas Requisições Cabem em um Orçamento de Latência<button data-href="#Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>O tráfego online funciona de forma diferente da ingestão. O chamador não pode preparar lotes; os usuários enviam requisições de forma independente, um item cada, e novas requisições geralmente chegam enquanto as anteriores ainda estão em execução ou esperando em uma fila.</p>
<p>QPS alto só é útil se as requisições terminarem a tempo. Um servidor pode exibir um número grande de QPS enquanto as requisições esperam em uma fila longa, o que não ajuda uma aplicação em tempo real. O que importa é a maior taxa de transferência que o servidor consegue sustentar dentro de um orçamento de latência, por isso acompanhamos duas métricas juntas:</p>
<ul>
<li><p><strong>Latência P95:</strong> 95% das requisições terminam dentro desse tempo.</p></li>
<li><p><strong>QPS:</strong> requisições concluídas com sucesso por segundo.</p></li>
</ul>
<p>Definimos dois orçamentos P95 para o serviço de embeddings: 50 ms e 100 ms. A medição de tempo foi do momento em que o cliente enviou uma requisição até o recebimento do vetor completo, incluindo enfileiramento, pré-processamento, inferência e a resposta. Cliente e servidor executaram na mesma máquina, comunicando-se via TCP loopback, e cada um tinha seu próprio conjunto de 10 núcleos de CPU.</p>
<p>Esses orçamentos cobrem apenas o serviço de embeddings. Uma requisição RAG completa também precisa de tempo para a rede, a busca vetorial e a geração por LLM.</p>
<h3 id="Finding-the-load-range-with-fixed-concurrency" class="common-anchor-header">Encontrando a faixa de carga com concorrência fixa</h3><p>Antes de medir a taxa de transferência, encontramos a faixa de trabalho de cada configuração com testes de concorrência fixa. A concorrência fixa mantém um número definido de requisições em andamento: assim que uma termina, o cliente envia outra. Aumentamos esse número passo a passo, executamos cada nível por 60 segundos e o repetimos três vezes. Na CPU FP32, por exemplo, o orçamento P95 de 50 ms se manteve com até 3 requisições concorrentes para texto e 2 para imagens. A 100 ms, os níveis mais altos que testamos e que ainda cumpriram o orçamento foram 8 e 6.</p>
<h3 id="Sustained-throughput-under-a-latency-budget" class="common-anchor-header">Taxa de transferência sustentada sob um orçamento de latência</h3><p>Em seguida, simulamos chegadas independentes. O cliente enviou requisições em intervalos aleatórios, independentemente de as requisições anteriores terem retornado. Cada taxa de envio foi executada por cinco minutos, repetida três vezes com sementes aleatórias diferentes. Uma taxa só foi considerada sustentável se atendeu a todas as quatro condições:</p>
<ol>
<li><p>Todas as três rodadas permaneceram dentro do orçamento P95.</p></li>
<li><p>Falhas e timeouts permaneceram em ou abaixo de 0,1% em cada rodada.</p></li>
<li><p>O servidor acompanhou a taxa de envio do cliente.</p></li>
<li><p>A fila não continuou crescendo.</p></li>
</ol>
<p>Para cada configuração, testamos tanto o processamento um a um quanto a agregação dinâmica de lotes, e então reportamos o QPS sustentável mais alto, usando a mediana das três rodadas. Cada requisição carrega uma entrada, então o QPS aqui equivale a vetores produzidos por segundo.</p>
<p><strong>Maior QPS sustentável dentro do orçamento P95</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modelo</th><th>Orçamento P95</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (texto)</td><td>50 ms</td><td>48,08</td><td>813,62</td><td>2.467,15</td></tr>
<tr><td>BGE-base-en-v1.5 (texto)</td><td>100 ms</td><td>75,90</td><td>842,60</td><td>2.488,39</td></tr>
<tr><td>CLIP ViT-B/32 (imagem)</td><td>50 ms</td><td>26,29</td><td>347,34</td><td>626,45</td></tr>
<tr><td>CLIP ViT-B/32 (imagem)</td><td>100 ms</td><td>50,21</td><td>399,41</td><td>647,14</td></tr>
</tbody>
</table>
</div><p>Com um orçamento de 50 ms, a GPU FP32 atendeu 16,92× o QPS da CPU para texto e 13,21× para imagens. A GPU BF16 atendeu 51,31× para texto e 23,83× para imagens. Dobrar o orçamento para 100 ms elevou a taxa de transferência de texto da CPU de 48 para 76 QPS, mas mal moveu a GPU BF16, de 2.467 para 2.488.</p>
<p>O poder computacional da GPU é apenas parte da história. A forma como o servidor agenda as solicitações recebidas também fez uma grande diferença.</p>
<h3 id="Dynamic-batching-how-a-GPU-keeps-up-with-one-at-a-time-requests" class="common-anchor-header">Batching dinâmico: como uma GPU acompanha solicitações uma de cada vez</h3><p>GPUs funcionam melhor com lotes, mas clientes online enviam um item por solicitação. Se o servidor processar cada solicitação assim que ela chega, a maior parte da capacidade paralela da GPU fica ociosa. O batching dinâmico é a solução comum. O servidor mantém as solicitações recebidas em uma fila por uma janela muito curta, agrupa tudo o que chegou em um lote, executa a inferência uma vez e envia cada resultado de volta para quem o solicitou.</p>
<p>Para <code translate="no">BGE-base-en-v1.5</code> em GPU BF16 com orçamento de 50 ms, processar solicitações uma a uma atingiu no máximo 316.62 QPS. Com batching dinâmico (espera máxima de 3 ms e tamanho máximo de lote de 16), a taxa de transferência sustentada subiu para 2,467.15 QPS, 7,8× maior. A pior latência P95 nas três rodadas foi de 36.94 ms, dentro do orçamento de 50 ms. O batching dinâmico é uma das principais razões pelas quais a GPU ficou tão à frente online.</p>
<p>Isso não ajuda em todos os casos. Esperar para preencher um lote usa parte do orçamento de latência. Se as solicitações chegarem de forma muito esparsa, a espera pode custar mais do que o batching economiza.</p>
<h2 id="Does-BF16-Lower-Retrieval-Quality" class="common-anchor-header">O BF16 Reduz a Qualidade da Recuperação?<button data-href="#Does-BF16-Lower-Retrieval-Quality" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Embeddings mais rápidos só ajudam se a qualidade da recuperação se mantiver. Por isso, verificamos se os vetores de cada configuração tiveram desempenho diferente em uma tarefa de recuperação de texto e em uma tarefa de classificação de imagens.</p>
<h3 id="Text-retrieval-on-SciFact" class="common-anchor-header">Recuperação de texto no SciFact</h3><p>Usamos as 300 consultas de teste do SciFact. Cada configuração gerou os embeddings das consultas e dos documentos com sua própria precisão. Em seguida, as três executaram exatamente a mesma busca de produto interno na CPU em FP32, para que as configurações de índice aproximado não pudessem afetar a comparação; apenas os embeddings diferiram.</p>
<ul>
<li><p><strong>Recall@10:</strong> a proporção dos documentos relevantes de cada consulta que aparecem nos 10 primeiros resultados.</p></li>
<li><p><strong>nDCG@10:</strong> considera tanto se os documentos relevantes aparecem quanto a posição em que são classificados.</p></li>
</ul>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Métrica</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>SciFact Recall@10</td><td>0.8742</td><td>0.8742</td><td>0.8742</td></tr>
<tr><td>SciFact nDCG@10</td><td>0.7404</td><td>0.7404</td><td>0.7424</td></tr>
</tbody>
</table>
</div>
<p>O Recall@10 foi idêntico nas três configurações. O nDCG@10 não caiu com BF16; ficou ligeiramente mais alto (0.7424 vs. 0.7404), uma diferença pequena o suficiente para ser tratada como nenhuma mudança.</p>
<h3 id="Image-classification-on-Imagenette" class="common-anchor-header">Classificação de imagens no Imagenette</h3><p>Usamos as 3,925 imagens de validação do Imagenette. Os embeddings de texto para os 10 nomes de classes vieram da CPU FP32 em todos os casos. Cada configuração gerou os embeddings das imagens, e cada imagem recebeu a classe com maior similaridade. Calculamos a acurácia top-1.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Métrica</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>Acurácia top-1 no Imagenette</td><td>98.47%</td><td>98.47%</td><td>98.50%</td></tr>
<tr><td>Previsões corretas (3,925 no total)</td><td>3,865</td><td>3,865</td><td>3,866</td></tr>
</tbody>
</table>
</div>
<p>A acurácia foi essencialmente a mesma nas três configurações. O BF16 classificou mais uma imagem corretamente.</p>
<p>Os vetores BF16 de fato diferem numericamente dos vetores FP32, mas nesses modelos, conjuntos de dados e tarefas, não vimos queda nas métricas finais. Isso não significa que BF16 nunca prejudique a qualidade em outros modelos ou dados. Se a acurácia for importante para sua aplicação, compare BF16 com FP32 em seus próprios dados e em tarefas reais de recuperação.</p>
<h2 id="How-to-Choose-CPU-or-GPU-for-Embedding" class="common-anchor-header">Como Escolher CPU ou GPU para Embeddings<button data-href="#How-to-Choose-CPU-or-GPU-for-Embedding" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Carga de trabalho</th><th>Por onde começar</th></tr>
</thead>
<tbody>
<tr><td>Ingestão em massa ou backfill</td><td>GPU. Teste alguns tamanhos de lote e experimente BF16 após uma verificação de qualidade.</td></tr>
<tr><td>Serviço online com tráfego constante ou alto</td><td>GPU com batching dinâmico. Ajuste a espera máxima e o tamanho máximo do lote de acordo com sua taxa de chegada e orçamento de latência.</td></tr>
<tr><td>Serviço online com tráfego leve</td><td>Meça primeiro a capacidade da CPU sob tráfego realista. Ela pode já atender suas metas de latência e QPS.</td></tr>
<tr><td>Aplicações sensíveis à acurácia</td><td>Defina uma linha de base FP32 e depois compare BF16 em Recall@K, qualidade de ranqueamento e consultas reais, não apenas nas diferenças brutas dos vetores.</td></tr>
</tbody>
</table>
<h2 id="What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="common-anchor-header">O Que Verificar Se o Embedding na GPU Não For Muito Mais Rápido<button data-href="#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Uma reclamação comum é assim: alguém move um modelo de embedding para uma GPU, atende uma solicitação por vez e vê a utilização da GPU permanecer baixa enquanto a taxa de transferência mal melhora. Com base nesses resultados, verifique cinco coisas:</p>
<ol>
<li><p><strong>Os itens são convertidos em embeddings um de cada vez?</strong> Para ingestão, envie lotes. Para serviço online, ative o batching dinâmico. Neste teste, o batching dinâmico elevou a taxa de transferência de texto da GPU BF16 de 316.62 para 2,467.15 QPS.</p></li>
<li><p><strong>O tamanho do lote está ajustado?</strong> Muito pequeno deixa a GPU ociosa. Muito grande esbarra em limites de memória, comprimento da entrada ou pré-processamento. Teste alguns tamanhos, como fizemos com 1, 8, 32 e 64.</p></li>
<li><p><strong>O pré-processamento consegue acompanhar?</strong> A tokenização do texto e a decodificação das imagens ocorrem antes da execução do modelo, e a velocidade delas limita o quanto um lote maior ajuda. Nossas execuções offline usaram quatro workers persistentes de pré-processamento.</p></li>
<li><p><strong>Você ainda está usando FP32?</strong> A GPU BF16 terminou os conjuntos de dados completos cerca de 3× mais rápido que a GPU FP32 (15.68 s vs. 51.33 s para texto, 1.96 s vs. 5.35 s para imagens). Verifique a qualidade antes de mudar.</p></li>
<li><p><strong>O tráfego é esparso demais para formar lotes?</strong> Com poucas solicitações, o batching dinâmico tem pouco para agrupar, e a espera consome seu orçamento de latência. Nesse nível, uma CPU pode atender seu tráfego igualmente bem.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">Conclusão<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Neste DGX Spark, uma GPU reduziu o tempo de geração de embeddings para ingestão em massa e atendeu muito mais solicitações online dentro do mesmo orçamento de latência, desde que o trabalho chegasse em lotes. O BF16 adicionou outro grande ganho de velocidade sem uma queda mensurável de qualidade em nossas duas tarefas. Uma CPU ainda tem seu lugar: para tráfego online leve, ela pode atender suas metas sem hardware extra.</p>
<p>A geração de embeddings é a primeira metade do pipeline. Para a metade da busca, veja <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">Parte 1: Uma GPU é Sempre Mais Rápida que uma CPU na Busca Vetorial?</a></p>
<h2 id="Benchmark-Embedding-on-Your-Own-Data" class="common-anchor-header">Avalie Embeddings em Seus Próprios Dados<button data-href="#Benchmark-Embedding-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p>A <a href="https://milvus.io/docs/embeddings.md">biblioteca de modelos PyMilvus</a> encapsula modelos de código aberto, como Sentence Transformers e BGE-M3, para que você possa gerar embeddings e inseri-los no Milvus a partir de um único script.</p></li>
<li><p>Participe da <a href="https://milvus.io/slack">comunidade do Milvus no Slack</a> para comparar configurações de embeddings e notas de benchmark com outros desenvolvedores.</p></li>
<li><p><a href="https://milvus.io/office-hours">Agende uma sessão gratuita de Milvus Office Hours</a> para revisar seu pipeline com nossos engenheiros.</p></li>
</ul>
